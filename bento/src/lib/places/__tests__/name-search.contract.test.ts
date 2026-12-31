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
import { readFileSync } from "node:fs";
import path from "node:path";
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
import { nameWords, simplifyName } from "@/lib/places/name-search";
import { postgrestFake } from "./postgrest-fake";

vi.mock("@/lib/transit/load", () => ({ loadGraph: async () => buildGraph([], []) }));

const TOWN = "test-town";
const base = kyoto[0];
const fixture = (id: string, name: string, nameJa: string, category: string, signature: number): PlaceSeed => ({ ...base, id, city: TOWN, name, nameJa, category, signature, conflicts: [], pairs: [] });

/** Names chosen for the differences between the two stores' old rules and
 *  for the traps of matching names loosely. */
const town: PlaceSeed[] = [
  fixture("tt-sensoji", "Sensō-ji", "浅草寺", "temple", 0.9),
  fixture("tt-golden", "Kinkaku-ji (Golden Pavilion)", "金閣寺", "temple", 0.95),
  fixture("tt-art", "National Museum of Art, Osaka", "国立国際美術館", "museum", 0.5),
  fixture("tt-hundred", "100% Matcha_Bar", "抹茶バー", "food", 0.2),
  fixture("tt-marys", "St. Mary's Cathedral", "東京カテドラル聖マリア大聖堂", "district", 0.3),
  fixture("tt-hanami-b", "Hanamikoji", "花見小路", "street", 0.5),
  fixture("tt-hanami-a", "Hanami-koji", "花見小路通", "street", 0.5),
  fixture("tt-gion", "Gion", "祇園", "district", 0.6),
  fixture("tt-gion-corner", "Gion Corner", "ギオンコーナー", "performance", 0.7),
  fixture("tt-gion-shirakawa", "Shirakawa in Gion", "祇園白川", "street", 0.8),
  fixture("tt-gion-stones", "Gion Shirakawa Stones", "祇園白川の石", "street", 0.1),
  fixture("tt-kamo", "Kamo River banks", "鴨川", "nature", 0.4),
  fixture("tt-earthquake", "Earthquake Memorial Museum", "震災記念館", "museum", 0.5),
  fixture("tt-tokyo-tower", "Tokyo Tower", "東京タワー", "viewpoint", 0.5),
  fixture("tt-philosophers", "Philosopher's Path", "哲学の道", "street", 0.6),
  fixture("tt-castle-museum", "Castle and Town Museum", "城と町の博物館", "museum", 0.3),
  fixture("tt-castle", "Hilltop Castle", "丘の城", "castle", 0.95),
  fixture("tt-tower", "Testville Tower", "テスト町タワー", "viewpoint", 0.5),
  fixture("tt-gov", "Metro Government Building", "東京都庁", "viewpoint", 0.6),
  fixture("hilltop-castle", "Old Keep Garden", "古城庭", "garden", 0.1),
  fixture("tt-lantern-gate", "Lantern Taisha Gate", "灯籠大社門", "shrine", 0.3),
  fixture("tt-lantern-shrine", "Lantern Shrine", "灯籠神社", "shrine", 0.9),
  fixture("tt-lantern-hall", "Testville Lantern Hall", "テスト町灯籠館", "museum", 0.1),
  fixture("tt-zuizaka", "Zuizaka Lane", "瑞坂", "street", 0.4),
  fixture("tt-daimonji", "Daimonji Hill", "大文字山", "nature", 0.1),
  fixture("tt-east-daimonji", "East Daimonji", "東大文字山", "nature", 0.95),
  ...Array.from({ length: 10 }, (_, i) => fixture(`tt-shrine-${i}`, `Town Shrine ${i}`, `町の神社${i}`, "shrine", i === 3 ? 0.9 : 0.4)),
];

/** The eval's corridor plus `extra`, the same rows in both stores. */
function corridor(extra: Record<string, PlaceSeed[]>): Record<string, PlaceSeed[]> {
  return { "kyoto-city": kyoto, "osaka-city": osaka, "nara-city": nara, "hiroshima-city": hiroshima, miyajima, himeji, ...extra };
}

const rowOf = (s: PlaceSeed) => ({ id: s.id, city_id: s.city, name: s.name, name_ja: s.nameJa, category: s.category, signature: s.signature });

/** Cities both stores know, with their Japanese names (a query may name
 *  one beside the place). The corridor's come with the memory store. */
const CITIES = [
  { id: "kyoto-city", name: "Kyoto", nameJa: "京都" }, { id: "osaka-city", name: "Osaka", nameJa: "大阪" },
  { id: "nara-city", name: "Nara", nameJa: "奈良" }, { id: "hiroshima-city", name: "Hiroshima", nameJa: "広島" },
  { id: "miyajima", name: "Miyajima", nameJa: "宮島" }, { id: "himeji", name: "Himeji", nameJa: "姫路" },
  { id: TOWN, name: "Testville", nameJa: "テスト町" }, { id: "tokyo-city", name: "Tokyo", nameJa: "東京" },
];

function stores(extra: Record<string, PlaceSeed[]>): [string, TripStore][] {
  const known = new Set(["kyoto-city", "osaka-city", "nara-city", "hiroshima-city", "miyajima", "himeji", "tokyo-city"]);
  const wider = CITIES.filter((c) => !known.has(c.id)).map((c) => ({ ...c, tier: "deep" as const }));
  const memory = new MemoryStore({ wider: { cities: wider, graph: buildGraph([], []), places: extra } });
  const rows = Object.values(corridor(extra)).flat().map(rowOf);
  const coverage = CITIES.map((c) => ({ city_id: c.id, name: c.name, name_ja: c.nameJa, coverage_tier: "deep", transit_note: null, verified_places: "1" }));
  const supabase = new SupabaseStore(postgrestFake({ places_public: rows, city_coverage: coverage }), "trip", "user");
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

  it("finds the Japanese name, the exact one first, a part of it anywhere", async () => {
    expect(await ids(store, "浅草寺")).toEqual(["tt-sensoji"]);
    expect(await ids(store, "花見小路")).toEqual(["tt-hanami-b", "tt-hanami-a"]);
    expect(await ids(store, "祇園")).toEqual(["tt-gion", "tt-gion-shirakawa", "tt-gion-stones"]);
    expect(await ids(store, "白川")).toEqual(["tt-gion-shirakawa", "tt-gion-stones"]);
  });

  it("finds partial words from a word's start, every word in any order", async () => {
    expect(await ids(store, "pavilion")).toEqual(["tt-golden"]);
    expect(await ids(store, "golden kinkaku")).toEqual(["tt-golden"]);
    expect(await ids(store, "philosopher")).toEqual(["tt-philosophers"]);
    expect(await ids(store, "golden osaka")).toEqual([]);
  });

  it("never matches from inside a word or across two words' join", async () => {
    expect(await ids(store, "kyoto")).toEqual([]);
    expect(await ids(store, "spa")).toEqual([]);
    expect(await ids(store, "quake")).toEqual([]);
    // A query word may run on from one whole word into the next.
    expect(await ids(store, "gionshirakawa")).toEqual(["tt-gion-stones"]);
  });

  it("matches an id only whole, never as text", async () => {
    expect(await ids(store, "tt-kamo")).toEqual(["tt-kamo"]);
    expect(await ids(store, " TT-GOLDEN ")).toEqual(["tt-golden"]);
    expect(await ids(store, "tt-gion")).toEqual(["tt-gion"]);
    expect(await ids(store, "tt")).toEqual([]);
    expect(await ids(store, "bear")).toEqual([]);
    expect(await ids(store, "kamo")).toEqual(["tt-kamo"]);
  });

  it("puts the exact name first, then whole words by signature, then starts of words", async () => {
    expect(await ids(store, "gion")).toEqual(["tt-gion", "tt-gion-shirakawa", "tt-gion-corner", "tt-gion-stones"]);
    expect(await ids(store, "gio")).toEqual(["tt-gion-corner", "tt-gion", "tt-gion-shirakawa", "tt-gion-stones"]);
  });

  it("finds a place by its kind, the well-known ones first", async () => {
    expect(await ids(store, "castle")).toEqual(["tt-castle", "tt-castle-museum"]);
    expect(await ids(store, "城")).toEqual(["tt-castle", "tt-castle-museum"]);
    expect(await ids(store, "temple")).toEqual(["tt-golden", "tt-sensoji"]);
    expect(await ids(store, "寺")).toEqual(["tt-golden", "tt-sensoji"]);
    expect(await ids(store, "Golden temple")).toEqual(["tt-golden"]);
    expect(await ids(store, "Senso temple")).toEqual(["tt-sensoji"]);
  });

  it("reads a city's name beside the place as a hint, never against the caller's city", async () => {
    for (const q of ["Todai-ji Nara", "Nara Todai-ji", "東大寺 奈良", "Tōdai-ji, Nara"]) expect((await ids(store, q, null))[0], q).toBe("nra-todaiji");
    expect((await ids(store, "Kiyomizu-dera Kyoto", null))[0]).toBe("kyt-kiyomizu");
    expect(await ids(store, "Todai-ji Nara", "kyoto-city")).toEqual([]);
    expect(await ids(store, "Castle Testville", null)).toEqual(["tt-castle", "tt-castle-museum"]);
    expect(await ids(store, "テスト町 城", null)).toEqual(["tt-castle", "tt-castle-museum"]);
    expect(await ids(store, "Todai-ji Nara", "nara-city")).toEqual(["nra-todaiji", "nra-todaiji-museum"]);
    // A name holding a city's name stays itself.
    expect((await ids(store, "Testville Tower"))[0]).toBe("tt-tower");
    expect((await ids(store, "Testville Tower", null))[0]).toBe("tt-tower");
  });

  it("puts a Japanese name starting with the query far above one with it inside, and drops a short inside match then", async () => {
    expect(await ids(store, "京都", null)).not.toContain("tt-gov");
    expect(await ids(store, "都庁")).toEqual(["tt-gov"]);
    // Longer than two characters, an inside match stays, below every start.
    expect(await ids(store, "大文字")).toEqual(["tt-daimonji", "tt-east-daimonji"]);
    expect(await ids(store, "東京")).toEqual(["tt-gov", "tt-tokyo-tower", "tt-marys"]);
  });

  it("reads hyphens, commas and Japanese marks between words as word breaks, and still finds a joined name", async () => {
    for (const q of ["Kiyomizu-Temple", "Kiyomizu Temple", "Kiyomizudera", "Kiyomizu-dera, Kyoto", "ＫＩＹＯＭＩＺＵ　ＤＥＲＡ"]) expect((await ids(store, q, null))[0], q).toBe("kyt-kiyomizu");
    for (const q of ["奈良 東大寺", "奈良、東大寺", "奈良・東大寺", "東大寺，奈良", "Todai-ji,Nara"]) expect((await ids(store, q, null))[0], q).toBe("nra-todaiji");
  });

  it("reads a hyphen as joining the name too, beside a city as well", async () => {
    for (const q of ["Zui-zaka", "Zui-zaka Lane", "Zui-zaka Testville", "Testville, Zui-zaka"]) expect((await ids(store, q, null))[0], q).toBe("tt-zuizaka");
  });

  it("puts a name holding every word typed before one that needs a kind for a word", async () => {
    expect(await ids(store, "Lantern Taisha")).toEqual(["tt-lantern-gate", "tt-lantern-shrine"]);
    expect(await ids(store, "Lantern Shrine")).toEqual(["tt-lantern-shrine", "tt-lantern-gate"]);
  });

  it("lists first the one place whose name starts with the words typed", async () => {
    // Lantern Shrine and Lantern Taisha Gate match by the city hint, with
    // more signature; only the hall's own name starts "Testville Lantern".
    expect((await ids(store, "Testville Lantern"))[0]).toBe("tt-lantern-hall");
    expect((await ids(store, "Testville Lantern", null))[0]).toBe("tt-lantern-hall");
  });

  it("answers an id with that place alone", async () => {
    expect(await ids(store, "kyt-kiyomizu", null)).toEqual(["kyt-kiyomizu"]);
    expect(await ids(store, "nra-todaiji", null)).toEqual(["nra-todaiji"]);
    // Its words name another place ("Hilltop Castle"): the id still wins alone.
    expect(await ids(store, "hilltop-castle")).toEqual(["hilltop-castle"]);
  });

  it("finds nothing for an empty query", async () => {
    expect(await ids(store, "")).toEqual([]);
    expect(await ids(store, "  - ")).toEqual([]);
  });

  it("answers a very short query in the same stable order", async () => {
    expect(await ids(store, "ji")).toEqual(["tt-golden", "tt-sensoji"]);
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
    }, 60_000);

    it("finds each place first by its Japanese name", async () => {
      const missed: string[] = [];
      for (const p of all) {
        const got = await ids(store, p.nameJa, null);
        if (sharedJa(p) ? !got.includes(p.id) : got[0] !== p.id) missed.push(`${p.id}: ${p.nameJa}`);
      }
      expect(missed).toEqual([]);
    }, 60_000);
  });
});

describe("every seed place by its name with or without hyphens", () => {
  const all = placeSeeds.flatMap((s) => s.places);
  const byCity: Record<string, PlaceSeed[]> = {};
  for (const p of all) (byCity[p.city] ??= []).push(p);
  const SUFFIXES = ["taisha", "jinja", "dera", "koen", "dori", "bashi", "yama", "en", "ji", "in", "jo", "gu", "ko"];
  // How many places have each word in their name: a word only one place
  // has is enough, alone, to name it ("Kenrokuen").
  const wordCount = new Map<string, number>();
  for (const p of all) for (const w of new Set(nameWords(p.name))) wordCount.set(w, (wordCount.get(w) ?? 0) + 1);
  /** The ways a visitor may write the name: a hyphen dropped or made a
   *  space, a joined ending split off with a hyphen or a space, in the
   *  whole name and in a word only this place has, said alone. */
  function ways(name: string): string[] {
    const out = new Set<string>();
    if (name.includes("-")) for (const sep of ["", " "]) out.add(name.replace(/-/g, sep));
    for (const word of name.split(/[\s()]+/)) {
      const alone = wordCount.get(simplifyName(word)) === 1 && name.split(/\s+/).length > 1;
      if (alone && word.includes("-")) for (const sep of ["", " "]) out.add(word.replace(/-/g, sep));
      const end = SUFFIXES.find((x) => word.toLowerCase().endsWith(x) && word.length > x.length + 2 && /^[A-Za-zōū]+$/.test(word));
      if (!end) continue;
      for (const sep of ["-", " "]) {
        const split = `${word.slice(0, -end.length)}${sep}${word.slice(-end.length)}`;
        out.add(name.replace(word, split));
        if (alone) out.add(split);
      }
    }
    out.delete(name);
    return [...out];
  }
  const cases = all.flatMap((p) => ways(p.name).map((q) => [p.id, q] as const));

  describe.each(stores(byCity))("in %s", (_name, store) => {
    it(`finds each place first, ${cases.length} ways of writing it`, async () => {
      expect(cases.length).toBeGreaterThan(300);
      const missed: string[] = [];
      for (const [id, q] of cases) if ((await ids(store, q, null))[0] !== id) missed.push(`${id}: ${q}`);
      expect(missed).toEqual([]);
    }, 60_000);
  });
});

describe("what a visitor types, against every seed place", () => {
  const byCity: Record<string, PlaceSeed[]> = {};
  for (const p of placeSeeds.flatMap((s) => s.places)) (byCity[p.city] ??= []).push(p);
  const firsts: [string, string][] = [
    ["Todaiji", "nra-todaiji"], ["Tōdai-ji", "nra-todaiji"], ["東大寺", "nra-todaiji"],
    ["Kiyomizudera", "kyt-kiyomizu"], ["Kiyomizu Temple", "kyt-kiyomizu"], ["kinkakuji", "kyt-kinkakuji"],
    ["fushimi inari", "kyt-fushimi-inari"], ["伏見稲荷", "kyt-fushimi-inari"],
    ["Senso-ji", "tky-sensoji"], ["sensoji temple", "tky-sensoji"], ["senso", "tky-sensoji"],
    ["Meiji Shrine", "tky-meiji-jingu"], ["meiji jingu", "tky-meiji-jingu"],
    ["Himeji", "hmj-castle"], ["osaka castle", "osk-osaka-castle"], ["nijo castle", "kyt-nijo-castle"],
    ["Arashiyama", "kyt-arashiyama-bamboo"], ["bamboo", "kyt-arashiyama-bamboo"], ["deer park", "nra-nara-park"],
    ["Dotonbori", "osk-dotonbori"], ["nishiki", "kyt-nishiki-market"], ["Tokyo Tower", "tky-tokyo-tower"],
    ["skytree", "tky-skytree"], ["itsukushima", "miy-itsukushima"], ["Kamo River", "kyt-kamogawa"], ["Gion", "kyt-gion"],
    ["Todai-ji Nara", "nra-todaiji"], ["Nara Todai-ji", "nra-todaiji"], ["東大寺 奈良", "nra-todaiji"], ["Kiyomizu-dera Kyoto", "kyt-kiyomizu"],
    ["Kyoto Tower", "kyt-kyoto-tower"], ["Tokyo Skytree", "tky-skytree"], ["Nara Park", "nra-nara-park"], ["Osaka Castle", "osk-osaka-castle"],
    ["京都タワー", "kyt-kyoto-tower"],
    ["Kenroku-en", "kzw-kenrokuen"], ["Koraku-en", "oky-korakuen"], ["Shukkei-en", "hir-shukkeien"],
    ["Kiyomizu-Temple", "kyt-kiyomizu"], ["奈良、東大寺", "nra-todaiji"], ["Fushimi Inari Shrine", "kyt-fushimi-inari"],
    ["Fushimi Inari-taisha", "kyt-fushimi-inari"], ["Kasuga Shrine", "nra-kasuga-taisha"], ["Sumiyoshi-taisha", "osk-sumiyoshi-taisha"],
  ];
  const kinds: [string, string][] = [["castle", "castle"], ["城", "castle"], ["temple", "temple"], ["寺", "temple"], ["ji", "temple"], ["shrine", "shrine"], ["神社", "shrine"], ["神", "shrine"]];

  describe.each(stores(byCity))("in %s", (_name, store) => {
    it.each(firsts)("%s finds %s first", async (query, id) => {
      expect((await ids(store, query, null))[0]).toBe(id);
    });

    it.each(kinds)("%s finds a well-known %s first", async (query, category) => {
      const [first] = await store.searchPlaces(query, null);
      expect(first.category).toBe(category);
      expect(first.signature).toBeGreaterThanOrEqual(0.9);
    });

    it("lists nothing joined from two words or found in an id", async () => {
      expect((await ids(store, "kyoto", null)).filter((id) => id.startsWith("tky-"))).toEqual([]);
      expect(await ids(store, "spa", null)).not.toContain("kyt-philosophers-path");
      expect(await ids(store, "bear", null)).not.toContain("kob-earthquake-museum");
      expect(await ids(store, "bar", null)).not.toContain("kob-arima");
      for (const prefix of ["kyt", "tky", "nra"]) expect(await ids(store, prefix, null), prefix).toEqual([]);
      expect(await ids(store, "京都", null)).not.toContain("tky-tocho");
    });
  });
});

describe("the Supabase store past the API's row limit", () => {
  it("reads every page of names, so a place past the first 1,000 rows is found", async () => {
    const many = Array.from({ length: 1100 }, (_, i) => ({ id: `zz-${String(i).padStart(4, "0")}`, city_id: TOWN, name: `Lantern ${i}`, name_ja: `灯籠${i}`, category: "street", signature: 0.1 }));
    const last = { id: "zz-9999", city_id: TOWN, name: "Faraway Teahouse", name_ja: "遠い茶屋", category: "food", signature: 0.5 };
    const store = new SupabaseStore(postgrestFake({ places_public: [...many, last], city_coverage: [] }), "trip", "user");
    expect((await store.searchPlaces("Faraway Teahouse", null)).map((p) => p.id)).toEqual(["zz-9999"]);
    expect((await store.searchPlaces("遠い茶屋", TOWN)).map((p) => p.id)).toEqual(["zz-9999"]);
  });
});

describe("the Supabase store's list of names", () => {
  const rows = town.map(rowOf);
  function counted() {
    const inner = postgrestFake({ places_public: rows, city_coverage: [] });
    const state = { fail: false, reads: 0 };
    const db = {
      from: (table: string) => {
        const q = inner.from(table) as unknown as { select: (c?: string, o?: object) => unknown; range: (a: number, b: number) => Promise<unknown> };
        if (table !== "places_public") return q;
        const select = q.select.bind(q);
        q.select = (c?: string, o?: object) => {
          if (c?.startsWith("id, city_id, name, name_ja, category, signature")) {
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

  it("isn't read for a query with no words, or for an id", async () => {
    const { store, state } = counted();
    expect(await store.searchPlaces(" - , ", null)).toEqual([]);
    expect((await store.searchPlaces("tt-gion", null)).map((p) => p.id)).toEqual(["tt-gion"]);
    expect(state.reads).toBe(0);
    // An id-like name that is no id is searched as a name.
    expect((await store.searchPlaces("gion-corner", null)).map((p) => p.id)).toEqual(["tt-gion-corner"]);
    expect(state.reads).toBe(1);
  });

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

describe("the memory store's city names", () => {
  it("are the Japanese names seed_destinations.sql gives each city", async () => {
    const sql = readFileSync(path.resolve(__dirname, "../../../../supabase/seed_destinations.sql"), "utf8");
    const fromSql = new Map([...sql.matchAll(/\(\s*'([a-z0-9-]+)',\s*'[a-z0-9-]+',\s*'[^']+',\s*'([^']+)'/g)].map((m) => [m[1], m[2]]));
    const names = await new MemoryStore().cityNames();
    expect(names.length).toBeGreaterThan(10);
    for (const c of names) expect(c.nameJa, c.id).toBe(fromSql.get(c.id));
  });
});

