/** Finding a place by name gives the same answer from both trip stores:
 *  the in-memory one (tests and the eval) and the Supabase one (the
 *  product). Both go through the one set of rules in `places/name-search.ts`;
 *  this runs the same cases against each, with the Supabase store reading
 *  through a stand-in that answers like PostgREST (`postgrest-fake.ts`).
 *  The database decides no match any more (it is asked for rows by id
 *  only), so the stand-in only has to page and filter like the API.
 *
 *  The last block is generated from the seed data: every place is found
 *  first by its exact English name and by its Japanese name, in both. */
import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { buildGraph } from "@/lib/transit/graph";
import { MemoryStore } from "@/lib/bento-man/store.memory";
import { SupabaseStore } from "@/lib/bento-man/store.supabase";
import type { TripStore } from "@/lib/bento-man/store";
import { kyoto } from "@/lib/places/seed/kyoto";
import { osaka } from "@/lib/places/seed/osaka";
import { nara } from "@/lib/places/seed/nara";
import { hiroshima } from "@/lib/places/seed/hiroshima";
import { miyajima } from "@/lib/places/seed/miyajima";
import { himeji } from "@/lib/places/seed/himeji";
import { placeSeeds } from "@/lib/places/seed";
import type { PlaceSeed } from "@/lib/places/seed/types";
import { simplifyName } from "@/lib/places/name-search";
import { postgrestFake } from "./postgrest-fake";

vi.mock("@/lib/transit/load", () => ({ loadGraph: async () => buildGraph([], []) }));

const TOWN = "test-town";
const base = kyoto[0];
const fixture = (id: string, name: string, nameJa: string, signature: number): PlaceSeed => ({ ...base, id, city: TOWN, name, nameJa, signature, conflicts: [], pairs: [] });

/** Names chosen for the differences between the two stores' old rules. */
const town: PlaceSeed[] = [
  fixture("tt-sensoji", "Sensō-ji", "浅草寺", 0.9),
  fixture("tt-golden", "Kinkaku-ji (Golden Pavilion)", "金閣寺", 0.95),
  fixture("tt-art", "National Museum of Art, Osaka", "国立国際美術館", 0.5),
  fixture("tt-hundred", "100% Matcha_Bar", "抹茶バー", 0.2),
  fixture("tt-marys", "St. Mary's Cathedral", "東京カテドラル聖マリア大聖堂", 0.3),
  fixture("tt-hanami-b", "Hanamikoji", "花見小路", 0.5),
  fixture("tt-hanami-a", "Hanami-koji", "花見小路通", 0.5),
  fixture("tt-gion", "Gion", "祇園", 0.6),
  fixture("tt-gion-corner", "Gion Corner", "ギオンコーナー", 0.7),
  fixture("tt-gion-shirakawa", "Shirakawa in Gion", "祇園白川", 0.8),
  fixture("tt-gion-stones", "Gion Shirakawa Stones", "祇園白川の石", 0.1),
  fixture("tt-kamo", "Kamo River banks", "鴨川", 0.4),
  fixture("tt-oldshrine", "Oldshrine Lane", "古社小路", 0.99),
  ...Array.from({ length: 10 }, (_, i) => fixture(`tt-shrine-${i}`, `Town Shrine ${i}`, `町の神社${i}`, i === 3 ? 0.9 : 0.4)),
];

/** The eval's corridor plus `extra`, the same rows in both stores. */
function corridor(extra: Record<string, PlaceSeed[]>): Record<string, PlaceSeed[]> {
  return { "kyoto-city": kyoto, "osaka-city": osaka, "nara-city": nara, "hiroshima-city": hiroshima, miyajima, himeji, ...extra };
}

function stores(extra: Record<string, PlaceSeed[]>): [string, TripStore][] {
  const memory = new MemoryStore({ wider: { cities: [], graph: buildGraph([], []), places: extra } });
  const rows = Object.values(corridor(extra)).flat().map((s) => ({ id: s.id, city_id: s.city, name: s.name, name_ja: s.nameJa, signature: s.signature }));
  const supabase = new SupabaseStore(postgrestFake({ places_public: rows, city_coverage: [] }), "trip", "user");
  return [["the in-memory store", memory], ["the Supabase store", supabase]];
}

const ids = async (store: TripStore, query: string, city: string | null = TOWN) => (await store.searchPlaces(query, city)).map((p) => p.id);

describe.each(stores({ [TOWN]: town }))("finding a place by name in %s", (_name, store) => {
  it("ignores accents, macrons, case, hyphens and spaces", async () => {
    for (const q of ["Sensō-ji", "Senso-ji", "senso ji", "SENSOJI", "Sensoji"]) expect(await ids(store, q), q).toEqual(["tt-sensoji"]);
  });

  it("finds a name with brackets, a comma or a wildcard character as written", async () => {
    expect(await ids(store, "Kinkaku-ji (Golden Pavilion)")).toEqual(["tt-golden"]);
    expect(await ids(store, "National Museum of Art, Osaka")).toEqual(["tt-art"]);
    expect(await ids(store, "100% Matcha_Bar")).toEqual(["tt-hundred"]);
  });

  it("finds names that differ only by punctuation, ties by signature then id", async () => {
    expect(await ids(store, "St Marys Cathedral")).toEqual(["tt-marys"]);
    expect(await ids(store, "hanami koji")).toEqual(["tt-hanami-a", "tt-hanami-b"]);
    expect(await ids(store, "Hanamikoji")).toEqual(["tt-hanami-a", "tt-hanami-b"]);
  });

  it("finds the Japanese name, the exact one first", async () => {
    expect(await ids(store, "浅草寺")).toEqual(["tt-sensoji"]);
    expect(await ids(store, "花見小路")).toEqual(["tt-hanami-b", "tt-hanami-a"]);
    expect(await ids(store, "祇園")).toEqual(["tt-gion", "tt-gion-shirakawa", "tt-gion-stones"]);
  });

  it("finds partial words, every word in any order", async () => {
    expect(await ids(store, "pavilion")).toEqual(["tt-golden"]);
    expect(await ids(store, "golden kinkaku")).toEqual(["tt-golden"]);
    expect(await ids(store, "golden osaka")).toEqual([]);
  });

  it("finds a place by the words of its id", async () => {
    expect(await ids(store, "kamo")).toEqual(["tt-kamo"]);
    expect(await ids(store, "tt-kamo")).toEqual(["tt-kamo"]);
    expect(await ids(store, " TT-GOLDEN ")).toEqual(["tt-golden"]);
  });

  it("ranks the id, the exact name, a name starting with the query, a word that does, the query anywhere, then its words apart", async () => {
    expect(await ids(store, "tt-gion")).toEqual(["tt-gion", "tt-gion-shirakawa", "tt-gion-corner", "tt-gion-stones"]);
    expect(await ids(store, "gion")).toEqual(["tt-gion", "tt-gion-corner", "tt-gion-stones", "tt-gion-shirakawa"]);
    expect(await ids(store, "shrine")).toEqual(["tt-shrine-3", "tt-shrine-0", "tt-shrine-1", "tt-shrine-2", "tt-shrine-4", "tt-shrine-5", "tt-shrine-6", "tt-shrine-7"]);
    expect(await ids(store, "oldshrine")).toEqual(["tt-oldshrine"]);
    expect(await ids(store, "gion shirakawa")).toEqual(["tt-gion-stones", "tt-gion-shirakawa"]);
  });

  it("finds nothing for an empty query", async () => {
    expect(await ids(store, "")).toEqual([]);
    expect(await ids(store, "  - ")).toEqual([]);
  });

  it("answers a very short query in the same stable order", async () => {
    const short = await ids(store, "ji");
    expect(short).toEqual(["tt-golden", "tt-sensoji", "tt-hanami-a", "tt-hanami-b"]);
  });

  it("returns at most eight, best first, by signature then id", async () => {
    expect(await ids(store, "town shrine")).toEqual(["tt-shrine-3", "tt-shrine-0", "tt-shrine-1", "tt-shrine-2", "tt-shrine-4", "tt-shrine-5", "tt-shrine-6", "tt-shrine-7"]);
  });

  it("keeps to the city asked for, and searches every city without one", async () => {
    expect(await ids(store, "Kiyomizu-dera")).toEqual([]);
    expect(await ids(store, "Kiyomizu-dera", null)).toEqual(["kyt-kiyomizu"]);
    expect(await ids(store, "東大寺", null)).toEqual(["nra-todaiji", "nra-todaiji-museum"]);
    expect(await ids(store, "Tōdai-ji", null)).toEqual(["nra-todaiji", "nra-todaiji-museum"]);
    expect(await ids(store, "Kiyomizudera", null)).toEqual(["kyt-kiyomizu"]);
  });
});

describe("every seed place by its own names", () => {
  const all = placeSeeds.flatMap((s) => s.places);
  const byCity: Record<string, PlaceSeed[]> = {};
  for (const p of all) (byCity[p.city] ??= []).push(p);
  // A name shared, once simplified, by two places can't put one of them first.
  const shared = (key: (p: PlaceSeed) => string) => {
    const seen = new Map<string, number>();
    for (const p of all) seen.set(key(p), (seen.get(key(p)) ?? 0) + 1);
    return (p: PlaceSeed) => (seen.get(key(p)) ?? 0) > 1;
  };
  const sharedName = shared((p) => simplifyName(p.name));
  const sharedJa = shared((p) => simplifyName(p.nameJa));

  describe.each(stores(byCity))("in %s", (_name, store) => {
    it("finds each place first by its exact English name", async () => {
      const missed: string[] = [];
      for (const p of all) {
        const got = await ids(store, p.name, null);
        if (sharedName(p) ? !got.includes(p.id) : got[0] !== p.id) missed.push(`${p.id}: ${p.name}`);
      }
      expect(missed).toEqual([]);
    });

    it("finds each place first by its Japanese name", async () => {
      const missed: string[] = [];
      for (const p of all) {
        const got = await ids(store, p.nameJa, null);
        if (sharedJa(p) ? !got.includes(p.id) : got[0] !== p.id) missed.push(`${p.id}: ${p.nameJa}`);
      }
      expect(missed).toEqual([]);
    });
  });
});

describe("the Supabase store's list of names", () => {
  const rows = town.map((s) => ({ id: s.id, city_id: s.city, name: s.name, name_ja: s.nameJa, signature: s.signature }));
  function counted() {
    const inner = postgrestFake({ places_public: rows, city_coverage: [] });
    const state = { fail: false, reads: 0 };
    const db = {
      from: (table: string) => {
        const q = inner.from(table) as unknown as { select: (c?: string, o?: object) => unknown; range: (a: number, b: number) => Promise<unknown> };
        if (table !== "places_public") return q;
        const select = q.select.bind(q);
        q.select = (c?: string, o?: object) => {
          if (c?.startsWith("id, city_id, name, name_ja, signature")) {
            state.reads++;
            if (state.fail) q.range = async () => ({ data: null, error: new Error("names failed"), count: null });
          }
          return select(c, o);
        };
        return q;
      },
    } as unknown as SupabaseClient;
    return { store: new SupabaseStore(db, "trip", "user"), state };
  }

  it("is read once for every search in a request, and again after a failed read", async () => {
    const { store, state } = counted();
    state.fail = true;
    await expect(store.searchPlaces("gion", TOWN)).rejects.toThrow("names failed");
    state.fail = false;
    expect((await store.searchPlaces("gion", TOWN)).map((p) => p.id)[0]).toBe("tt-gion");
    await store.searchPlaces("kamo", null);
    expect(state.reads).toBe(2);
  });
});

