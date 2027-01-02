import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { buildGraph } from "@/lib/transit/graph";
import { stations, edges } from "@/lib/transit/seed";
import { allPlaces } from "@/lib/places/seed";
import { tokyo as tokyoSeed } from "@/lib/places/seed/tokyo";
import { placeSeeds } from "@/lib/places/seed";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { planDay } from "../schedule";
import { DEFAULT_WEIGHTS, scorePlace } from "../score";
import { copy } from "@/copy";
import { travelFromGraph } from "../travel";
import { CATEGORY_SHELTER, readShelter, SHELTER_LEVELS, shelterOf } from "../shelter";
import { MAX_OPEN_FILL, planDayUnderCover, UNDER_COVER_WEIGHT } from "../under-cover";
import type { DayInput } from "../types";

/** Shelter: whether a place is under cover, so a day the traveller says
 *  will be rainy can be planned indoors. Bento has no forecast: this is
 *  only ever what the traveller asked for. */
const travel = travelFromGraph(buildGraph(stations, edges));
const tokyo = tokyoSeed.map((s) => seedToPlaceInput(s));
const traveller = { pace: "relaxed" as const, interestTags: [], energy: 0.5, crowdTolerance: 0.6, discovery: 0.5, excludes: [], mobility: [], budgetBand: null };
// A Wednesday: neither place below closes on it.
const date = "2027-03-10";
const pick = (...ids: string[]) => tokyo.filter((p) => ids.includes(p.id));
const day = (over: Partial<DayInput>): DayInput => ({ date, cityId: "tokyo-city", places: [], traveller, travel, ...over });

describe("shelter data", () => {
  it("the default table covers every category the seed types list and every category a seed uses", () => {
    const doc = readFileSync(join(__dirname, "../../places/seed/types.ts"), "utf8");
    const listed = doc.slice(doc.indexOf("category: string") - 400, doc.indexOf("category: string")).match(/\b[a-z]+\b/g) ?? [];
    const named = listed.filter((w) => ["shrine", "temple", "castle", "garden", "museum", "market", "street", "district", "viewpoint", "park", "nature", "hike", "memorial", "food", "shopping", "onsen", "aquarium", "performance", "sport", "island"].includes(w));
    expect(new Set(named).size).toBe(20);
    for (const c of [...named, ...allPlaces.map((p) => p.category)]) {
      expect(SHELTER_LEVELS, c).toContain(CATEGORY_SHELTER[c]);
    }
  });

  it("every seeded place resolves to a level", () => {
    for (const s of allPlaces) expect(SHELTER_LEVELS, s.id).toContain(shelterOf(seedToPlaceInput(s)));
  });

  it("a seed's own value wins over its category's, and an override never repeats the default", () => {
    const overridden = allPlaces.filter((s) => s.shelter);
    expect(overridden.length).toBeGreaterThan(0);
    for (const s of overridden) {
      expect(s.shelter, s.id).not.toBe(CATEGORY_SHELTER[s.category]);
      expect(shelterOf(seedToPlaceInput(s)), s.id).toBe(s.shelter);
    }
  });

  it("observation decks are indoors and mountain viewpoints are not", () => {
    const of = (id: string) => shelterOf(seedToPlaceInput(allPlaces.find((s) => s.id === id)!));
    expect(of("tky-skytree")).toBe("indoor");
    expect(of("kyt-kyoto-tower")).toBe("indoor");
    expect(of("miy-misen")).toBe("outdoor");
    expect(of("kyt-sanjusangendo")).toBe("indoor");
    expect(of("kyt-kinkakuji")).toBe("outdoor");
    expect(of("kyt-nishiki-market")).toBe("indoor");
  });

  it("a train with an open carriage is partly in the open, as the ropeways and cruises are", () => {
    const sagano = allPlaces.find((s) => s.id === "kyt-sagano-train")!;
    expect(sagano.tip).toMatch(/open carriage/);
    expect(shelterOf(seedToPlaceInput(sagano))).toBe("partly");
  });

  it("an unknown category is never called under cover", () => {
    expect(shelterOf({ category: "something-new" })).toBe("outdoor");
  });

  it("reads only the three levels from the database", () => {
    expect(readShelter("indoor")).toBe("indoor");
    expect(readShelter("partly")).toBe("partly");
    expect(readShelter("outdoor")).toBe("outdoor");
    for (const v of [null, undefined, "", "Indoor", "covered", 1, {}]) expect(readShelter(v)).toBeUndefined();
  });
});

describe("planDayUnderCover", () => {
  it("swaps a garden for a museum when both are available", () => {
    const places = pick("tky-rikugien", "tky-national-museum");
    // Without rain the day holds both: the swap below is the rain's doing.
    const dry = planDay(day({ places }));
    expect(dry.items.map((i) => i.placeId).sort()).toEqual(["tky-national-museum", "tky-rikugien"]);
    const { plan, stillOutdoors } = planDayUnderCover(day({ places }));
    expect(plan.items.map((i) => i.placeId)).toEqual(["tky-national-museum"]);
    expect(stillOutdoors).toEqual([]);
    // Said why, as every place left out is.
    expect(plan.considered.find((r) => r.placeId === "tky-rikugien")?.term).toBe("outdoor");
  });

  it("prefers a place under cover to one partly in the open", () => {
    // Zojo-ji (a temple: partly) and the Edo-Tokyo Museum (indoor), of the
    // same standing, with room for one only. Both start at 10:00, so neither
    // waits for an opening.
    const places = pick("tky-zojoji", "tky-edo-tokyo-museum");
    const short = { ...traveller, pace: "packed" as const };
    const dry = planDay(day({ places, traveller: short, maxItems: 1, dayStartMin: 600 }));
    expect(dry.items.map((i) => i.placeId)).toEqual(["tky-zojoji"]);
    const { plan } = planDayUnderCover(day({ places, traveller: short, maxItems: 1, dayStartMin: 600 }));
    expect(plan.items.map((i) => i.placeId)).toEqual(["tky-edo-tokyo-museum"]);
  });

  it("keeps a pinned garden and names it as still outdoors", () => {
    const places = pick("tky-rikugien", "tky-national-museum");
    const { plan, stillOutdoors } = planDayUnderCover(day({ places, locked: [{ placeId: "tky-rikugien" }] }));
    expect(plan.items.map((i) => i.placeId)).toContain("tky-rikugien");
    expect(plan.items.find((i) => i.placeId === "tky-rikugien")!.locked).toBe(true);
    expect(stillOutdoors).toEqual([{ placeId: "tky-rikugien", name: "Rikugien", why: "pinned" }]);
  });

  it("keeps an open-air stop the traveller holds a ticket for, and says that is why", () => {
    const places = pick("tky-rikugien", "tky-national-museum");
    const { plan, stillOutdoors } = planDayUnderCover(day({ places, locked: [{ placeId: "tky-rikugien" }], bookedPlaceIds: ["tky-rikugien"] }));
    expect(plan.items.map((i) => i.placeId)).toContain("tky-rikugien");
    expect(stillOutdoors).toEqual([{ placeId: "tky-rikugien", name: "Rikugien", why: "booked" }]);
    // A ticket alone keeps the place in the running: never left out for the rain.
    const held = planDayUnderCover(day({ places, bookedPlaceIds: ["tky-rikugien"] }));
    expect(held.plan.considered.find((r) => r.placeId === "tky-rikugien")?.term).not.toBe("outdoor");
  });

  it("keeps outdoor places only when nothing under cover fits, and says so", () => {
    const places = pick("tky-rikugien", "tky-ueno-park");
    const { plan, stillOutdoors } = planDayUnderCover(day({ places }));
    expect(plan.items.length).toBeGreaterThan(0);
    expect(stillOutdoors.map((s) => s.placeId).sort()).toEqual(plan.items.map((i) => i.placeId).sort());
    expect(stillOutdoors.every((s) => s.why === "nothing-else")).toBe(true);
  });
});

/** Cities with little under cover: a day planned for rain is filled with
 *  what is under cover, then partly, then, when still well short, the best
 *  open-air places, named and flagged, never a stub of a day. */
describe("planDayUnderCover in cities with little under cover", () => {
  const standard = { ...traveller, pace: "standard" as const };
  const cityPlaces = (city: string) => placeSeeds.flatMap((f) => f.places).filter((s) => s.city === city).map((s) => seedToPlaceInput(s));
  const cases: [string, string][] = [
    ["miyakojima", "2027-03-10"], ["dazaifu", "2027-03-15"], ["kanazawa", "2027-03-10"], ["himeji", "2027-03-15"],
    ["okayama-city", "2027-03-10"], ["kurashiki", "2027-03-10"], ["onomichi", "2027-03-10"], ["sendai", "2027-03-10"],
  ];

  it.each([...cases, ["noboribetsu", "2027-03-10"] as [string, string]])("%s on %s keeps every covered pick, adds at most two in the open, and says when it did", (cityId, on) => {
    const input = { date: on, cityId, places: cityPlaces(cityId), traveller: standard, travel };
    const coveredOnly = planDay({ ...input, places: input.places.filter((p) => shelterOf(p) !== "outdoor"), weights: { shelter: UNDER_COVER_WEIGHT } });
    const { plan, stillOutdoors, littleUnderCover, coveredStops } = planDayUnderCover(input);
    const ids = plan.items.map((it) => it.placeId);
    // What fits under cover stays: the fill only adds around it.
    for (const it of coveredOnly.items) expect(ids, `${it.placeId} kept`).toContain(it.placeId);
    expect(plan.activeMin).toBeGreaterThanOrEqual(coveredOnly.activeMin);
    const open = plan.items.filter((it) => shelterOf(input.places.find((p) => p.id === it.placeId)!) === "outdoor");
    expect(open.length).toBeLessThanOrEqual(MAX_OPEN_FILL);
    expect(littleUnderCover).toBe(open.length > 0);
    expect(stillOutdoors.map((s) => s.placeId)).toEqual(open.map((it) => it.placeId));
    expect(coveredStops).toBe(plan.items.length - open.length);
    // Held for the fill only: nothing comes back pinned or warned of as pinned.
    expect(plan.items.every((it) => !it.locked)).toBe(true);
    expect(plan.warnings.filter((w) => /pinned/i.test(w))).toEqual([]);
  });

  // Days where filling without holding what is under cover traded a
  // covered pick away (found by running every seeded city).
  it.each([["iriomote", "2027-03-10", "standard"], ["kyoto-city", "2027-03-15", "packed"], ["miyajima", "2027-03-10", "packed"]] as const)("%s on %s (%s) never trades a covered pick for the fill", (cityId, on, pace) => {
    const input = { date: on, cityId, places: cityPlaces(cityId), traveller: { ...traveller, pace }, travel };
    const coveredOnly = planDay({ ...input, places: input.places.filter((p) => shelterOf(p) !== "outdoor"), weights: { shelter: UNDER_COVER_WEIGHT } });
    const ids = planDayUnderCover(input).plan.items.map((it) => it.placeId);
    for (const it of coveredOnly.items) expect(ids, `${it.placeId} kept`).toContain(it.placeId);
  });

  it("keeps Kanazawa's D.T. Suzuki Museum when it fills a short day", () => {
    const { plan } = planDayUnderCover({ date: "2027-03-10", cityId: "kanazawa", places: cityPlaces("kanazawa"), traveller: standard, travel });
    expect(plan.items.map((it) => it.placeId)).toContain("kzw-suzuki-museum");
  });

  it("fills a short day with places partly under cover before any in the open", () => {
    // Koyasan: Kongobuji, the Garan and the Reihokan alone leave the day
    // under half full; its other temples (partly) fill it, with no place
    // in the open and no warning.
    const input = { date: "2027-03-10", cityId: "koyasan", places: cityPlaces("koyasan"), traveller: standard, travel };
    const { plan, stillOutdoors, littleUnderCover } = planDayUnderCover(input);
    expect(plan.activeMin).toBeGreaterThanOrEqual(plan.budgetMin / 2);
    expect(plan.items.length).toBeGreaterThan(3);
    expect(stillOutdoors).toEqual([]);
    expect(littleUnderCover).toBe(false);
  });

  it("flags a city with little under cover, and not one with plenty", () => {
    const miyako = planDayUnderCover({ date: "2027-03-10", cityId: "miyakojima", places: cityPlaces("miyakojima"), traveller: standard, travel });
    expect(miyako.littleUnderCover).toBe(true);
    expect(miyako.stillOutdoors.length).toBeGreaterThan(0);
    const tokyoDay = planDayUnderCover({ date: "2027-03-10", cityId: "tokyo-city", places: tokyo, traveller: standard, travel });
    expect(tokyoDay.littleUnderCover).toBe(false);
    expect(tokyoDay.stillOutdoors).toEqual([]);
  });
});

describe("the shelter score term", () => {
  const temple = tokyo.find((p) => p.id === "tky-sensoji")!;
  const museum = tokyo.find((p) => p.id === "tky-national-museum")!;
  const ctx = { categoryCounts: new Map<string, number>(), remainingMin: 480, date };
  it("is absent on every other day, and costs a place partly in the open half, with its reason, on a day planned for rain", () => {
    expect(scorePlace(temple, traveller, ctx).terms.map((t) => t.term)).not.toContain("shelter");
    const wet = { ...DEFAULT_WEIGHTS, shelter: 2 };
    const term = scorePlace(temple, traveller, ctx, wet).terms.find((t) => t.term === "shelter")!;
    expect(term).toMatchObject({ value: 0.5, contribution: -1, clause: copy.plan.reasons.partlyOpen });
    expect(scorePlace(museum, traveller, ctx, wet).terms.find((t) => t.term === "shelter")).toMatchObject({ contribution: -0, clause: undefined });
    expect(scorePlace(tokyo.find((p) => p.id === "tky-rikugien")!, traveller, ctx, wet).terms.find((t) => t.term === "shelter")).toMatchObject({ contribution: -2, clause: copy.plan.reasons.inTheOpen });
  });
});
