/** The day box's "what's off" lines read as little as they can (review #13):
 *  only the selected day's places, through places_public, and no bookings
 *  (the page already has them). */
import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { copy } from "@/copy";
import { DEFAULT_PREFS, type TripState } from "@/lib/bento-man/store";
import { kyoto } from "@/lib/engine/__fixtures__/kyoto";
import { STOP_PLACE_BATCH, savedStopWarnings, stopWarningPlaces, tripStopWarningPlaces, tripStopWarnings } from "../stop-warnings";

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
      order: () => q,
      range: () => q,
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

// Review P2: a long trip's places are more than one request can carry (the
// id list in the address) or answer (the API's row cap, which drops the
// rest without an error). The read goes in batches, each paged, and any
// failed request throws rather than printing a cleaner plan.
describe("a long trip's places, read in batches", () => {
  const PER_DAY = 10;
  const DAYS = 25; // 250 places: more than two batches.
  const date = (n: number) => `2026-12-${String(n + 1).padStart(2, "0")}`;
  const pid = (d: number, k: number) => `p-${String(d).padStart(2, "0")}-${k}`;
  // Each place is closed on the date it's planned: one line per stop.
  const rows = Array.from({ length: DAYS }, (_, d) => Array.from({ length: PER_DAY }, (_, k) => ({
    id: pid(d, k), city_id: "kyoto-city", name: `Place ${d}-${k}`, category: "temple", verification_status: "verified",
    duration_taste_min: 60, duration_typical_min: 60, duration_full_min: 60, closed_dates: [date(d)],
  }))).flat();
  const long: TripState = {
    ...state,
    trip: { ...state.trip, startDate: date(0), endDate: date(DAYS) },
    days: Array.from({ length: DAYS }, (_, d) => ({
      date: date(d), cityId: "kyoto-city", city: { name: "Kyoto", tier: "deep" as const },
      items: Array.from({ length: PER_DAY }, (_, k) => item(pid(d, k), 540 + k * 30, k)),
    })),
  };

  /** places_public as the API answers it: at most `cap` rows a response
   *  with the exact count, a failure for any request holding `failId`. */
  function cappedDb(cap: number, failId?: string) {
    const requests: string[][] = [];
    const from = vi.fn(() => {
      let ids: string[] = [];
      let lo = 0, hi = 0;
      const q = {
        select: () => q,
        in: (_: string, v: string[]) => { ids = v; requests.push(v); return q; },
        order: () => q,
        range: (a: number, b: number) => { lo = a; hi = b; return q; },
        then: (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) => {
          const hit = rows.filter((r) => ids.includes(r.id)).sort((x, y) => x.id.localeCompare(y.id));
          const res = failId && ids.includes(failId)
            ? { data: null, error: new Error("request failed"), count: null }
            : { data: hit.slice(lo, Math.min(hi + 1, lo + cap)), error: null, count: hit.length };
          return Promise.resolve(res).then(ok, bad);
        },
      };
      return q;
    });
    return { db: { from } as unknown as SupabaseClient, requests };
  }

  it("asks for no more than a batch of ids at once, and gets every place past the row cap", async () => {
    const { db, requests } = cappedDb(30);
    const places = await tripStopWarningPlaces(db, long);
    expect(Math.max(...requests.map((r) => r.length))).toBeLessThanOrEqual(STOP_PLACE_BATCH);
    expect(new Set(requests.flat()).size).toBe(DAYS * PER_DAY);
    const download = tripStopWarnings({ state: long, places, bookings: [] });
    for (const d of long.days) {
      const box = savedStopWarnings({ state: long, date: d.date, places: await stopWarningPlaces(cappedDb(30).db, long, d.date), bookings: [] });
      expect(box.size).toBe(PER_DAY);
      expect(download.get(d.date)).toEqual(box);
    }
  });

  it("throws when any batch fails, rather than printing less", async () => {
    const { db } = cappedDb(30, pid(DAYS - 1, 0));
    await expect(tripStopWarningPlaces(db, long)).rejects.toThrow("request failed");
  });
});

// Part closures (0055): read with the places, only for these warnings, and
// read again without them while the database has no such column yet.
describe("parts of a place shut that day", () => {
  const castle = { id: "kyt-nijo-castle", city_id: "kyoto-city", name: "Nijo Castle", category: "castle", verification_status: "verified",
    duration_taste_min: 60, duration_typical_min: 60, duration_full_min: 60 };
  // Tuesday 5 January 2027.
  const tuesday: TripState = { ...state, days: [{ date: "2027-01-05", cityId: "kyoto-city", city: { name: "Kyoto", tier: "deep" }, items: [item("kyt-nijo-castle", 600, 0)] }] };
  const parts = [{ part: "Ninomaru Palace", dates: ["2027-01-05"] }];

  /** places_public answering one select: an undefined column for one that
   *  names part_closures when `before0055`, or `fail` for every read. */
  function db(before0055: boolean, stored: unknown = parts, fail?: { code: string; message: string }) {
    const selects: string[] = [];
    const from = vi.fn(() => {
      let columns = "";
      const q = {
        select: (c: string) => { columns = c; selects.push(c); return q; },
        in: () => q,
        order: () => q,
        range: () => q,
        then: (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) => Promise.resolve(fail
          ? { data: null, error: fail, count: null }
          : before0055 && columns.includes("part_closures")
          ? { data: null, error: { code: "42703", message: "column places_public.part_closures does not exist" }, count: null }
          : { data: [before0055 ? castle : { ...castle, part_closures: stored }], error: null, count: 1 }).then(ok, bad),
      };
      return q;
    });
    return { db: { from } as unknown as SupabaseClient, selects };
  }

  it("reads them with the day's places in the same request, and says so under the stop", async () => {
    const { db: read, selects } = db(false);
    const places = await stopWarningPlaces(read, tuesday, "2027-01-05");
    expect(selects).toHaveLength(1);
    expect(selects[0]).toContain("part_closures");
    expect(places.get("kyt-nijo-castle")?.partClosures).toEqual(parts);
    expect(savedStopWarnings({ state: tuesday, date: "2027-01-05", places, bookings: [] }).get("kyt-nijo-castle")).toEqual([copy.plan.fit.partsShut(["Ninomaru Palace"])]);
    // The download reads and says the same.
    const byDay = await tripStopWarningPlaces(db(false).db, tuesday);
    expect(tripStopWarnings({ state: tuesday, places: byDay, bookings: [] }).get("2027-01-05")?.get("kyt-nijo-castle")).toEqual([copy.plan.fit.partsShut(["Ninomaru Palace"])]);
  });

  it("reads the places again without them on a database from before 0055, and says nothing of them", async () => {
    const { db: read, selects } = db(true);
    const places = await stopWarningPlaces(read, tuesday, "2027-01-05");
    expect(selects).toHaveLength(2);
    expect(selects[1]).not.toContain("part_closures");
    expect(places.get("kyt-nijo-castle")).toBeDefined();
    expect(places.get("kyt-nijo-castle")).not.toHaveProperty("partClosures");
    expect(savedStopWarnings({ state: tuesday, date: "2027-01-05", places, bookings: [] }).size).toBe(0);
  });

  it("reads again only for part_closures missing, and throws on any other failure", async () => {
    for (const fail of [
      { code: "42703", message: "column places_public.dated_hours does not exist" },
      { code: "57014", message: "canceling statement due to statement timeout" },
      { code: "PGRST000", message: "part_closures: could not connect" },
    ]) {
      const { db: read, selects } = db(false, parts, fail);
      await expect(stopWarningPlaces(read, tuesday, "2027-01-05")).rejects.toMatchObject(fail);
      expect(selects, fail.code).toHaveLength(1);
    }
  });

  it("says once on the server, as a warning, that the database has no part_closures yet", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      // A server process of its own: the warning is said once per process.
      vi.resetModules();
      const { stopWarningPlaces: read } = await import("../stop-warnings");
      await read(db(true).db, tuesday, "2027-01-05");
      await read(db(true).db, tuesday, "2027-01-05");
      expect(warn.mock.calls.filter((c) => String(c[0]).includes("part_closures"))).toHaveLength(1);
      expect(error).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
      error.mockRestore();
    }
  });

  // The place's own shelter level (0059), for the cue on a day planned for
  // rain: read in the same request, and read again without it, keeping the
  // part closures, on a database from before 0059.
  it("reads each place's own shelter with them, and again without it before 0059, keeping the part closures", async () => {
    const selects: string[] = [];
    const before0059 = (c: string) => /\bshelter\b/.test(c);
    const from = vi.fn(() => {
      let columns = "";
      const q = {
        select: (c: string) => { columns = c; selects.push(c); return q; },
        in: () => q, order: () => q, range: () => q,
        then: (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) => Promise.resolve(before0059(columns)
          ? { data: null, error: { code: "42703", message: "column places_public.shelter does not exist" }, count: null }
          : { data: [{ ...castle, part_closures: parts }], error: null, count: 1 }).then(ok, bad),
      };
      return q;
    });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const places = await stopWarningPlaces({ from } as unknown as SupabaseClient, tuesday, "2027-01-05");
    warn.mockRestore();
    expect(selects).toHaveLength(2);
    expect(selects[0]).toMatch(/\bshelter\b/);
    expect(selects[1]).toContain("part_closures");
    expect(selects[1]).not.toMatch(/\bshelter\b/);
    expect(places.get("kyt-nijo-castle")?.partClosures).toEqual(parts);
    expect(places.get("kyt-nijo-castle")).not.toHaveProperty("shelter");
    const own = await stopWarningPlaces(db(false, parts).db, tuesday, "2027-01-05");
    expect(own.get("kyt-nijo-castle")).not.toHaveProperty("shelter");
  });

  it("puts a place's own shelter on it when it has one", async () => {
    const from = vi.fn(() => {
      const q = {
        select: () => q, in: () => q, order: () => q, range: () => q,
        then: (ok: (v: unknown) => unknown) => Promise.resolve({ data: [{ ...castle, part_closures: [], shelter: "outdoor" }], error: null, count: 1 }).then(ok),
      };
      return q;
    });
    const places = await stopWarningPlaces({ from } as unknown as SupabaseClient, tuesday, "2027-01-05");
    expect(places.get("kyt-nijo-castle")?.shelter).toBe("outdoor");
  });

  it("leaves them off a place with none", async () => {
    const { db: read } = db(false, []);
    const places = await stopWarningPlaces(read, tuesday, "2027-01-05");
    expect(Object.keys(places.get("kyt-nijo-castle")!)).not.toContain("partClosures");
  });
});
