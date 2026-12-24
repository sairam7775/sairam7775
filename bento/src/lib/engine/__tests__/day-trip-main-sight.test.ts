import { describe, expect, it } from "vitest";
import { buildGraph } from "@/lib/transit/graph";
import { edges, stations } from "@/lib/transit/seed";
import { allPlaces } from "@/lib/places/seed";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import type { TravelPace } from "@/lib/types";
import { planDay } from "../schedule";
import { travelFromGraph } from "../travel";
import { cityTrainMinutes, travelDayMoves } from "../travel-day";
import type { DayInput, TravellerInput } from "../types";

const graph = buildGraph(stations, edges);
const travel = travelFromGraph(graph);
const minutes = cityTrainMinutes(graph);
const date = "2027-05-12"; // a Wednesday
const inputs = (city: string) => allPlaces.filter((p) => p.city === city).map((p) => seedToPlaceInput(p, { tier: "deep", status: "verified" }));
const who = (pace: TravelPace, extra: Partial<TravellerInput> = {}): TravellerInput => ({ pace, interestTags: [], energy: 0.5, crowdTolerance: 0.5, discovery: 0.5, excludes: [], mobility: [], budgetBand: null, ...extra });
const moveTo = (city: string, bed: string) => travelDayMoves("2027-05-10", "2027-05-14", [{ cityId: bed, nights: 4 }, { cityId: city, nights: 0 }], minutes)(date, city)!;
const trip = (city: string, bed: string, traveller: TravellerInput, extra: Partial<DayInput> = {}) =>
  planDay({ date, cityId: city, places: inputs(city), travel, move: moveTo(city, bed), traveller, ...extra });
const PACES = ["relaxed", "standard", "packed"] as const;

// The planner marked busy places down, so a quieter sight opened the day and
// used up the time: 72 of 252 day trips left out the city's top sight.
describe("a day trip has the city's main sight", () => {
  it("at every pace, whether or not the traveller minds crowds", () => {
    const cases = [["himeji", "kobe", "hmj-castle"], ["nara-city", "kyoto-city", "nra-todaiji"], ["nikko", "tokyo-city", "nko-toshogu"], ["motobu", "naha", "mtb-churaumi-aquarium"]] as const;
    for (const [city, bed, id] of cases) for (const pace of PACES) for (const crowdTolerance of [0.15, 0.5, 0.8]) {
      const day = trip(city, bed, who(pace, { crowdTolerance }));
      expect(day.items[0]?.placeId, `${city} ${pace} ${crowdTolerance}`).toBe(id);
    }
  });

  it("with a shorter visit when the full one is too long for the day", () => {
    // A relaxed visit to the aquarium is 180 minutes; the bus leaves 93.
    const day = trip("motobu", "naha", who("relaxed"));
    const visit = day.items.find((i) => i.placeId === "mtb-churaumi-aquarium")!;
    expect(visit.endMin - visit.startMin).toBe(60);
    // Where the usual visit fits, it is kept.
    const castle = trip("himeji", "kobe", who("standard")).items[0];
    expect(castle.endMin - castle.startMin).toBe(120);
  });

  it("never one that needs a ticket they don't have, is closed, or was seen already", () => {
    for (const pace of PACES) {
      expect(trip("naoshima", "takamatsu", who(pace)).items.map((i) => i.placeId)).not.toContain("nao-chichu");
      expect(trip("himeji", "kobe", who(pace), { usedPlaceIds: ["hmj-castle"] }).items.map((i) => i.placeId)).not.toContain("hmj-castle");
      const shut = inputs("himeji").map((p) => (p.id === "hmj-castle" ? { ...p, closedWeekdays: [3] } : p));
      const day = trip("himeji", "kobe", who(pace), { places: shut });
      expect(day.items.map((i) => i.placeId)).not.toContain("hmj-castle");
      expect(day.items.length).toBeGreaterThan(0);
    }
  });

  it("not when the start is too late to see it before closing", () => {
    const day = trip("himeji", "kobe", who("standard"), { dayStartMin: 16 * 60 + 30, startNamed: true });
    expect(day.items.map((i) => i.placeId)).not.toContain("hmj-castle");
  });

  it("leaves a day that isn't a day trip, and one with pins, to the planner as before", () => {
    const stay = planDay({ date, cityId: "himeji", places: inputs("himeji"), travel, traveller: who("relaxed") });
    expect(stay.items[0].placeId).not.toBe("hmj-castle");
    const pinned = trip("himeji", "kobe", who("standard"), { locked: [{ placeId: "hmj-kokoen", startMin: 11 * 60 }] });
    expect(pinned.items.find((i) => i.placeId === "hmj-kokoen")?.startMin).toBe(11 * 60);
  });
});
