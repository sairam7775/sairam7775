/** The day box's "what's off" lines read as little as they can (review #13):
 *  only the selected day's places, through places_public, and no bookings
 *  (the page already has them). */
import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { copy } from "@/copy";
import { DEFAULT_PREFS, type TripState } from "@/lib/bento-man/store";
import { kyoto } from "@/lib/engine/__fixtures__/kyoto";
import { savedStopWarnings, stopWarningPlaces, tripStopWarningPlaces, tripStopWarnings } from "../stop-warnings";

const item = (placeId: string, startMin: number, sortOrder: number) => ({ placeId, name: placeId, sortOrder, startMin, durationMin: 60, locked: false, reason: null, reasonTerms: [], arriveMode: null, arriveMinutes: null, arriveDetail: null });
const state: TripState = {
  trip: { id: "t", title: null, startDate: "2026-11-20", endDate: "2026-11-25", partySize: 1, status: "planning" },
  prefs: DEFAULT_PREFS,
  cities: [],
  // Monday 23 November.
  days: [{ date: "2026-11-23", cityId: "kyoto-city", city: { name: "Kyoto", tier: "deep" }, items: [item("kyt-national-museum", 600, 0), item("custom:ramen", 720, 1)] }],
  pendingProposal: null,
};

function stubDb(rows: unknown[]) {
  const calls: { table: string; columns: string; ids?: string[] }[] = [];
  const from = vi.fn((table: string) => {
    const call: { table: string; columns: string; ids?: string[] } = { table, columns: "" };
    calls.push(call);
    const q = Object.assign(Promise.resolve({ data: rows, error: null }), {
      select: (c: string) => { call.columns = c; return q; },
      in: (_: string, ids: string[]) => { call.ids = ids; return q; },
    });
    return q;
  });
  return { db: { from } as unknown as SupabaseClient, calls };
}

describe("stopWarningPlaces", () => {
  it("reads only the day's Bento places, through places_public", async () => {
    const museum = kyoto.find((p) => p.id === "kyt-national-museum")!;
    const { db, calls } = stubDb([{ id: museum.id, city_id: "kyoto-city", name: museum.name, verification_status: "verified" }]);
    const places = await stopWarningPlaces(db, state, "2026-11-23");
    expect(calls).toHaveLength(1);
    expect(calls[0].table).toBe("places_public");
    expect(calls[0].ids).toEqual(["kyt-national-museum"]);
    expect([...places.keys()]).toEqual(["kyt-national-museum"]);
  });

  it("reads nothing for a day with no Bento stops", async () => {
    const { db, calls } = stubDb([]);
    await stopWarningPlaces(db, { ...state, days: [{ ...state.days[0], items: [item("custom:ramen", 720, 0)] }] }, "2026-11-23");
    expect(calls).toHaveLength(0);
  });
});

describe("savedStopWarnings", () => {
  it("says what's off, from the bookings the page already has", () => {
    const places = new Map(kyoto.map((p) => [p.id, p]));
    const w = savedStopWarnings({ state, date: "2026-11-23", places, bookings: [] });
    expect(w.get("kyt-national-museum")).toEqual([copy.plan.leftOut.closed("Monday")]);
    expect(w.has("custom:ramen")).toBe(false);
  });
});

// The download prints every day, so it says what's off about every day's
// stops, read and worked out the way the day box does it for one.
describe("the whole trip's warnings, for the download", () => {
  const trip: TripState = {
    ...state,
    days: [
      // Monday: the museum is closed; Tofuku-ji, added anyway at 16:00, runs past its 16:30 closing.
      { date: "2026-11-23", cityId: "kyoto-city", city: { name: "Kyoto", tier: "deep" }, items: [item("kyt-national-museum", 600, 0), item("kyt-tofukuji", 960, 1), item("custom:ramen", 1080, 2)] },
      // Tuesday: a clean day.
      { date: "2026-11-24", cityId: "kyoto-city", city: { name: "Kyoto", tier: "deep" }, items: [item("kyt-kiyomizu", 540, 0)] },
    ],
  };
  const byDay = new Map(trip.days.map((d) => [d.date, new Map(kyoto.map((p) => [p.id, p]))]));

  it("reads every planned day's Bento places in one read, through places_public", async () => {
    const rows = ["kyt-national-museum", "kyt-tofukuji", "kyt-kiyomizu"].map((id) => ({ id, city_id: "kyoto-city", name: id, verification_status: "verified" }));
    const { db, calls } = stubDb(rows);
    const places = await tripStopWarningPlaces(db, trip);
    expect(calls).toHaveLength(1);
    expect(calls[0].table).toBe("places_public");
    expect(calls[0].ids).toEqual(["kyt-national-museum", "kyt-tofukuji", "kyt-kiyomizu"]);
    expect([...places.keys()]).toEqual(["2026-11-23", "2026-11-24"]);
    expect([...places.get("2026-11-24")!.keys()]).toEqual(["kyt-kiyomizu"]);
  });

  it("says each day's problems in the day box's words, and nothing for a clean day", () => {
    const w = tripStopWarnings({ state: trip, places: byDay, bookings: [] });
    expect(w.get("2026-11-23")?.get("kyt-national-museum")).toEqual([copy.plan.leftOut.closed("Monday")]);
    expect(w.get("2026-11-23")?.get("kyt-tofukuji")).toEqual([copy.plan.warnings.closesDuring("Tofuku-ji", "16:30", "17:00")]);
    expect(w.get("2026-11-23")?.has("custom:ramen")).toBe(false);
    expect(w.get("2026-11-24")?.size ?? 0).toBe(0);
    // The same lines the day box works out for that day.
    expect(w.get("2026-11-23")).toEqual(savedStopWarnings({ state: trip, date: "2026-11-23", places: byDay.get("2026-11-23")!, bookings: [] }));
  });

  it("measures a travel day less its move, as the day box does", () => {
    // From 14:00, a standard day less a 290-minute move ends at 18:10; a
    // 270-minute walk ends at 18:30. Without the move the day runs to 19:00.
    const late = { ...trip, days: [{ ...trip.days[1], items: [{ ...item("kyt-ninenzaka", 840, 0), durationMin: 270 }] }] };
    const places = new Map([["2026-11-24", new Map(kyoto.map((p) => [p.id, p]))]]);
    const w = tripStopWarnings({ state: late, places, bookings: [], moves: new Map([["2026-11-24", { minutes: 290 }]]) });
    expect(w.get("2026-11-24")?.get("kyt-ninenzaka")).toEqual([copy.plan.leftOut.pastDayEnd("18:10")]);
    expect(tripStopWarnings({ state: late, places, bookings: [] }).size).toBe(0);
  });
});
