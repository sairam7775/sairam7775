/** The real reminder loader, run as the cron runs it: no traveller session.
 *  The cookie client (`@/lib/supabase/server`) stands for a visitor with
 *  none, who reads no stations or trains under RLS (0003) and gets empty
 *  lists without an error. The reminder must still carry the passes that
 *  pay and the flight to book, so the loader must read the train network
 *  with the client it was given (the service role), and never fill the
 *  shared graph cache from it. */
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { edges, stations } from "@/lib/transit/seed";
import { invalidateGraphCache, loadGraph } from "@/lib/transit/load";
import { loadReminderFacts } from "./trip-reminder-load";

type Row = Record<string, unknown>;

/** Answers like PostgREST over fixed tables: filters by eq/in on plain
 *  columns, pages with range, counts on request. */
function fakeClient(tables: Record<string, Row[]>) {
  const reads: string[] = [];
  const from = vi.fn((table: string) => {
    reads.push(table);
    let rows = [...(tables[table] ?? [])];
    let count: string | undefined;
    let single = false;
    let slice: [number, number] | null = null;
    const result = () => {
      const all = rows;
      const page = slice ? all.slice(slice[0], slice[1] + 1) : all;
      return { data: single ? (page[0] ?? null) : page, error: null, count: count === "exact" ? all.length : null };
    };
    const q = {
      select: (_c: string, o?: { count?: string }) => { count = o?.count; return q; },
      eq: (col: string, val: unknown) => { rows = rows.filter((r) => !(col in r) || r[col] === val); return q; },
      in: (col: string, vals: unknown[]) => { rows = rows.filter((r) => !(col in r) || vals.includes(r[col])); return q; },
      order: () => q,
      limit: () => q,
      range: (a: number, b: number) => { slice = [a, b]; return q; },
      maybeSingle: () => { single = true; return q; },
      then: (resolve: (v: unknown) => void, reject?: (e: unknown) => void) => Promise.resolve(result()).then(resolve, reject),
    };
    return q;
  });
  return { client: { from, rpc: vi.fn() } as unknown as SupabaseClient, reads };
}

const noSession = fakeClient({});
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => noSession.client }));

const city = (id: string, name: string) => ({ city_id: id, name, coverage_tier: "deep", transit_note: null, verified_places: 20 });
const networkTables = {
  stations: stations.map((s) => ({ id: s.id, name: s.name, name_ja: s.nameJa ?? null, city_id: s.cityId ?? null, coords: null, lines: s.lines })),
  station_edges: edges.map((e) => ({
    from_station: e.from, to_station: e.to, line: e.line, mode: e.mode, operator: e.operator ?? null,
    km: e.km ?? null, minutes: e.minutes, fare_jpy: e.fareJpy ?? null, stops: e.stops ?? 1, note: e.note ?? null,
  })),
  city_coverage: [city("osaka-city", "Osaka"), city("kyoto-city", "Kyoto"), city("hiroshima-city", "Hiroshima"), city("tokyo-city", "Tokyo"), city("sapporo", "Sapporo")],
  places_public: [],
  user_preferences: [],
  chat_messages: [],
  bookings: [],
  gap_dismissals: [],
};

const USER = "10000000-0000-4000-8000-000000000001";
const dayCity = (id: string, name: string) => ({ name, coverage_tier: "deep", city_id: id });

/** A trip as the service role reads it. */
function tripTables(id: string, start: string, end: string, route: { city: string; name: string; nights: number; arrive: string; depart: string }[], days: Row[]) {
  return {
    trips: [{ id, user_id: USER, title: "Test trip", start_date: start, end_date: end, party_size: 1, status: "planning", ride_picks: [] }],
    trip_cities: route.map((c, i) => ({
      trip_id: id, city_id: c.city, nights: c.nights, sort_order: i, budget_band: null, reason: null,
      arrive_date: c.arrive, depart_date: c.depart, cities: { name: c.name, coverage_tier: "deep" },
    })),
    itinerary_days: days,
  };
}

afterEach(() => invalidateGraphCache());

describe("loadReminderFacts with no traveller session (the cron)", () => {
  it("carries the rail pass that pays: a Hiroshima day trip from an Osaka stay", async () => {
    const trip = "00000000-0000-4000-8000-0000000000a1";
    const admin = fakeClient({
      ...networkTables,
      ...tripTables(trip, "2027-03-08", "2027-03-13",
        [{ city: "osaka-city", name: "Osaka", nights: 3, arrive: "2027-03-08", depart: "2027-03-11" }, { city: "kyoto-city", name: "Kyoto", nights: 2, arrive: "2027-03-11", depart: "2027-03-13" }],
        [{ id: "d1", trip_id: trip, date: "2027-03-09", city_id: "hiroshima-city", cities: dayCity("hiroshima-city", "Hiroshima"), itinerary_items: [] }]),
    });
    const facts = await loadReminderFacts(admin.client, { trip_id: trip, user_id: USER, email: "x@example.test", kind: "week", start_date: "2027-03-08" }, "2027-03-01");
    expect(facts.passes.some((p) => /Kansai-Hiroshima Area Pass/.test(p) && /Pays for itself/.test(p))).toBe(true);
    // The network came from the service role, not the empty visitor client.
    expect(admin.reads).toContain("station_edges");
    expect(noSession.reads).not.toContain("station_edges");
  });

  it("lists the flight to book on a day the plan flies: Tokyo to Sapporo", async () => {
    const trip = "00000000-0000-4000-8000-0000000000a2";
    const admin = fakeClient({
      ...networkTables,
      ...tripTables(trip, "2027-03-08", "2027-03-12",
        [{ city: "tokyo-city", name: "Tokyo", nights: 2, arrive: "2027-03-08", depart: "2027-03-10" }, { city: "sapporo", name: "Sapporo", nights: 2, arrive: "2027-03-10", depart: "2027-03-12" }],
        []),
    });
    const facts = await loadReminderFacts(admin.client, { trip_id: trip, user_id: USER, email: "x@example.test", kind: "week", start_date: "2027-03-08" }, "2027-03-01");
    expect(facts.toBook.some((line) => /Tokyo to Sapporo/.test(line))).toBe(true);
    expect(facts.bookingsChecked).toBe("all");
  });

  it("leaves the shared graph cache alone: a later page still reads its own network", async () => {
    const trip = "00000000-0000-4000-8000-0000000000a3";
    const admin = fakeClient({
      ...networkTables,
      ...tripTables(trip, "2027-03-08", "2027-03-10", [{ city: "kyoto-city", name: "Kyoto", nights: 2, arrive: "2027-03-08", depart: "2027-03-10" }], []),
    });
    await loadReminderFacts(admin.client, { trip_id: trip, user_id: USER, email: "x@example.test", kind: "eve", start_date: "2027-03-08" }, "2027-03-07");
    noSession.reads.length = 0;
    // The visitor's client has no stations: an empty graph, read now and not cached.
    const graph = await loadGraph();
    expect(graph.stations.size).toBe(0);
    expect(noSession.reads).toContain("stations");
    noSession.reads.length = 0;
    await loadGraph();
    expect(noSession.reads).toContain("stations");
  });
});
