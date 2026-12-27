/** A walk that ends in another town: what comes after it starts from there.
 *  On a small network of its own, so it holds before any such walk is in the
 *  seeds. */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bothWays, buildGraph } from "@/lib/transit/graph";
import type { Station } from "@/lib/transit/types";
import { allPlaces } from "@/lib/places/seed";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { planSwap } from "@/lib/trips/swap-days";
import { fitPlace } from "../fit";
import { BEFORE_HUB, CITY_HUBS, STOP_LAST_RIDE_MIN } from "../route";
import { planDay } from "../schedule";
import { cityTrainMinutes, lastRideAt, lastRideEndBy } from "../travel-day";
import { metresBetween, travelFromGraph } from "../travel";
import { leavesFrom, WALK_ENDS } from "../walk-ends";
import type { PlaceInput } from "../types";

// Hub --25-- Top --(the walk)--> Bottom --30-- Hub, and a bus between the two.
const st = (id: string, name: string, cityId: string | null, lat: number): Station => ({ id, name, cityId, lat, lon: 137.6, lines: ["x"] });
const bus = (from: string, to: string, minutes: number, fareJpy: number) => bothWays({ from, to, line: `Bus ${from}–${to}`, mode: "bus", operator: `bus-${from}-${to}`, minutes, fareJpy });
const g = buildGraph(
  [st("home", "Home", "home", 35.2), st("hub", "Hub", "valley", 35.5), st("top", "Top", "valley", 35.52), st("bottom", "Bottom", "valley", 35.58)],
  [...bus("home", "hub", 40, 1_000), ...bus("hub", "top", 25, 800), ...bus("hub", "bottom", 30, 500), ...bus("top", "bottom", 26, 1_100)],
);
const travel = travelFromGraph(g);
const real = seedToPlaceInput(allPlaces.find((p) => p.city === "matsumoto" && !p.closedWeekdays?.length)!, { tier: "deep", status: "verified" });
const place = (id: string, station: string, lat: number, more: Partial<PlaceInput> = {}): PlaceInput => ({
  ...real, id, name: id, cityId: "valley", category: "street", opensAt: null, closesAt: null, closedYearly: [], closedDates: [], conflictsWith: [], pairsWith: [],
  nearestStation: station, stationWalkMin: 4, lat, lon: 137.6, physicalDemand: 0.1, signature: 0.6, durationTasteMin: 30, durationTypicalMin: 45, durationFullMin: 60, ...more,
});
const walk = place("the-walk", "top", 35.521, { category: "hike", signature: 1, durationTasteMin: 150, durationTypicalMin: 170, durationFullMin: 190 });
const topTown = place("top-town", "top", 35.522);
const bottomTown = place("bottom-town", "bottom", 35.579);
const traveller = { energy: 0.5, crowdTolerance: 0.5, discovery: 0.5, budgetBand: null, excludes: [], mobility: [], pace: "standard" as const, interestTags: [] };

beforeAll(() => {
  WALK_ENDS["the-walk"] = { station: "bottom", walkMin: 6, lat: 35.5795, lon: 137.6 };
  CITY_HUBS.valley = "hub";
});
afterAll(() => {
  delete WALK_ENDS["the-walk"];
  delete CITY_HUBS.valley;
});

describe("a walk that ends somewhere else", () => {
  it("is left from its end, and changes nothing else about it", () => {
    expect(leavesFrom(walk)).toEqual({ ...walk, nearestStation: "bottom", stationWalkMin: 6, lat: 35.5795, lon: 137.6 });
    expect(leavesFrom(topTown)).toBe(topTown);
    expect(leavesFrom(leavesFrom(walk))).toEqual(leavesFrom(walk));
  });

  it("is reached at its start and followed from its end", () => {
    expect(travel(topTown, walk)).toMatchObject({ mode: "walk" });
    expect(travel(bottomTown, walk)!.rides!.map((r) => r.toName)).toEqual(["Top"]);
    // Both by the bottom's stop now: a walk, with no bus from the top.
    const on = travel(walk, bottomTown)!;
    expect(on.mode).toBe("walk");
    expect(on.rides).toEqual([]);
    expect(travel(walk, topTown)!.rides!.map((r) => [r.fromName, r.toName])).toEqual([["Bottom", "Top"]]);
  });

  it("measures the way on from its end", () => {
    expect(metresBetween(walk, bottomTown)!).toBeLessThan(100);
    expect(metresBetween(bottomTown, walk)!).toBeGreaterThan(6_000);
  });

  it("must end in time for the last ride of the stop it ends at", () => {
    STOP_LAST_RIDE_MIN.bottom = 17 * 60;
    try {
      expect(lastRideAt(undefined, walk)).toBe(17 * 60);
      expect(lastRideEndBy(undefined, walk)).toBe(17 * 60 - 6);
      expect(lastRideAt(undefined, topTown)).toBe(Infinity);
    } finally { delete STOP_LAST_RIDE_MIN.bottom; }
  });

  const days = (places: PlaceInput[], more: object = {}) => planDay({ date: "2027-06-10", cityId: "valley", places, travel, locked: [], bookedPlaceIds: [], onlyDay: true, traveller, ...more } as never);

  it("puts the town at its end after it, on foot, and the one at its start before", () => {
    // The day opens with its main sight: the town, so the walk can follow it.
    const d = days([{ ...walk, signature: 0.9 }, { ...topTown, signature: 1 }, bottomTown]);
    expect(d.items.map((i) => i.placeId)).toEqual(["top-town", "the-walk", "bottom-town"]);
    for (const i of d.items.slice(1)) expect(i.arriveBy!.mode, i.placeId).toBe("walk");
  });

  it("counts a day trip's ride home from its end", () => {
    // Pinned after a morning in the top town, the walk goes in while the
    // day has time for it and for the ride home.
    const move = (minutes: number) => ({ fromCityId: "home", trainMin: 40, minutes, beforeMin: 40, dayTrip: true });
    const roomUntil = (p: PlaceInput) => {
      for (let m = 80; m < 600; m++)
        if (!days([topTown, p], { move: move(m), locked: [{ placeId: "top-town" }] }).items.some((i) => i.placeId === p.id)) return m;
      throw new Error("the walk always goes in");
    };
    // Home: 30 on the bus and 6 on foot from its end, 25 and 4 from its start.
    expect(roomUntil({ ...walk, id: "a-loop" }) - roomUntil(walk)).toBe(30 + 6 - (25 + 4));
  });

  it("isn't a detour for a town at its end", () => {
    const row = (p: PlaceInput, durationMin: number) => ({ placeId: p.id, durationMin, locked: false, startMin: null });
    const near = place("bottom-too", "bottom", 35.5785);
    const at = (w: PlaceInput) => fitPlace({
      date: "2027-06-10", place: bottomTown, places: new Map([w, near, bottomTown].map((p) => [p.id, p])), travel, traveller, dayStartMin: 540,
      items: [row(w, 170), row(near, 30)] as never, at: 1,
    } as never);
    expect(at(walk).endMin - at(walk).startMin).toBe(at({ ...walk, id: "a-loop" }).endMin - at({ ...walk, id: "a-loop" }).startMin);
    expect(at(walk).startMin).toBeLessThan(at({ ...walk, id: "a-loop" }).startMin);
  });

  it("goes home from where it ends when two days are swapped", () => {
    BEFORE_HUB.hub = { bottom: 10 };
    try {
      const r0 = (placeId: string) => ({ placeId, name: placeId, sortOrder: 0, startMin: null, durationMin: 60, locked: false, reason: null, reasonTerms: [], arriveMode: null, arriveMinutes: null, arriveDetail: null });
      const back = (first: PlaceInput, last: PlaceInput) => {
        const r = planSwap({
          a: "2027-06-10", b: "2027-06-12", trip: { startDate: "2027-06-09", endDate: "2027-06-14" },
          route: [{ cityId: "home", nights: 2 }, { cityId: "valley", nights: 3 }],
          days: [{ date: "2027-06-12", cityId: "valley", items: [r0(first.id), { ...r0(last.id), sortOrder: 1 }] }],
          places: new Map([walk, topTown, bottomTown].map((p) => [p.id, p])), traveller, usualStartMin: 540,
          travel, trainMinutes: cityTrainMinutes(g), bookings: [], cityName: (id: string) => id,
        } as never);
        if ("error" in r) throw new Error(r.error);
        return r.sides.find((s) => s.from === "2027-06-12")!.dayTrip;
      };
      expect(back(topTown, walk)).toEqual({ from: "home", thereMin: 40, backMin: 30 });
      // Starting with it, the way in is to its start.
      expect(back(walk, topTown)).toEqual({ from: "home", thereMin: 40, backMin: 40 });
    } finally { delete BEFORE_HUB.hub; }
  });
});
