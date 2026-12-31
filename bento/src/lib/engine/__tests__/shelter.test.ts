import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { buildGraph } from "@/lib/transit/graph";
import { stations, edges } from "@/lib/transit/seed";
import { allPlaces } from "@/lib/places/seed";
import { tokyo as tokyoSeed } from "@/lib/places/seed/tokyo";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { planDay } from "../schedule";
import { travelFromGraph } from "../travel";
import { CATEGORY_SHELTER, readShelter, SHELTER_LEVELS, shelterOf } from "../shelter";
import { planDayUnderCover } from "../under-cover";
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
    expect(stillOutdoors).toEqual([{ placeId: "tky-rikugien", name: "Rikugien", pinned: true }]);
  });

  it("keeps outdoor places only when nothing under cover fits, and says so", () => {
    const places = pick("tky-rikugien", "tky-ueno-park");
    const { plan, stillOutdoors } = planDayUnderCover(day({ places }));
    expect(plan.items.length).toBeGreaterThan(0);
    expect(stillOutdoors.map((s) => s.placeId).sort()).toEqual(plan.items.map((i) => i.placeId).sort());
    expect(stillOutdoors.every((s) => !s.pinned)).toBe(true);
  });
});
