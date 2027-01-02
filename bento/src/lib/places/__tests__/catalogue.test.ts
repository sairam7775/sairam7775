/** Cities and places are read for Bento Man's trip store and for starting a
 *  ready-made trip before there is a trip. Both go through one reader, so
 *  the same tests run against each way in. No database: a fake answering
 *  like PostgREST (a row cap per response, a count when asked). */
import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { buildGraph } from "@/lib/transit/graph";
import { SupabaseStore } from "@/lib/bento-man/store.supabase";
import { SupabaseCatalogue } from "@/lib/places/catalogue";
import type { CityFacts } from "@/lib/engine/route";
import type { PlaceInput } from "@/lib/engine/types";

vi.mock("@/lib/transit/load", () => ({
  loadGraph: async () => buildGraph([
    { id: "kyoto", name: "Kyoto", cityId: "kyoto-city", lines: [] },
    { id: "b-station", name: "B", cityId: "unmapped-town", lines: [] },
    { id: "a-station", name: "A", cityId: "unmapped-town", lines: [] },
  ], []),
}));

type Row = Record<string, unknown>;

function fakeDb(tables: Record<string, Row[]>, cap = 1000) {
  const errors: Record<string, Error | null> = {};
  const from = vi.fn((table: string) => {
    const filters: [string, unknown][] = [];
    let count: string | undefined;
    const query = {
      select: (_columns?: string, o?: { count?: string }) => ((count = o?.count), query),
      eq: (column: string, value: unknown) => (filters.push([column, value]), query),
      order: () => query,
      range: async (a: number, b: number) => {
        if (errors[table]) return { data: null, error: errors[table], count: null };
        const rows = (tables[table] ?? []).filter((r) => filters.every(([c, v]) => r[c] === v));
        return { data: structuredClone(rows.slice(a, Math.min(b + 1, a + cap))), error: null, count: count === "exact" ? rows.length : null };
      },
    };
    return query;
  });
  const reads = (table: string) => from.mock.calls.filter(([t]) => t === table).length;
  return { db: { from } as unknown as SupabaseClient, errors, reads };
}

type Reader = { cities(): Promise<CityFacts[]>; places(cityId: string): Promise<PlaceInput[]> };
const ways: [string, (db: SupabaseClient) => Reader][] = [
  ["Bento Man's trip store", (db) => new SupabaseStore(db, "trip", "user")],
  ["the ready-made start", (db) => new SupabaseCatalogue(db)],
];

const coverage = [
  { city_id: "kyoto-city", name: "Kyoto", coverage_tier: "deep", transit_note: "Buses are slow", verified_places: "25" },
  { city_id: "unmapped-town", name: "Town", coverage_tier: "outline", transit_note: null, verified_places: null },
];
const places = [
  { id: "kyt-a", city_id: "kyoto-city", name: "A", signature: "0.9", dated_hours: [{ date: "2027-01-01", opens: "09:00", closes: "16:00" }] },
  { id: "kyt-b", city_id: "kyoto-city", name: "B" },
  { id: "town-a", city_id: "unmapped-town", name: "Town A" },
  { id: "nowhere-a", city_id: "nowhere", name: "Nowhere A" },
];

describe.each(ways)("cities and places, read for %s", (_name, make) => {
  it("reads each city's coverage, verified count, transit note and hub", async () => {
    const { db } = fakeDb({ city_coverage: coverage });
    expect(await make(db).cities()).toEqual([
      { id: "kyoto-city", name: "Kyoto", tier: "deep", verifiedPlaces: 25, transitNote: "Buses are slow", hubStation: "kyoto" },
      { id: "unmapped-town", name: "Town", tier: "outline", verifiedPlaces: 0, transitNote: null, hubStation: "a-station" },
    ]);
  });

  it("reads the cities once for concurrent and later calls, and again after a failed read", async () => {
    const { db, errors, reads } = fakeDb({ city_coverage: coverage, places_public: places });
    const reader = make(db);
    errors.city_coverage = new Error("coverage failed");
    await expect(reader.cities()).rejects.toThrow("coverage failed");
    errors.city_coverage = null;
    const [a, b] = await Promise.all([reader.cities(), reader.cities()]);
    expect(a).toBe(b);
    expect(await reader.cities()).toBe(a);
    await Promise.all([reader.places("kyoto-city"), reader.places("unmapped-town")]);
    expect(reads("city_coverage")).toBe(2);
    await make(db).cities();
    expect(reads("city_coverage")).toBe(3);
  });

  it("shares one coverage read between concurrent place reads that need tiers", async () => {
    const { db, reads } = fakeDb({ city_coverage: coverage, places_public: places });
    const reader = make(db);
    await Promise.all([reader.places("kyoto-city"), reader.places("unmapped-town"), reader.cities()]);
    expect(reads("city_coverage")).toBe(1);
  });

  it("reads a city's places through places_public with that city's tier, and 'stub' for a city it doesn't list", async () => {
    const { db } = fakeDb({ city_coverage: coverage, places_public: places });
    const reader = make(db);
    const kyoto = await reader.places("kyoto-city");
    expect(kyoto.map((p) => [p.id, p.coverageTier])).toEqual([["kyt-a", "deep"], ["kyt-b", "deep"]]);
    expect(kyoto[0]).toMatchObject({ signature: 0.9, datedHours: [{ date: "2027-01-01", opens: "09:00", closes: "16:00" }] });
    expect(kyoto[1]).toMatchObject({ signature: 0.5, datedHours: [] });
    expect((await reader.places("unmapped-town")).map((p) => p.coverageTier)).toEqual(["outline"]);
    expect((await reader.places("nowhere")).map((p) => p.coverageTier)).toEqual(["stub"]);
  });

  it("fails rather than return part of a city when a read fails", async () => {
    const { db, errors } = fakeDb({ city_coverage: coverage, places_public: places });
    errors.places_public = new Error("places failed");
    await expect(make(db).places("kyoto-city")).rejects.toThrow("places failed");
  });

  it("reads every city and every place past the API's row limit", async () => {
    const { db } = fakeDb({
      city_coverage: Array.from({ length: 1200 }, (_, i) => ({ city_id: `city-${String(i).padStart(4, "0")}`, name: `City ${i}`, coverage_tier: "deep", verified_places: 0 })),
      places_public: Array.from({ length: 1005 }, (_, i) => ({ id: `p-${String(i).padStart(4, "0")}`, city_id: "city-0001", name: `Place ${i}` })),
    }, 300);
    const reader = make(db);
    expect((await reader.cities()).length).toBe(1200);
    expect((await reader.places("city-0001")).length).toBe(1005);
  });
});
