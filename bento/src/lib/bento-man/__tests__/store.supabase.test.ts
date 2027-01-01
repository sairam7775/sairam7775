import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { copy } from "@/copy";
import { buildGraph } from "@/lib/transit/graph";
import { SupabaseStore } from "../store.supabase";
import { OutcomeUnknownError, PlanChangedError, StaleDayError, TripNotFoundError } from "../store";
import { buildTripView, dayCoverage } from "../trip-view";
import { planDocument } from "@/lib/trips/plan-document";
import { baseMatches, computeDayDiff, dayBase, type Proposal } from "../diff";
import { customStopKey } from "../custom-stop";

vi.mock("@/lib/transit/load", () => ({ loadGraph: async () => buildGraph([], []) }));

/** Only the query surface used here; no database or live project. */
function fixture() {
  const trip = { id: "trip", title: "Before", start_date: "2026-11-20", end_date: "2026-11-23", party_size: 1, status: "planning" };
  const rows: Record<string, unknown> = {
    trips: trip, user_preferences: null, trip_cities: [], itinerary_days: [], chat_messages: null,
    city_coverage: [{ city_id: "kyoto-city", name: "Kyoto", coverage_tier: "deep", verified_places: 25 }],
    places_public: [],
  };
  const errors: Record<string, Error | null> = {};
  const selectCalls: [string, string][] = [];
  const updates: [string, Record<string, unknown>][] = [];
  const inserts: Record<string, unknown>[] = [];
  const from = vi.fn((table: string) => {
    const query = Object.assign(Promise.resolve({ data: structuredClone(rows[table]), error: errors[table] ?? null }), {
      select: (columns: string) => { selectCalls.push([table, columns]); return query; },
      eq: () => query, in: () => query, order: () => query, limit: () => query, range: () => query,
      maybeSingle: () => query, single: () => query,
      update: (row: Record<string, unknown>) => { updates.push([table, row]); return query; },
      upsert: async (row: Record<string, unknown>) => {
        rows[table] = row;
        return { error: null };
      },
      insert: (row: Record<string, unknown>) => {
        inserts.push(row);
        if (row.proposed_diff) rows.chat_messages = { id: "message", proposed_diff: row.proposed_diff };
        return { select: () => ({ single: async () => ({ data: { id: "message" }, error: null }) }) };
      },
    });
    return query;
  });
  const rpcErrors: Record<string, Error> = {};
  const rpc = vi.fn(async (name: string, args: Record<string, unknown>) => {
    if (rpcErrors[name]) return { error: rpcErrors[name] };
    if (name === "update_trip_dates") Object.assign(trip, args.p_patch);
    if (name === "replace_day_items") rows.itinerary_days = [{ date: args.p_date, city_id: args.p_city, itinerary_items: [] }];
    if (name === "apply_proposal" || name === "accept_proposal") {
      rows.chat_messages = null;
      return { data: "applied", error: null };
    }
    return { error: null };
  });
  const db = { from, rpc } as unknown as SupabaseClient;
  const store = new SupabaseStore(db, "trip", "user");
  const count = (table: string) => from.mock.calls.filter(([t]) => t === table).length;
  return { store, db, rows, errors, count, selectCalls, updates, inserts, rpc, rpcErrors };
}

describe("request-local SupabaseStore reads", () => {
  it("passes a populated base unchanged and keeps old proposals without one", async () => {
    const { store, rpc } = fixture();
    const diff = computeDayDiff([{ placeId: "a", name: "A", sortOrder: 0, startMin: 540, locked: true }], {
      date: "2026-11-21", cityId: "kyoto-city", items: [], meals: [], dayStartMin: 540, dayEndMin: 1140, startMin: 540, endMin: 1020,
      budgetMin: 480, activeMin: 0, slackMin: 480, placesJpy: 0, faresJpy: 0, costJpy: 0,
      fareKind: "exact", considered: [], warnings: [],
    });
    await store.applyProposal({ summary: "Plan", days: [diff] }, "message");
    expect(diff.base).toHaveLength(1);
    expect(rpc).toHaveBeenLastCalledWith("accept_proposal", expect.objectContaining({
      p_days: [expect.objectContaining({ base: diff.base })],
    }));
    delete diff.base;
    await store.applyProposal({ summary: "Old", days: [diff] }, "message");
    expect((rpc.mock.calls.at(-1)![1].p_days as object[])[0]).not.toHaveProperty("base");
  });
  it("closes a proposal timed for a train no longer picked, and calls no RPC", async () => {
    const { store, rows, rpc, updates } = fixture();
    const diff = computeDayDiff([], {
      date: "2026-11-21", cityId: "kyoto-city", items: [], meals: [], dayStartMin: 540, dayEndMin: 1140, startMin: 540, endMin: 1020,
      budgetMin: 480, activeMin: 0, slackMin: 480, placesJpy: 0, faresJpy: 0, costJpy: 0,
      fareKind: "exact", considered: [], warnings: [],
    });
    (rows.trips as Record<string, unknown>).ride_picks = ["kyoto-city>himeji=cheaper"];
    const saved: Proposal = { summary: "Plan", days: [{ ...diff, ridePicks: ["kyoto-city>himeji=cheaper"] }] };
    await expect(store.applyProposal(saved, "message")).resolves.toBeUndefined();
    rpc.mockClear();
    (rows.trips as Record<string, unknown>).ride_picks = ["kyoto-city>himeji=fastest"];
    await expect(store.applyProposal(saved, "message")).rejects.toThrow(copy.trip.proposals.staleDay);
    expect(rpc).not.toHaveBeenCalled();
    expect(updates).toEqual([["chat_messages", expect.objectContaining({ diff_status: "rejected" })]]);
  });
  it("does not turn an RPC failure into a stale refusal", async () => {
    const { store, rpcErrors } = fixture();
    rpcErrors.accept_proposal = new Error("write failed");
    await expect(store.applyProposal({ summary: "Plan", days: [] }, "message")).rejects.toThrow("write failed");
  });
  it("takes the outcome from the RPC itself: 'applied' resolves, with no second query", async () => {
    const { store, rpc, count } = fixture();
    rpc.mockResolvedValueOnce({ data: "applied", error: null });
    await expect(store.applyProposal({ summary: "Plan", days: [] }, "message")).resolves.toBeUndefined();
    expect(count("chat_messages")).toBe(0);
  });
  it("passes an empty base to p_days and maps 'stale_day' to copy", async () => {
    const { store, rpc } = fixture();
    const diff = computeDayDiff([], {
      date: "2026-11-21", cityId: "kyoto-city", items: [], meals: [], dayStartMin: 540, dayEndMin: 1140, startMin: 540, endMin: 1020,
      budgetMin: 480, activeMin: 0, slackMin: 480, placesJpy: 0, faresJpy: 0, costJpy: 0,
      fareKind: "exact", considered: [], warnings: [],
    });
    rpc.mockResolvedValueOnce({ data: "stale_day", error: null });
    await expect(store.applyProposal({ summary: "Plan", days: [diff] }, "message")).rejects.toThrow(copy.trip.proposals.staleDay);
    expect(rpc).toHaveBeenCalledWith("accept_proposal", expect.objectContaining({
      p_days: [expect.objectContaining({ base: [] })],
    }));
  });
  it("treats no value as applied: the function before 0031 returns void (null, or \"\" where void is sent as an empty string), and only once it has applied", async () => {
    for (const data of [null, undefined, ""]) {
      const { store, rpc } = fixture();
      rpc.mockResolvedValueOnce({ data: data as unknown as string, error: null });
      await expect(store.applyProposal({ summary: "Plan", days: [] }, "message"), String(data)).resolves.toBeUndefined();
    }
  });
  it("says the outcome is unknown for any other value, claiming neither success nor a stale refusal", async () => {
    expect(copy.trip.proposals.outcomeUnknown).toEqual(expect.any(String));
    for (const data of ["accepted", "Applied", "stale", 1]) {
      const { store, rpc } = fixture();
      // What a misbehaving database could send; the mock's type only knows strings.
      rpc.mockResolvedValueOnce({ data: data as string, error: null });
      await expect(store.applyProposal({ summary: "Plan", days: [] }, "message"), String(data)).rejects.toThrow(copy.trip.proposals.outcomeUnknown);
    }
  });
  it("shares concurrent and sequential state/city reads and keeps stores isolated", async () => {
    const { store, db, count } = fixture();
    const [first, second] = await Promise.all([store.state(), store.state()]);
    // One read, but each caller its own copy (trial-state.test.ts).
    expect(first).toEqual(second);
    expect(first).not.toBe(second);
    expect(await store.state()).toEqual(first);
    const [cities, sameCities] = await Promise.all([store.cities(), store.cities()]);
    expect(cities).toBe(sameCities);
    expect(await store.cities()).toBe(cities);
    for (const table of ["trips", "user_preferences", "trip_cities", "itinerary_days", "chat_messages", "city_coverage"]) expect(count(table)).toBe(1);
    await new SupabaseStore(db, "trip", "other-user").state();
    expect(count("trips")).toBe(2);
  });

  it("shares city coverage when concurrent place reads need tiers", async () => {
    const { store, count } = fixture();
    await Promise.all([store.places("kyoto-city"), store.places("osaka-city"), store.cities()]);
    expect(count("city_coverage")).toBe(1);
  });

  it("loads planned map names only from places_public", async () => {
    const { store, rows, selectCalls } = fixture();
    rows.itinerary_days = [{
      date: "2026-11-21",
      city_id: "kyoto-city",
      itinerary_items: [
        { id: "item", place_id: "temple", sort_order: 0, start_time: null, duration_min: 60, locked: false },
        { id: "removed", place_id: "not-public", sort_order: 1, start_time: null, duration_min: 60, locked: false },
      ],
    }];
    rows.places_public = [{ id: "temple", name: "Temple", name_ja: "寺" }];
    const state = await store.state();
    expect(selectCalls).toContainEqual(["places_public", "id, name, name_ja"]);
    expect(state.days[0].items[0]).toMatchObject({ name: "Temple", mapName: "Temple", nameJa: "寺" });
    expect(state.days[0].items[1]).toMatchObject({ name: copy.plan.day.savedStop, mapName: null, nameJa: null });
  });

  it("retries failed reads", async () => {
    const { store, errors, count } = fixture();
    errors.trips = new Error("read failed");
    await expect(store.state()).rejects.toThrow("read failed");
    errors.trips = null;
    expect((await store.state()).trip.title).toBe("Before");
    expect(count("trips")).toBe(2);
    errors.city_coverage = new Error("coverage failed");
    await expect(store.cities()).rejects.toThrow("coverage failed");
    errors.city_coverage = null;
    expect(await store.cities()).toHaveLength(1);
    expect(count("city_coverage")).toBe(2);
  });

  it("refreshes preferences and trip metadata after writes, then shares the fresh read", async () => {
    const { store, count } = fixture();
    await store.state();
    expect((await store.savePreferences({ pace: "packed" })).pace).toBe("packed");
    expect((await store.state()).prefs.pace).toBe("packed");
    expect(count("trips")).toBe(2);
    expect((await store.setTripDates({ title: "After" })).title).toBe("After");
    expect((await store.state()).trip.title).toBe("After");
    // A date change reads the trip fresh before it works anything out
    // (0054), then once more after the write.
    expect(count("trips")).toBe(4);
  });

  it("saves a message under the id it is given, else leaves that to the database", async () => {
    const { store, inserts } = fixture();
    await store.append("user", "Hello", null, "11111111-1111-4111-8111-111111111111");
    await store.append("user", "Hello");
    expect(inserts[0].id).toBe("11111111-1111-4111-8111-111111111111");
    expect(inserts[1]).not.toHaveProperty("id");
  });

  it("refreshes saved days and pending proposals but shares state after plain messages", async () => {
    const { store, count } = fixture();
    await store.state();
    await store.append("user", "Hello");
    await store.state();
    expect(count("trips")).toBe(1);
    await store.saveDay({ date: "2026-11-21", cityId: "kyoto-city", items: [] });
    expect((await store.state()).days).toMatchObject([{ date: "2026-11-21", cityId: "kyoto-city" }]);
    const proposal = { summary: "New proposal", days: [] };
    await store.append("assistant", "Proposal", proposal);
    expect((await store.state()).pendingProposal).toEqual({ id: "message", summary: "New proposal" });
    await store.applyProposal(proposal, "message");
    expect((await store.state()).pendingProposal).toBeNull();
    expect(count("trips")).toBe(4);
  });
});

describe("a trip that isn't there, and one that couldn't be read", () => {
  it("tells them apart", async () => {
    const gone = fixture();
    gone.rows.trips = null;
    await expect(new SupabaseStore(gone.db, "trip", "user").state()).rejects.toBeInstanceOf(TripNotFoundError);

    // An address whose id isn't one: the database refuses to compare it.
    const typo = fixture();
    typo.errors.trips = Object.assign(new Error("invalid input syntax for type uuid"), { code: "22P02" });
    typo.rows.trips = null;
    await expect(new SupabaseStore(typo.db, "nope", "user").state()).rejects.toBeInstanceOf(TripNotFoundError);

    const slow = fixture();
    slow.errors.trips = new Error("timed out");
    slow.rows.trips = null;
    await expect(new SupabaseStore(slow.db, "trip", "user").state()).rejects.toThrow("timed out");
  });
});

describe("date proposals (#6)", () => {
  const dates = (after: { startDate: string; endDate: string }) => ({
    kind: "dates" as const,
    before: { startDate: "2026-11-20", endDate: "2026-11-23", partySize: 1, title: "Before" },
    after: { ...after, partySize: 1, title: "Before" },
    summary: "Dates",
  });

  it("previews without writing", async () => {
    const { store, db } = fixture();
    const trip = await store.previewTripDates({ startDate: "2026-11-21", endDate: "2026-11-24" });
    expect(trip).toMatchObject({ startDate: "2026-11-21", endDate: "2026-11-24" });
    expect(db.rpc).not.toHaveBeenCalled();
  });

  it("accepts dates in one call to accept_proposal_with_dates, never closing the proposal being accepted", async () => {
    const { store, db } = fixture();
    await store.applyProposal({ summary: "Dates", dates: dates({ startDate: "2026-11-21", endDate: "2026-11-24" }), days: [] }, "message");
    expect(db.rpc).toHaveBeenCalledTimes(1);
    expect(db.rpc).toHaveBeenCalledWith("accept_proposal_with_dates", expect.objectContaining({
      p_trip: "trip",
      p_message: "message",
      p_expect_start: "2026-11-20",
      p_expect_end: "2026-11-23",
      p_patch: expect.objectContaining({ start_date: "2026-11-21", end_date: "2026-11-24" }),
      p_shift: 1,
      p_route: null,
      p_days: [],
    }));
    const args = vi.mocked(db.rpc).mock.calls[0][1] as { p_reject: string[] };
    expect(args.p_reject).not.toContain("message");
  });

  it("reads a date proposal's outcome as apply_proposal's: no value or 'applied' is done, 'stale_day' is refused, anything else unknown (0041)", async () => {
    const accept = (store: ReturnType<typeof fixture>["store"]) =>
      store.applyProposal({ summary: "Dates", dates: dates({ startDate: "2026-11-21", endDate: "2026-11-24" }), days: [] }, "message");
    for (const data of [null, undefined, "", "applied"]) {
      const { store, db } = fixture();
      vi.mocked(db.rpc).mockResolvedValueOnce({ data: data as unknown as string, error: null } as never);
      await expect(accept(store), String(data)).resolves.toBeUndefined();
    }
    {
      const { store, db } = fixture();
      vi.mocked(db.rpc).mockResolvedValueOnce({ data: "stale_day", error: null } as never);
      await expect(accept(store)).rejects.toThrow(copy.trip.proposals.staleDay);
    }
    for (const data of ["accepted", "stale", 1]) {
      const { store, db } = fixture();
      vi.mocked(db.rpc).mockResolvedValueOnce({ data: data as string, error: null } as never);
      const err = await accept(store).catch((e) => e);
      expect(err, String(data)).toBeInstanceOf(OutcomeUnknownError);
    }
  });

  it("tells update_trip_dates which dates it read, so a second change at once is refused", async () => {
    const { store, db } = fixture();
    await store.setTripDates({ startDate: "2026-11-21", endDate: "2026-11-24" });
    expect(db.rpc).toHaveBeenCalledWith("update_trip_dates", expect.objectContaining({
      p_shift: 1,
      p_expect: { start_date: "2026-11-20", end_date: "2026-11-23" },
    }));
  });

  describe("a write that timed out may have committed", () => {
    const timedOut = () => Object.assign(new Error("AbortError: Supabase request timed out after 15000 ms"), { code: "" });

    it("accepting a proposal claims neither success nor failure", async () => {
      const { store, rpcErrors } = fixture();
      rpcErrors.accept_proposal = timedOut();
      const err = await store.applyProposal({ summary: "Plan", days: [] }, "message").catch((e) => e);
      expect(err).toBeInstanceOf(OutcomeUnknownError);
      expect(err.message).toBe(copy.trip.proposals.outcomeUnknown);
    });

    it("accepting a date proposal claims neither", async () => {
      const { store, rpcErrors } = fixture();
      rpcErrors.accept_proposal_with_dates = timedOut();
      const err = await store.applyProposal({ summary: "Dates", dates: dates({ startDate: "2026-11-21", endDate: "2026-11-24" }), days: [] }, "message").catch((e) => e);
      expect(err).toBeInstanceOf(OutcomeUnknownError);
      expect(err.message).toBe(copy.trip.proposals.outcomeUnknown);
    });

    it("changing the dates claims neither, in words for the trip's edit form", async () => {
      const { store, rpcErrors } = fixture();
      rpcErrors.update_trip_dates = timedOut();
      const err = await store.setTripDates({ startDate: "2026-11-21", endDate: "2026-11-24" }).catch((e) => e);
      expect(err).toBeInstanceOf(OutcomeUnknownError);
      expect(err.message).toBe(copy.plan.dates.outcomeUnknown);
      expect(err.message).not.toContain("AbortError");
    });

    it("leaves other write errors as they were", async () => {
      const { store, rpcErrors } = fixture();
      rpcErrors.accept_proposal = new Error("write failed");
      const err = await store.applyProposal({ summary: "Plan", days: [] }, "message").catch((e) => e);
      expect(err).not.toBeInstanceOf(OutcomeUnknownError);
      expect(err.message).toBe("write failed");
    });
  });

  it("says the dates changed meanwhile when the database refuses a stale change", async () => {
    const { store, rpcErrors } = fixture();
    rpcErrors.update_trip_dates = Object.assign(new Error("the trip dates changed meanwhile - check them and try again"), { code: "P0001" });
    const words = copy.plan.dates.changedMeanwhile;
    expect(words).toEqual(expect.any(String));
    await expect(store.setTripDates({ startDate: "2026-11-21", endDate: "2026-11-24" })).rejects.toThrow(words);
  });

  it("keeps a title or party size changed after a dates-only proposal", async () => {
    const { store, db, rows } = fixture();
    Object.assign(rows.trips as Record<string, unknown>, { title: "Renamed", party_size: 3 });
    await store.applyProposal({ summary: "Dates", dates: dates({ startDate: "2026-11-21", endDate: "2026-11-24" }), days: [] }, "message");
    const args = vi.mocked(db.rpc).mock.calls[0][1] as { p_patch: Record<string, unknown> };
    expect(args.p_patch).toMatchObject({ start_date: "2026-11-21", end_date: "2026-11-24" });
    expect(args.p_patch).not.toHaveProperty("title");
    expect(args.p_patch).not.toHaveProperty("party_size");
  });

  it("applies a party size the proposal itself changed", async () => {
    const { store, db } = fixture();
    const grown = { ...dates({ startDate: "2026-11-21", endDate: "2026-11-24" }) };
    grown.after = { ...grown.after, partySize: 2 };
    await store.applyProposal({ summary: "Dates", dates: grown, days: [] }, "message");
    const args = vi.mocked(db.rpc).mock.calls[0][1] as { p_patch: Record<string, unknown> };
    expect(args.p_patch).toMatchObject({ party_size: 2 });
    expect(args.p_patch).not.toHaveProperty("title");
  });

  it("refuses when the trip moved since the proposal", async () => {
    const { store, db } = fixture();
    const moved = { ...dates({ startDate: "2026-11-21", endDate: "2026-11-24" }), before: { startDate: "2026-11-01", endDate: "2026-11-04", partySize: 1, title: "Before" } };
    await expect(store.applyProposal({ summary: "Dates", dates: moved, days: [] }, "message")).rejects.toThrow(/changed while this was open/);
    expect(db.rpc).not.toHaveBeenCalled();
  });

  it("saves the permission only through setAutoApplyDates", async () => {
    const { store, rows } = fixture();
    await store.savePreferences({ pace: "relaxed" });
    expect(rows.user_preferences).not.toHaveProperty("apply_dates_without_asking");
    await store.setAutoApplyDates(true);
    expect(rows.user_preferences).toMatchObject({ user_id: "user", apply_dates_without_asking: true });
  });
});

describe("place backgrounds", () => {
  const B = "Built in 1397 as a retirement villa for the shogun Ashikaga Yoshimitsu, it became a Zen temple after his death. A monk burned it down in 1950; what stands now is the 1955 rebuild.";

  it("reads a checked background through the public view", async () => {
    const { store, rows, selectCalls } = fixture();
    rows.place_backgrounds_public = [{ place_id: "kyt-kinkakuji", body: B, sources: ["shokoku-ji.jp"] }];
    expect((await store.background("kyt-kinkakuji"))?.body).toBe(B);
    expect(selectCalls.some(([t]) => t === "place_backgrounds_public")).toBe(true);
  });

  it("has no background for a place without a checked one", async () => {
    const { store } = fixture();
    expect(await store.background("kyt-kiyomizu")).toBeNull();
  });

  it("counts an ask and never throws when counting fails", async () => {
    const { store, rpc, rpcErrors } = fixture();
    await store.noteBackgroundAsk("kyt-kinkakuji");
    expect(rpc).toHaveBeenCalledWith("note_background_ask", { p_place_id: "kyt-kinkakuji" });
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    rpcErrors.note_background_ask = new Error("violates foreign key constraint");
    await expect(store.noteBackgroundAsk("nope")).resolves.toBeUndefined();
    expect(logged).toHaveBeenCalled();
    logged.mockRestore();
  });
});

// A saved day's name and coverage come from its own city, read with the day
// (itinerary_days joined to cities), so a day trip off the route is covered
// as that city. MemoryStore fills the same field by hand; these pin the join.
describe("a saved day's own city", () => {
  const route = [{ city_id: "hiroshima-city", nights: 3, sort_order: 0, budget_band: null, reason: null, arrive_date: "2026-11-20", depart_date: "2026-11-23", cities: { name: "Hiroshima", coverage_tier: "deep" } }];
  const stop = (id: string) => ({ id: `i-${id}`, place_id: id, sort_order: 0, start_time: "09:00:00", duration_min: 60, locked: false, reason: null, reason_terms: [], arrive_mode: null, arrive_minutes: null, arrive_detail: null });
  const days = [
    { id: "d1", date: "2026-11-20", city_id: "hiroshima-city", cities: { name: "Hiroshima", coverage_tier: "deep" }, itinerary_items: [stop("hir-peace-park")] },
    { id: "d2", date: "2026-11-21", city_id: "miyajima", cities: { name: "Miyajima", coverage_tier: "outline" }, itinerary_items: [stop("miy-itsukushima")] },
    // Some clients give a to-one join as a one-row list.
    { id: "d3", date: "2026-11-22", city_id: "miyajima", cities: [{ name: "Miyajima", coverage_tier: "outline" }], itinerary_items: [] },
    { id: "d4", date: "2026-11-23", city_id: null, cities: null, itinerary_items: [] },
  ];
  const loaded = () => {
    const f = fixture();
    f.rows.trip_cities = route;
    f.rows.itinerary_days = structuredClone(days);
    return f;
  };

  it("asks for each day's city with the day", async () => {
    const { store, selectCalls } = loaded();
    await store.state();
    const select = selectCalls.find(([t]) => t === "itinerary_days")![1];
    expect(select).toContain("cities(name, coverage_tier)");
  });

  it("fills the day's city on and off the route, and leaves it empty without one", async () => {
    const { store } = loaded();
    const state = await store.state();
    expect(state.days.map((d) => d.city)).toEqual([
      { name: "Hiroshima", tier: "deep" },
      { name: "Miyajima", tier: "outline" },
      { name: "Miyajima", tier: "outline" },
      null,
    ]);
  });

  it("a day whose city didn't come back falls back to the route, then to not covered", async () => {
    const { store, rows } = loaded();
    rows.itinerary_days = [
      { id: "d1", date: "2026-11-20", city_id: "hiroshima-city", cities: null, itinerary_items: [] },
      { id: "d2", date: "2026-11-21", city_id: "miyajima", cities: null, itinerary_items: [] },
    ];
    const view = buildTripView(await store.state(), null);
    expect(view.dayList.slice(0, 2).map(([, m]) => [m.cityName, m.tier])).toEqual([["Hiroshima", "deep"], ["miyajima", "stub"]]);
  });

  it("carries an off-route main-sights day through the view and the download", async () => {
    const { store } = loaded();
    const state = await store.state();
    const view = buildTripView(state, "2026-11-21");
    expect(view.selectedMeta).toEqual({ cityId: "miyajima", cityName: "Miyajima", tier: "outline" });
    expect(dayCoverage(view.selectedMeta!, view.selectedDay!.items.length)).toMatchObject({ words: copy.coverage.outline, editable: true, mainSights: true });
    const doc = planDocument(state, view.dayList, [], new Map(), new Map());
    expect(doc.days.map((d) => [d.city, d.mainSights])).toEqual([["Hiroshima", false], ["Miyajima", true], ["Miyajima", false], ["—", false]]);
  });
});

describe("SupabaseStore reference reads past the API's row limit", () => {
  /** Answers like PostgREST: at most `cap` rows a response, and a count only
   *  when the query asks for `{ count: "exact" }`. */
  function capped(tables: Record<string, Record<string, unknown>[]>, cap = 1000) {
    const from = vi.fn((table: string) => {
      const filters: [string, unknown][] = [];
      let count: string | undefined;
      const query = {
        select: (_columns?: string, o?: { count?: string }) => ((count = o?.count), query),
        eq: (column: string, value: unknown) => (filters.push([column, value]), query),
        order: () => query,
        range: async (a: number, b: number) => {
          const rows = (tables[table] ?? []).filter((r) => filters.every(([c, v]) => r[c] === v));
          return { data: rows.slice(a, Math.min(b + 1, a + cap)), error: null, count: count === "exact" ? rows.length : null };
        },
      };
      return query;
    });
    return new SupabaseStore({ from } as unknown as SupabaseClient, "trip", "user");
  }

  it("reads everything when the server's limit is lower than a page", async () => {
    const store = capped(
      {
        city_coverage: Array.from({ length: 650 }, (_, i) => ({ city_id: `city-${String(i).padStart(4, "0")}`, name: `City ${i}`, coverage_tier: "deep", verified_places: 0 })),
        places_public: Array.from({ length: 610 }, (_, i) => ({ id: `p-${String(i).padStart(4, "0")}`, city_id: "city-0001", name: `Place ${i}` })),
      },
      300,
    );

    expect((await store.cities()).length).toBe(650);
    expect((await store.places("city-0001")).length).toBe(610);
  });

  it("reads every city and every place in a city", async () => {
    const store = capped({
      city_coverage: Array.from({ length: 1200 }, (_, i) => ({ city_id: `city-${String(i).padStart(4, "0")}`, name: `City ${i}`, coverage_tier: "deep", verified_places: 0 })),
      places_public: Array.from({ length: 1005 }, (_, i) => ({ id: `p-${String(i).padStart(4, "0")}`, city_id: "city-0001", name: `Place ${i}` })),
    });

    expect((await store.cities()).length).toBe(1200);
    expect((await store.places("city-0001")).length).toBe(1005);
  });
});

describe("free-text stops (0036)", () => {
  it("writes one as place_id null and its name, and a Bento stop exactly as before", async () => {
    const { store, rpc } = fixture();
    const base = { sortOrder: 0, startMin: 600, durationMin: 60, locked: false, reason: null, reasonTerms: [], arriveMode: null, arriveMinutes: null, arriveDetail: null };
    await store.saveDay({ date: "2026-11-21", cityId: "kyoto-city", items: [
      { ...base, placeId: "kyt-gion", name: "Gion" },
      { ...base, placeId: customStopKey("Ramen Ichiran")!, customName: "Ramen Ichiran", name: "Ramen Ichiran" },
    ] });
    const items = rpc.mock.calls.find(([name]) => name === "replace_day_items")![1].p_items as Record<string, unknown>[];
    expect(items[0]).not.toHaveProperty("custom_name");
    expect(items[0].place_id).toBe("kyt-gion");
    expect(items[1]).toMatchObject({ place_id: "", custom_name: "Ramen Ichiran" });
  });

  it("names a saved place that is no longer public in words, never by its id", async () => {
    const { store, rows } = fixture();
    rows.itinerary_days = [{ id: "d", date: "2026-11-21", city_id: "kyoto-city", itinerary_items: [{ id: "i1", place_id: "kyt-gone", custom_name: null, sort_order: 0, start_time: "09:00:00", duration_min: 60, locked: false, reason: "", reason_terms: [] }] }];
    rows.places_public = [];
    const item = (await store.state()).days[0].items[0];
    expect(item.name).toBe(copy.plan.day.savedStop);
    expect(item.placeId).toBe("kyt-gone");
  });

  it("reads one back by its name, with no map link", async () => {
    const { store, rows } = fixture();
    rows.itinerary_days = [{ id: "d1", date: "2026-11-21", city_id: "kyoto-city", cities: null, itinerary_items: [
      { id: "i1", place_id: null, custom_name: "Ramen Ichiran", sort_order: 0, start_time: "12:00:00", duration_min: 60, locked: false, reason: null, reason_terms: [], arrive_mode: null, arrive_minutes: null, arrive_detail: null },
    ] }];
    const item = (await store.state()).days[0].items[0];
    expect(item).toMatchObject({ placeId: "custom:ramen-ichiran", customName: "Ramen Ichiran", name: "Ramen Ichiran", mapName: null });
  });

  it("the proposal base reads it as 0031 does: placeId null", () => {
    const base = dayBase([{ placeId: "custom:ramen", name: "Ramen", sortOrder: 0, startMin: 600, locked: false }]);
    expect(base[0].placeId).toBeNull();
  });

  it("one key per name, whatever the spacing or case; nothing for a name of only symbols", () => {
    expect(customStopKey("  Ramen   ICHIRAN ")).toBe(customStopKey("ramen-ichiran"));
    expect(customStopKey("一蘭 ラーメン")).toBe("custom:一蘭-ラーメン");
    expect(customStopKey("!!!")).toBeNull();
  });
});

/** A route as swapRouteOf shapes it, for checked writes. */
const ROUTE = { start: "2026-11-20", end: "2026-11-23", cities: [{ city_id: "kyoto-city", nights: 3, sort_order: 0, arrive_date: "2026-11-20", depart_date: "2026-11-23" }] };

describe("day writes (review)", () => {
  const day = { date: "2026-11-21", cityId: "kyoto-city", items: [{ placeId: "kyt-gion", name: "Gion", sortOrder: 0, startMin: 600, durationMin: 60, locked: false, reason: null, reasonTerms: [], arriveMode: null, arriveMinutes: null, arriveDetail: null }] };
  const timedOut = () => Object.assign(new Error("AbortError: Supabase request timed out after 15000 ms"), { code: "" });

  it("F10: a day write that timed out claims neither success nor failure", async () => {
    const { store, rpcErrors } = fixture();
    rpcErrors.replace_day_items = timedOut();
    const err = await store.saveDay(day).then(() => null, (e: Error) => e);
    expect(err).toBeInstanceOf(OutcomeUnknownError);
    expect(err!.message).toBe(copy.day.saveUnknown);
  });

  it("F10: so does a checked write that timed out", async () => {
    const { store, rpcErrors } = fixture();
    rpcErrors.replace_day_items_checked = timedOut();
    await expect(store.saveDay(day, { base: [], wasCity: "kyoto-city", route: ROUTE })).rejects.toBeInstanceOf(OutcomeUnknownError);
  });

  it("F1: with the day as read, writes through the checked function and refuses a stale day", async () => {
    const { store, rpc } = fixture();
    rpc.mockImplementationOnce(async () => ({ data: "stale_day", error: null }));
    await expect(store.saveDay(day, { base: [], wasCity: "kyoto-city", route: ROUTE })).rejects.toBeInstanceOf(StaleDayError);
    const [name, args] = rpc.mock.calls.at(-1)!;
    expect(name).toBe("replace_day_items_checked");
    expect(args.p_base).toEqual([]);
    // The saved city too (0038), "" for none, as swap_day_plans takes it.
    expect(args.p_was_city).toBe("kyoto-city");
    rpc.mockImplementationOnce(async () => ({ data: "applied", error: null }));
    await expect(store.saveDay(day, { base: [], wasCity: "kyoto-city", route: ROUTE })).resolves.toBeUndefined();
    rpc.mockImplementationOnce(async () => ({ data: "maybe", error: null }));
    await expect(store.saveDay(day, { base: [], wasCity: "kyoto-city", route: ROUTE })).rejects.toBeInstanceOf(OutcomeUnknownError);
  });

  it("0038: a day not saved yet is checked as no city", async () => {
    const { store, rpc } = fixture();
    rpc.mockImplementationOnce(async () => ({ data: "applied", error: null }));
    await store.saveDay(day, { base: [], wasCity: null, route: ROUTE });
    expect(rpc.mock.calls.at(-1)![1].p_was_city).toBe("");
  });

  it("F1: without one, every other edit writes as before", async () => {
    const { store, rpc } = fixture();
    await store.saveDay(day);
    expect(rpc.mock.calls.at(-1)![0]).toBe("replace_day_items");
  });
});

describe("0044: a pick between the fastest and the cheaper way", () => {
  const picks = ["kyoto-city>himeji=cheaper"];
  const db = (result: { data: unknown; error: unknown }) => {
    const calls: unknown[][] = [];
    const q: Record<string, unknown> = { then: (f: (v: unknown) => unknown) => Promise.resolve(result).then(f) };
    for (const m of ["update", "eq", "select"]) q[m] = (...a: unknown[]) => { calls.push([m, ...a]); return q; };
    return { calls, store: new SupabaseStore({ from: (t: string) => { calls.push(["from", t]); return q; } } as never, "t1", "u1") };
  };

  it("writes the picks only over the ones it read, in one request", async () => {
    const { store, calls } = db({ data: [{ id: "t1" }], error: null });
    await store.chooseRide(picks, ["a>b=fastest", "b>a=cheaper"]);
    expect(calls).toEqual([["from", "trips"], ["update", { ride_picks: picks }], ["eq", "id", "t1"], ["eq", "ride_picks", '{"a>b=fastest","b>a=cheaper"}'], ["select", "id"]]);
    const first = db({ data: [{ id: "t1" }], error: null });
    await first.store.chooseRide(picks, []);
    expect(first.calls).toContainEqual(["eq", "ride_picks", "{}"]);
  });

  it("says stale when they changed, and claims nothing when it timed out", async () => {
    await expect(db({ data: [], error: null }).store.chooseRide(picks, [])).rejects.toBeInstanceOf(StaleDayError);
    await expect(db({ data: null, error: { message: "Supabase request timed out after 10000 ms", code: "" } }).store.chooseRide(picks, [])).rejects.toBeInstanceOf(OutcomeUnknownError);
    await expect(db({ data: null, error: { message: "permission denied", code: "42501" } }).store.chooseRide(picks, [])).rejects.toMatchObject({ code: "42501" });
  });
});

describe("the proposal base tells free-text stops apart (F2)", () => {
  const stop = (o: Record<string, unknown>) => ({ placeId: "kyt-gion", name: "x", sortOrder: 0, startMin: 600, locked: false, durationMin: 60, ...o });

  it("carries a free-text stop's name, and only a free-text stop's", () => {
    const base = dayBase([stop({ placeId: "custom:lunch", customName: "Lunch with Aki" }), stop({ sortOrder: 1 })]);
    expect(base[0]).toMatchObject({ placeId: null, customName: "Lunch with Aki" });
    expect(base[1]).not.toHaveProperty("customName");
  });

  it("a stop swapped for another at the same slot is a different day", () => {
    const before = dayBase([stop({ placeId: "custom:lunch", customName: "Lunch with Aki" })]);
    expect(baseMatches(before, [stop({ placeId: "custom:hotel", customName: "Hotel check-in" })])).toBe(false);
    expect(baseMatches(before, [stop({ placeId: "custom:lunch", customName: "Lunch with Aki" })])).toBe(true);
  });

  it("orders as day_base does: place id, then the name, nulls last", () => {
    const base = dayBase([stop({ placeId: "custom:b", customName: "B" }), stop({ placeId: "custom:a", customName: "A" }), stop({})]);
    expect(base.map((b) => b.placeId ?? b.customName)).toEqual(["kyt-gion", "A", "B"]);
  });

  it("a base stored before 0036 still matches a day of Bento stops", () => {
    const stored = JSON.parse(JSON.stringify(dayBase([stop({})])));
    expect(stored[0]).not.toHaveProperty("customName");
    expect(baseMatches(stored, [stop({})])).toBe(true);
  });
});

// --------------------------------------------------------------- 0054

describe("writes checked against what the request read (0054)", () => {
  const SEEN = { start: "2026-11-20", end: "2026-11-23", route: "r1", days: "d1" };
  const day = { date: "2026-11-21", cityId: "kyoto-city", items: [] };
  const missing = () => Object.assign(new Error("Could not find the function"), { code: "PGRST202" });

  /** The fixture, reading `seen` as the trip's fingerprint. */
  function withSeen(seen: Record<string, unknown> | null = SEEN) {
    const f = fixture();
    (f.rows.trips as Record<string, unknown>).trip_seen = seen;
    return f;
  }

  describe("every call sends every key the new function needs, null at worst, never left out", () => {
    // A key left out (undefined) is dropped from the request, and the API
    // then picks the function from before, unchecked.
    it("a checked day write: seven keys, the route included", async () => {
      const { store, rpc } = withSeen();
      rpc.mockImplementationOnce(async () => ({ data: "applied", error: null }));
      await store.saveDay(day, { base: [], wasCity: "kyoto-city", route: ROUTE });
      const [name, args] = rpc.mock.calls.at(-1)!;
      expect(name).toBe("replace_day_items_checked");
      expect(Object.keys(args).sort()).toEqual(["p_base", "p_city", "p_date", "p_items", "p_route", "p_trip", "p_was_city"]);
      expect(args.p_route).toEqual(ROUTE);
      // A route missing at run time is sent as null, which the database refuses.
      rpc.mockImplementationOnce(async () => ({ data: "stale_day", error: null }));
      await expect(store.saveDay(day, { base: [], wasCity: null } as never)).rejects.toBeInstanceOf(StaleDayError);
      expect(JSON.parse(JSON.stringify(rpc.mock.calls.at(-1)![1]))).toHaveProperty("p_route", null);
    });
    it("a date change: seven keys, p_seen the fingerprint when a date moves, null when none does", async () => {
      const { store, rpc } = withSeen();
      await store.setTripDates({ startDate: "2026-11-21", endDate: "2026-11-24" });
      let [name, args] = rpc.mock.calls.at(-1)!;
      expect(name).toBe("update_trip_dates");
      expect(Object.keys(args).sort()).toEqual(["p_cities", "p_expect", "p_patch", "p_reject", "p_seen", "p_shift", "p_trip"]);
      expect(args.p_seen).toEqual(SEEN);
      await store.setTripDates({ title: "Renamed" });
      [name, args] = rpc.mock.calls.at(-1)!;
      expect(JSON.parse(JSON.stringify(args))).toHaveProperty("p_seen", null);
    });
    it("an Accept: accept_proposal, with the same six keys apply_proposal took", async () => {
      const { store, rpc } = withSeen();
      await store.applyProposal({ summary: "Plan", days: [] }, "message");
      const [name, args] = rpc.mock.calls.at(-1)!;
      expect(name).toBe("accept_proposal");
      expect(Object.keys(args).sort()).toEqual(["p_days", "p_expect_end", "p_expect_start", "p_message", "p_route", "p_trip"]);
    });
    it("a date Accept: accept_proposal_with_dates, with the same ten keys", async () => {
      const { store, rpc } = withSeen();
      rpc.mockResolvedValueOnce({ data: "applied", error: null });
      await store.applyProposal({
        summary: "Dates", days: [],
        dates: { kind: "dates", before: { startDate: "2026-11-20", endDate: "2026-11-23", partySize: 1, title: "Before" }, after: { startDate: "2026-11-21", endDate: "2026-11-24", partySize: 1, title: "Before" }, summary: "Dates" },
      } as Proposal, "message");
      const [name, args] = rpc.mock.calls.at(-1)!;
      expect(name).toBe("accept_proposal_with_dates");
      expect(Object.keys(args).sort()).toEqual(["p_cities", "p_days", "p_expect_end", "p_expect_start", "p_message", "p_patch", "p_reject", "p_route", "p_shift", "p_trip"]);
    });
  });

  describe("a database without 0054 (until the migration is live)", () => {
    it("tells by the state read: trip_seen is an undefined column (42703), so the trip is read again without it", async () => {
      const { store, db, errors, selectCalls } = fixture();
      const from = db.from as unknown as ReturnType<typeof vi.fn<(t: string) => Promise<unknown>>>;
      const real = from.getMockImplementation()!;
      let first = true;
      from.mockImplementation((t: string) => {
        if (t !== "trips" || !first) return real(t);
        first = false;
        errors.trips = Object.assign(new Error("column trips.trip_seen does not exist"), { code: "42703" });
        const q = real(t);
        errors.trips = null;
        return q;
      });
      const state = await store.state();
      expect(selectCalls.filter(([t]) => t === "trips").map(([, c]) => c.includes("trip_seen"))).toEqual([true, false]);
      expect(state.seen).toBeNull();
      expect(state.trip.title).toBe("Before");
    });
    it("an undefined column that isn't trip_seen is a failure, never a reason to fall back", async () => {
      const { store, errors, count } = fixture();
      errors.trips = Object.assign(new Error("column trips.ride_picks does not exist"), { code: "42703" });
      await expect(store.state()).rejects.toThrow("ride_picks");
      expect(count("trips")).toBe(1);
    });
    it("says in the log, by name only, every time it falls back", async () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      try {
        const { store, db, errors, rpc } = fixture();
        const from = db.from as unknown as ReturnType<typeof vi.fn<(t: string) => Promise<unknown>>>;
        const real = from.getMockImplementation()!;
        let first = true;
        from.mockImplementation((t: string) => {
          if (t !== "trips" || !first) return real(t);
          first = false;
          errors.trips = Object.assign(new Error("column trips.trip_seen does not exist"), { code: "42703" });
          const q = real(t);
          errors.trips = null;
          return q;
        });
        rpc.mockImplementation(async (name: string, args: Record<string, unknown>) =>
          name.startsWith("accept_") || "p_route" in args && name === "replace_day_items_checked" || "p_seen" in args ? { error: missing() } : { data: "applied", error: null });
        await store.state();
        await store.saveDay(day, { base: [], wasCity: null, route: ROUTE });
        await store.applyProposal({ summary: "Plan", days: [] }, "message");
        await store.setTripDates({ startDate: "2026-11-21", endDate: "2026-11-24" });
        await store.applyProposal({
          summary: "Dates", days: [],
          dates: { kind: "dates", before: { startDate: "2026-11-20", endDate: "2026-11-23", partySize: 1, title: "Before" }, after: { startDate: "2026-11-21", endDate: "2026-11-24", partySize: 1, title: "Before" }, summary: "Dates" },
        } as Proposal, "message");
        const said = warn.mock.calls.map((c) => String(c[0]));
        for (const name of ["trips.trip_seen", "replace_day_items_checked(p_route)", "accept_proposal", "update_trip_dates(p_seen)", "accept_proposal_with_dates"]) {
          expect(said.some((l) => l.includes(`: ${name},`)), name).toBe(true);
        }
        // Names only: nothing of the trip, the day or the traveller.
        for (const line of said) expect(line).toMatch(/^0054 missing on the database: [a-z_.()]+, used the version from before$/);
      } finally {
        warn.mockRestore();
      }
    });
    it("any other failure of the trip read is thrown, never read again", async () => {
      const { store, errors, count } = fixture();
      errors.trips = Object.assign(new Error("timeout"), { code: "57014" });
      await expect(store.state()).rejects.toThrow("timeout");
      expect(count("trips")).toBe(1);
    });
    it("tells by each write: PGRST202 (no such function) makes the call from before, with the keys from before", async () => {
      const { store, rpc } = fixture();
      const calls: [string, string[]][] = [];
      rpc.mockImplementation(async (name: string, args: Record<string, unknown>) => {
        calls.push([name, Object.keys(args).sort()]);
        const isNew = name === "accept_proposal" || name === "accept_proposal_with_dates"
          || (name === "replace_day_items_checked" && "p_route" in args) || (name === "update_trip_dates" && "p_seen" in args);
        return isNew ? { error: missing() } : { data: "applied", error: null };
      });
      await store.saveDay(day, { base: [], wasCity: "kyoto-city", route: ROUTE });
      await store.applyProposal({ summary: "Plan", days: [] }, "message");
      await store.setTripDates({ startDate: "2026-11-21", endDate: "2026-11-24" });
      expect(calls).toEqual([
        ["replace_day_items_checked", ["p_base", "p_city", "p_date", "p_items", "p_route", "p_trip", "p_was_city"]],
        ["replace_day_items_checked", ["p_base", "p_city", "p_date", "p_items", "p_trip", "p_was_city"]],
        ["accept_proposal", ["p_days", "p_expect_end", "p_expect_start", "p_message", "p_route", "p_trip"]],
        ["apply_proposal", ["p_days", "p_expect_end", "p_expect_start", "p_message", "p_route", "p_trip"]],
        ["update_trip_dates", ["p_cities", "p_expect", "p_patch", "p_reject", "p_seen", "p_shift", "p_trip"]],
        ["update_trip_dates", ["p_cities", "p_expect", "p_patch", "p_reject", "p_shift", "p_trip"]],
      ]);
    });
    it("and the date Accept the same way", async () => {
      const { store, rpc } = fixture();
      const names: string[] = [];
      rpc.mockImplementation(async (name: string) => {
        names.push(name);
        return name === "accept_proposal_with_dates" ? { error: missing() } : { data: "applied", error: null };
      });
      await store.applyProposal({
        summary: "Dates", days: [],
        dates: { kind: "dates", before: { startDate: "2026-11-20", endDate: "2026-11-23", partySize: 1, title: "Before" }, after: { startDate: "2026-11-21", endDate: "2026-11-24", partySize: 1, title: "Before" }, summary: "Dates" },
      } as Proposal, "message");
      expect(names).toEqual(["accept_proposal_with_dates", "apply_proposal_with_dates"]);
    });
    it("any other error is never retried with the function from before", async () => {
      const { store, rpc } = fixture();
      rpc.mockImplementation(async () => ({ error: Object.assign(new Error("write failed"), { code: "P0001" }) }));
      await expect(store.applyProposal({ summary: "Plan", days: [] }, "message")).rejects.toThrow("write failed");
      expect(rpc.mock.calls.map(([n]) => n)).toEqual(["accept_proposal"]);
    });
  });

  it("reads the trip and its fingerprint before anything else", async () => {
    const { store, db } = withSeen();
    const order: string[] = [];
    let tripDone = false;
    const from = db.from as unknown as ReturnType<typeof vi.fn<(t: string) => Promise<unknown>>>;
    const real = from.getMockImplementation()!;
    from.mockImplementation((t: string) => {
      order.push(`${t}${t !== "trips" && !tripDone ? " (before the trip was read)" : ""}`);
      const q = real(t);
      if (t === "trips") q.then(() => { tripDone = true; });
      return q;
    });
    await store.state();
    expect(order[0]).toBe("trips");
    expect(order.filter((o) => o.includes("before the trip was read"))).toEqual([]);
  });

  it("stamps a proposal with the FIRST fingerprint the request read, never a later one", async () => {
    const { store, rows, inserts } = withSeen();
    await store.state();
    (rows.trips as Record<string, unknown>).trip_seen = { ...SEEN, days: "d2" };
    await store.setTripDates({ title: "Renamed" });
    expect((await store.state()).seen).toEqual({ ...SEEN, days: "d2" });
    await store.append("assistant", "How about", { summary: "Plan", days: [] });
    expect(inserts.at(-1)).toMatchObject({ proposal_seen: SEEN });
    await store.append("user", "Thanks");
    expect(inserts.at(-1)).not.toHaveProperty("proposal_seen");
  });

  it("restamp takes the fingerprint the date change returned under its lock, never a later read", async () => {
    const { store, rows, rpc, inserts } = withSeen();
    await store.state();
    const left = { ...SEEN, start: "2026-11-21" };
    rpc.mockImplementation(async (name: string, args: Record<string, unknown>) => {
      if (name !== "update_trip_dates") return { data: "applied", error: null };
      // Committed; then another tab saves before anything reads again.
      Object.assign(rows.trips as Record<string, unknown>, args.p_patch, { trip_seen: { ...left, days: "other tab's stop" } });
      return { data: left, error: null } as never;
    });
    await store.setTripDates({ startDate: "2026-11-21", endDate: "2026-11-24" });
    expect((await store.state()).seen).toEqual({ ...left, days: "other tab's stop" });
    await store.restamp();
    await store.append("assistant", "How about", { summary: "Plan", days: [] });
    expect(inserts.at(-1)).toMatchObject({ proposal_seen: left });
  });

  it("restamp keeps the first stamp when the trip changed elsewhere after the first read, or when no date moved", async () => {
    const left = { ...SEEN, start: "2026-11-21" };
    // Another tab's stop before the write: the write is checked against a
    // fresh read that isn't the first, so its fingerprint isn't adopted.
    {
      const { store, rows, rpc, inserts } = withSeen();
      await store.state();
      (rows.trips as Record<string, unknown>).trip_seen = { ...SEEN, days: "other tab's stop" };
      rpc.mockImplementation(async () => ({ data: left, error: null }) as never);
      await store.setTripDates({ startDate: "2026-11-21", endDate: "2026-11-24" });
      expect(rpc.mock.calls.at(-1)![1].p_seen).toEqual({ ...SEEN, days: "other tab's stop" });
      await store.restamp();
      await store.append("assistant", "How about", { summary: "Plan", days: [] });
      expect(inserts.at(-1)).toMatchObject({ proposal_seen: SEEN });
    }
    // A rename moves no date: never re-stamps, whatever it returns.
    {
      const { store, rpc, inserts } = withSeen();
      await store.state();
      rpc.mockImplementation(async () => ({ data: left, error: null }) as never);
      await store.setTripDates({ title: "Renamed" });
      await store.restamp();
      await store.append("assistant", "How about", { summary: "Plan", days: [] });
      expect(inserts.at(-1)).toMatchObject({ proposal_seen: SEEN });
    }
  });

  it("restampDates takes only the dates the change returned: the route and days stay as first read (0061)", async () => {
    const left = { ...SEEN, start: "2026-11-21", end: "2026-11-24", days: "shifted" };
    {
      const { store, rpc, inserts } = withSeen();
      await store.state();
      rpc.mockImplementation(async () => ({ data: left, error: null }) as never);
      await store.setTripDates({ startDate: "2026-11-21", endDate: "2026-11-24" });
      await store.restampDates();
      await store.append("assistant", "How about", { summary: "Plan", days: [] });
      expect(inserts.at(-1)).toMatchObject({ proposal_seen: { ...SEEN, start: "2026-11-21", end: "2026-11-24" } });
    }
    // Another tab's stop before the write: nothing adopted, as restamp.
    {
      const { store, rows, rpc, inserts } = withSeen();
      await store.state();
      (rows.trips as Record<string, unknown>).trip_seen = { ...SEEN, days: "other tab's stop" };
      rpc.mockImplementation(async () => ({ data: left, error: null }) as never);
      await store.setTripDates({ startDate: "2026-11-21", endDate: "2026-11-24" });
      await store.restampDates();
      await store.append("assistant", "How about", { summary: "Plan", days: [] });
      expect(inserts.at(-1)).toMatchObject({ proposal_seen: SEEN });
    }
  });

  it("restampDates after two moves of its own takes the second move's dates; another tab's change between them stops it at the first, and before them at none", async () => {
    const left1 = { ...SEEN, start: "2026-11-21", end: "2026-11-24", days: "shifted once" };
    const left2 = { ...SEEN, start: "2026-11-22", end: "2026-11-25", days: "shifted twice" };
    {
      // Another tab's stop after the first read, before either move: no
      // later move of this request counts as its own.
      const { store, rows, rpc, inserts } = withSeen();
      await store.state();
      (rows.trips as Record<string, unknown>).trip_seen = { ...SEEN, days: "other tab's stop" };
      const lefts = [{ ...left1, days: "other tab's stop, shifted once" }, { ...left2, days: "other tab's stop, shifted twice" }];
      rpc.mockImplementation(async (name: string, args: Record<string, unknown>) => {
        if (name !== "update_trip_dates") return { data: "applied", error: null };
        const left = lefts.shift()!;
        Object.assign(rows.trips as Record<string, unknown>, args.p_patch, { trip_seen: left });
        return { data: left, error: null } as never;
      });
      await store.setTripDates({ startDate: "2026-11-21", endDate: "2026-11-24" });
      await store.restampDates();
      await store.setTripDates({ startDate: "2026-11-22", endDate: "2026-11-25" });
      await store.restampDates();
      await store.append("assistant", "How about", { summary: "Plan", days: [] });
      expect(inserts.at(-1)).toMatchObject({ proposal_seen: SEEN });
    }
    for (const otherTab of [false, true]) {
      const { store, rows, rpc, inserts } = withSeen();
      await store.state();
      const lefts = [left1, left2];
      rpc.mockImplementation(async (name: string, args: Record<string, unknown>) => {
        if (name !== "update_trip_dates") return { data: "applied", error: null };
        const left = lefts.shift()!;
        Object.assign(rows.trips as Record<string, unknown>, args.p_patch, { trip_seen: left });
        return { data: left, error: null } as never;
      });
      await store.setTripDates({ startDate: "2026-11-21", endDate: "2026-11-24" });
      await store.restampDates();
      if (otherTab) (rows.trips as Record<string, unknown>).trip_seen = { ...left1, days: "other tab's stop" };
      await store.setTripDates({ startDate: "2026-11-22", endDate: "2026-11-25" });
      await store.restampDates();
      await store.append("assistant", "How about", { summary: "Plan", days: [] });
      const dates = otherTab ? { start: left1.start, end: left1.end } : { start: left2.start, end: left2.end };
      expect(inserts.at(-1), String(otherTab)).toMatchObject({ proposal_seen: { ...SEEN, ...dates } });
    }
  });

  it("a rename then its own date move: the move still counts as its own (a rename changes nothing it knows)", async () => {
    // As a turn that proposed a route, renamed the trip, moved the dates
    // without asking, then planned days: restampDates takes the move's dates.
    const left = { ...SEEN, start: "2026-11-21", end: "2026-11-24", days: "shifted" };
    const { store, rows, rpc, inserts } = withSeen();
    await store.state();
    rpc.mockImplementation(async (name: string, args: Record<string, unknown>) => {
      if (name !== "update_trip_dates") return { data: "applied", error: null };
      const moves = "start_date" in (args.p_patch as object);
      Object.assign(rows.trips as Record<string, unknown>, args.p_patch, moves ? { trip_seen: left } : {});
      return { data: moves ? left : SEEN, error: null } as never;
    });
    await store.setTripDates({ title: "Renamed" });
    await store.restampDates();
    await store.setTripDates({ startDate: "2026-11-21", endDate: "2026-11-24" });
    await store.restampDates();
    await store.append("assistant", "How about", { summary: "Plan", days: [] });
    expect(inserts.at(-1)).toMatchObject({ proposal_seen: { ...SEEN, start: left.start, end: left.end } });
  });

  it("restamp after two moves of its own takes the second; another tab's change between them keeps the first move's", async () => {
    const left1 = { ...SEEN, start: "2026-11-21", end: "2026-11-24", days: "shifted once" };
    const left2 = { ...SEEN, start: "2026-11-22", end: "2026-11-25", days: "shifted twice" };
    for (const otherTab of [false, true]) {
      const { store, rows, rpc, inserts } = withSeen();
      await store.state();
      const lefts = [left1, left2];
      rpc.mockImplementation(async (name: string, args: Record<string, unknown>) => {
        if (name !== "update_trip_dates") return { data: "applied", error: null };
        const left = lefts.shift()!;
        Object.assign(rows.trips as Record<string, unknown>, args.p_patch, { trip_seen: left });
        return { data: left, error: null } as never;
      });
      await store.setTripDates({ startDate: "2026-11-21", endDate: "2026-11-24" });
      await store.restamp();
      if (otherTab) (rows.trips as Record<string, unknown>).trip_seen = { ...left1, days: "other tab's stop" };
      await store.setTripDates({ startDate: "2026-11-22", endDate: "2026-11-25" });
      await store.restamp();
      await store.append("assistant", "How about", { summary: "Plan", days: [] });
      expect(inserts.at(-1), String(otherTab)).toMatchObject({ proposal_seen: otherTab ? left1 : left2 });
    }
  });

  it("restamp keeps the first stamp when the date change returned nothing (the function from before)", async () => {
    for (const data of [null, ""]) {
      const { store, rpc, inserts } = withSeen();
      await store.state();
      rpc.mockImplementation(async () => ({ data, error: null }) as never);
      await store.setTripDates({ startDate: "2026-11-21", endDate: "2026-11-24" });
      await store.restamp();
      await store.append("assistant", "How about", { summary: "Plan", days: [] });
      expect(inserts.at(-1), String(data)).toMatchObject({ proposal_seen: SEEN });
    }
  });

  it("stamps nothing from a database without 0054, so the insert names no column it lacks", async () => {
    const { store, inserts } = withSeen(null);
    await store.state();
    await store.append("assistant", "How about", { summary: "Plan", days: [] });
    expect(inserts.at(-1)).not.toHaveProperty("proposal_seen");
  });

  it("keeps the fingerprint out of the trip Bento Man is told about", async () => {
    const { store } = withSeen();
    const state = await store.state();
    expect(state.seen).toEqual(SEEN);
    expect(state.trip).not.toHaveProperty("trip_seen");
    expect(state.trip).not.toHaveProperty("seen");
    expect(await store.setTripDates({ title: "Renamed" })).not.toHaveProperty("seen");
  });

  describe("a date change reads the trip fresh, and tries once more if the plan moved meanwhile", () => {
    const planChanged = () => Object.assign(new Error("the plan changed meanwhile - check it and try again"), { code: "P0001" });
    it("never works from a state read earlier in the request", async () => {
      const { store, count } = withSeen();
      await store.state();
      const before = count("trips");
      await store.setTripDates({ startDate: "2026-11-21", endDate: "2026-11-24" });
      expect(count("trips")).toBeGreaterThan(before + 1);
    });
    it("saves on the second try when the first meets a change", async () => {
      const { store, rpc } = withSeen();
      rpc.mockResolvedValueOnce({ error: planChanged() });
      await expect(store.setTripDates({ startDate: "2026-11-21", endDate: "2026-11-24" })).resolves.toMatchObject({ startDate: "2026-11-21" });
      expect(rpc.mock.calls.map(([n]) => n)).toEqual(["update_trip_dates", "update_trip_dates"]);
    });
    it("refuses with PlanChangedError when the second meets one too, in the Edit trip form's words", async () => {
      const { store, rpc } = withSeen();
      rpc.mockResolvedValue({ error: planChanged() });
      const err = await store.setTripDates({ startDate: "2026-11-21", endDate: "2026-11-24" }).catch((e) => e);
      expect(err).toBeInstanceOf(PlanChangedError);
      expect(err.message).toBe(copy.plan.dates.planChangedMeanwhile);
      expect(rpc).toHaveBeenCalledTimes(2);
    });
  });
});
