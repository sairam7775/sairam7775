/** Bento Man's places carry their own shelter level (0059) when they have
 *  one, read beside PLACE_COLUMNS so no other reader changes; a database
 *  from before 0059 is read without it. No database: a fake answering like
 *  PostgREST. */
import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { buildGraph } from "@/lib/transit/graph";
import { SupabaseCatalogue } from "@/lib/places/catalogue";
import { PLACE_COLUMNS } from "@/lib/engine/load";

vi.mock("@/lib/transit/load", () => ({
  loadGraph: async () => buildGraph([{ id: "kyoto", name: "Kyoto", cityId: "kyoto-city", lines: [] }], []),
}));

type Row = Record<string, unknown>;
const coverage = [{ city_id: "kyoto-city", name: "Kyoto", coverage_tier: "deep", transit_note: null, verified_places: "2" }];
const rows: Row[] = [
  { id: "kyt-deck", city_id: "kyoto-city", name: "Deck", category: "viewpoint", shelter: "indoor" },
  { id: "kyt-park", city_id: "kyoto-city", name: "Park", category: "park", shelter: null },
];

/** `lacks`: the error a select naming that column gets. */
function fakeDb(lacks?: { code: string; message: string }) {
  const selects: string[] = [];
  const from = vi.fn((table: string) => {
    let columns = "";
    const query = {
      select: (c: string) => ((columns = c), selects.push(`${table}: ${c}`), query),
      eq: () => query,
      order: () => query,
      range: async () => {
        if (table === "places_public" && lacks && /\bshelter\b/.test(columns)) return { data: null, error: lacks, count: null };
        const all = table === "city_coverage" ? coverage : rows;
        const data = all.map((r) => (/\bshelter\b/.test(columns) ? { ...r } : Object.fromEntries(Object.entries(r).filter(([k]) => k !== "shelter"))));
        return { data, error: null, count: all.length };
      },
    };
    return query;
  });
  return { db: { from } as unknown as SupabaseClient, selects };
}

describe("shelter on Bento Man's places", () => {
  it("is read beside PLACE_COLUMNS, and set only on a place that has its own", async () => {
    const { db, selects } = fakeDb();
    const [deck, park] = await new SupabaseCatalogue(db).places("kyoto-city");
    expect(selects).toContain(`places_public: ${PLACE_COLUMNS}, shelter`);
    expect(PLACE_COLUMNS).not.toMatch(/shelter/);
    expect(deck.shelter).toBe("indoor");
    expect(park).not.toHaveProperty("shelter");
  });

  it("reads the places without it on a database from before 0059", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { db } = fakeDb({ code: "42703", message: "column places_public.shelter does not exist" });
    const places = await new SupabaseCatalogue(db).places("kyoto-city");
    expect(places.map((p) => p.id)).toEqual(["kyt-deck", "kyt-park"]);
    expect(places.every((p) => !("shelter" in p))).toBe(true);
    warn.mockRestore();
  });

  it("throws any other failure as it was", async () => {
    const { db } = fakeDb({ code: "42703", message: "column places_public.evening_only does not exist" });
    await expect(new SupabaseCatalogue(db).places("kyoto-city")).rejects.toMatchObject({ code: "42703" });
  });
});
