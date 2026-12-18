import { describe, expect, it } from "vitest";
import { bothWays, buildGraph, route } from "@/lib/transit/graph";
import type { Edge, Station } from "@/lib/transit/types";
import { assessRoute, routeBetweenCities, type CityFacts } from "../route";
import { travelMoveLine } from "@/lib/bento-man/trip-view";
import { copy } from "@/copy";

// Two made-up cities: a direct train of 195 minutes, and a flight that is
// 180 door to door with two changes. The ordinary search keeps the train
// (fewer changes within 20 minutes); between cities the faster of the
// flying and the ground candidates is the default.
const st = (id: string, cityId: string): Station => ({ id, name: id.toUpperCase(), cityId, lines: [] });
const stations: Station[] = [st("a-hub", "a"), st("a-air", "a"), st("b-air", "b"), st("b-hub", "b")];
const edges: Edge[] = [
  ...bothWays({ from: "a-hub", to: "a-air", line: "A Airport Rail", mode: "rail", operator: "x", minutes: 20, fareJpy: 500 }),
  { from: "a-air", to: "b-air", line: "Flight · A–B", mode: "flight", operator: "air", minutes: 50, fareJpy: 15000 },
  { from: "b-air", to: "a-air", line: "Flight · B–A", mode: "flight", operator: "air", minutes: 50, fareJpy: 15000 },
  ...bothWays({ from: "b-air", to: "b-hub", line: "B Airport Bus", mode: "bus", operator: "y", minutes: 30, fareJpy: 700 }),
  ...bothWays({ from: "a-hub", to: "b-hub", line: "Through Train", mode: "rail", operator: "x", minutes: 195, fareJpy: 20000 }),
];
const g = buildGraph(stations, edges);
const facts = new Map<string, CityFacts>([
  ["a", { name: "A", tier: "deep", verifiedPlaces: 10, hubStation: "a-hub" } as CityFacts],
  ["b", { name: "B", tier: "deep", verifiedPlaces: 10, hubStation: "b-hub" } as CityFacts],
]);

describe("flights between cities", () => {
  it("takes the faster of flying and the ground, even when the ordinary search keeps the train", () => {
    const r = routeBetweenCities("a", "b", g, facts)!;
    expect(r.legs.map((l) => l.mode)).toEqual(["rail", "flight", "bus"]);
    expect(r.minutes).toBe(180);
  });

  it("keeps the train when it is the faster", () => {
    const slowFlight = buildGraph(stations, edges.map((e) => (e.mode === "flight" ? { ...e, minutes: 80 } : e)));
    expect(routeBetweenCities("a", "b", slowFlight, facts)!.legs.map((l) => l.line)).toEqual(["Through Train"]);
  });

  it("calls a flying total travel between cities, not train time", () => {
    const a = assessRoute([{ cityId: "a", nights: 2 }, { cityId: "b", nights: 2 }], facts, g);
    expect(a.legs[0].flies).toBe(true);
    expect(a.arithmetic).toContain("travelling between cities");
    expect(a.arithmetic).not.toContain("on trains");
    const ground = assessRoute([{ cityId: "a", nights: 2 }, { cityId: "b", nights: 2 }], facts, buildGraph(stations, edges.filter((e) => e.mode !== "flight")));
    expect(ground.legs[0].flies).toBeUndefined();
    expect(ground.arithmetic).toContain("on trains is");
  });

  it("names the flight, not the train, in the travel day's line", () => {
    const move = { fromCityId: "a", trainMin: 180, minutes: 300 };
    expect(travelMoveLine(move, "A", true)).toBe(copy.trip.travelDay.move("A", "5h", true));
    expect(copy.trip.travelDay.move("A", "5h", true)).toContain("the flight");
    expect(travelMoveLine(move, "A")).toContain("the train");
  });

  it("names the flight in the fallback line too, when the day's onward ride is a guess", () => {
    const guessed = { fromCityId: "a", trainMin: 180, minutes: 300, guessed: true as const };
    expect(travelMoveLine(guessed, "A", true)).toContain("the flight");
    expect(travelMoveLine(guessed, "A", true)).not.toContain("the train");
  });

  it("stops the flying search once a flight can't beat the ground way", () => {
    // Same answer with the bound as without it.
    const r = routeBetweenCities("a", "b", g, facts)!;
    const unbounded = route(g, "a-hub", "b-hub", { requireFlight: true })!;
    expect(r.minutes).toBe(unbounded.minutes);
    expect(route(g, "a-hub", "b-hub", { requireFlight: true, maxMinutes: 150 })).toBeNull();
    expect(route(g, "a-hub", "b-hub", { requireFlight: true, maxMinutes: 180 })!.minutes).toBe(180);
  });
});
