/** A trial ("what if") — a proposal, a re-plan, a preview — works on its
 *  own copy of the trip. Whatever it does to what it read, and whether or
 *  not the traveller accepts it, the real plan reads as it did. */
import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { buildGraph } from "@/lib/transit/graph";
import { MemoryStore } from "../store.memory";
import { SupabaseStore } from "../store.supabase";
import type { TripState, TripStore } from "../store";
import { replanDay, runTool, type ToolContext } from "../tools";

vi.mock("@/lib/transit/load", () => ({ loadGraph: async () => buildGraph([], []) }));

const nov = { startDate: "2026-11-20", endDate: "2026-11-29" };
const prefs = { pace: "standard" as const, interestTags: ["art", "nature"] as ("art" | "nature")[], energy: 0.4, crowdTolerance: 0.6, discovery: 0.5, excludes: [] };
const route = { trip: nov, prefs, cities: [{ cityId: "osaka-city", nights: 2 }, { cityId: "kyoto-city", nights: 5 }, { cityId: "hiroshima-city", nights: 2 }] };

/** A SupabaseStore over rows held in memory: no database. */
function supabaseStore() {
  const rows: Record<string, unknown> = {
    trips: { id: "trip", title: "Kansai", start_date: "2026-11-20", end_date: "2026-11-23", party_size: 1, status: "planning" },
    user_preferences: null,
    trip_cities: [{ city_id: "kyoto-city", nights: 3, sort_order: 0, budget_band: null, reason: null }],
    itinerary_days: [{ date: "2026-11-21", city_id: "kyoto-city", itinerary_items: [
      { id: "i1", place_id: "temple", sort_order: 0, start_time: "09:00", duration_min: 60, locked: true },
    ] }],
    chat_messages: null,
    city_coverage: [{ city_id: "kyoto-city", name: "Kyoto", coverage_tier: "deep", verified_places: 25 }],
    places_public: [{ id: "temple", name: "Temple", name_ja: "寺" }],
  };
  const from = (table: string) => {
    const query = Object.assign(Promise.resolve({ data: structuredClone(rows[table]), error: null }), {
      select: () => query, eq: () => query, in: () => query, order: () => query, limit: () => query, range: () => query,
      maybeSingle: () => query, single: () => query,
    });
    return query;
  };
  return new SupabaseStore({ from, rpc: async () => ({ error: null }) } as unknown as SupabaseClient, "trip", "user");
}

/** What a trial might do to the trip it read, then throw away. */
function tryThenReject(s: TripState) {
  s.trip.startDate = "2027-01-01";
  s.prefs.pace = "packed";
  s.prefs.interestTags.push("food");
  s.cities.reverse();
  s.cities[0].nights = 9;
  s.days[0]?.items.push({ ...s.days[0].items[0], placeId: "trial-stop" });
  s.days.length = 0;
}

describe("each read of the trip is the reader's own", () => {
  for (const [name, make] of [["SupabaseStore", supabaseStore], ["MemoryStore", () => new MemoryStore({ ...route, days: [{ date: "2026-11-21", cityId: "osaka-city", items: [{ placeId: "osk-castle", name: "Osaka Castle", sortOrder: 0, startMin: 540, durationMin: 90, locked: true, reason: null, reasonTerms: [], arriveMode: null, arriveMinutes: null, arriveDetail: null }] }] })]] as const) {
    it(`${name}: a trial that changes what it read leaves the real plan as it was`, async () => {
      const store: TripStore = make();
      const real = structuredClone(await store.state());
      tryThenReject(await store.state());
      expect(await store.state()).toEqual(real);
    });

    it(`${name}: readers at the same moment get copies too`, async () => {
      const store: TripStore = make();
      const [a, b] = await Promise.all([store.state(), store.state()]);
      const real = structuredClone(b);
      tryThenReject(a);
      expect(b).toEqual(real);
      expect(await store.state()).toEqual(real);
    });
  }
});

/** Reads that throw on any write: a tool that changed what it read fails. */
function deepFreeze<T>(o: T, seen = new Set<unknown>()): T {
  if (o && typeof o === "object" && !seen.has(o)) {
    seen.add(o);
    for (const v of o instanceof Map || o instanceof Set ? [...o.values()] : Object.values(o)) deepFreeze(v, seen);
    Object.freeze(o);
  }
  return o;
}
const READS = new Set(["state", "cities", "places", "graph", "bookings", "searchPlaces"]);
function readOnly(store: TripStore): TripStore {
  return new Proxy(store, {
    get(target, key) {
      const v = Reflect.get(target, key, target);
      if (typeof v !== "function") return v;
      return READS.has(String(key)) ? async (...a: unknown[]) => deepFreeze(await v.apply(target, a)) : v.bind(target);
    },
  });
}

describe("Bento Man's trial tools change nothing they read", () => {
  const trials: [string, unknown][] = [
    ["assess_route", { cities: [{ city_id: "kyoto-city", nights: 9 }] }],
    ["propose_route", { cities: [{ city_id: "kyoto-city", nights: 7, reason: "Kyoto first" }, { city_id: "hiroshima-city", nights: 2, reason: "then west" }] }],
    ["suggest_route", {}],
    ["plan_days", {}],
    ["set_trip_dates", { start_date: "2026-11-22", end_date: "2026-12-01" }],
    ["route_between", { from: "kyt-fushimi-inari", to: "kyt-kinkakuji" }],
    ["check_rail_passes", {}],
  ];
  for (const [name, input] of trials) {
    it(`${name}, then rejected: the real plan reads as before`, async () => {
      const store = new MemoryStore(route);
      const before = await store.state();
      const ctx: ToolContext = { store: readOnly(store), today: "2026-09-15", proposal: null };
      const r = await runTool(name, input, ctx);
      expect(r.isError ?? false).toBe(false);
      expect(await store.state()).toEqual(before);
    });
  }

  it("a whole turn of trials, on dates and a route proposed in it, then rejected", async () => {
    const store = new MemoryStore(route);
    const before = await store.state();
    const ctx: ToolContext = { store: readOnly(store), today: "2026-09-15", proposal: null };
    for (const [name, input] of [trials[4], trials[1], trials[3]]) expect((await runTool(name, input, ctx)).isError ?? false).toBe(false);
    expect(ctx.proposal?.days.length).toBeGreaterThan(0);
    expect(await store.state()).toEqual(before);
  });

  it("replan_day on saved days, then rejected: the saved days read as before", async () => {
    const store = new MemoryStore(route);
    const plan: ToolContext = { store, today: "2026-09-15", proposal: null };
    await runTool("plan_days", {}, plan);
    await store.applyProposal(plan.proposal!);
    const before = await store.state();
    const ctx: ToolContext = { store: readOnly(store), today: "2026-09-15", proposal: null };
    for (const date of ["2026-11-20", "2026-11-23", "2026-11-28"]) {
      expect((await runTool("replan_day", { date, ops: [{ op: "start_at", time: "10:00" }] }, ctx)).isError ?? false).toBe(false);
      expect("error" in await replanDay(readOnly(store), date, [{ op: "avoid_category", category: "temple" }])).toBe(false);
    }
    expect(await store.state()).toEqual(before);
  });
});
