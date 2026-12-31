/** A walk that ends in another town: what comes after it starts from there.
 *  On a small network of its own, so it holds before any such walk is in the
 *  seeds. */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bothWays, buildGraph } from "@/lib/transit/graph";
import type { Station } from "@/lib/transit/types";
import { allPlaces } from "@/lib/places/seed";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { runTool } from "@/lib/bento-man/tools";
import { planSwap } from "@/lib/trips/swap-days";
import { fitPlace } from "../fit";
import { BEFORE_HUB, CITY_HUBS, STOP_LAST_RIDE_MIN } from "../route";
import { planDay, straysAt } from "../schedule";
import { cityTrainMinutes, lastRideAt, lastRideEndBy } from "../travel-day";
import { metresBetween, travelFromGraph } from "../travel";
import { leavesFrom, WALK_ENDS } from "../walk-ends";
import { copy } from "@/copy";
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
const clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const traveller = { energy: 0.5, crowdTolerance: 0.5, discovery: 0.5, budgetBand: null, excludes: [], mobility: [], pace: "standard" as const, interestTags: [] };

beforeAll(() => {
  WALK_ENDS.set("the-walk", { station: "bottom", walkMin: 6, lat: 35.5795, lon: 137.6 });
  CITY_HUBS.valley = "hub";
});
afterAll(() => {
  WALK_ENDS.delete("the-walk");
  delete CITY_HUBS.valley;
});

describe("a walk that ends somewhere else", () => {
  it("is left from its end, and changes nothing else about it", () => {
    expect(leavesFrom(walk)).toEqual({ ...walk, nearestStation: "bottom", stationWalkMin: 6, lat: 35.5795, lon: 137.6 });
    expect(leavesFrom(topTown)).toBe(topTown);
    expect(leavesFrom(leavesFrom(walk))).toEqual(leavesFrom(walk));
    const oddly = { ...topTown, id: "constructor" };
    expect(leavesFrom(oddly)).toBe(oddly);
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
      expect(lastRideAt(undefined, walk, "2027-06-10")).toBe(17 * 60);
      expect(lastRideEndBy(undefined, walk, "2027-06-10")).toBe(17 * 60 - 6);
      expect(lastRideAt(undefined, topTown, "2027-06-10")).toBe(Infinity);
    } finally { delete STOP_LAST_RIDE_MIN.bottom; }
  });

  const days = (places: PlaceInput[], more: object = {}) => planDay({ date: "2027-06-10", cityId: "valley", places, travel, locked: [], bookedPlaceIds: [], onlyDay: true, traveller, ...more } as never);

  it("goes in only while someone slow still makes that last ride, and is left alone at a time the traveller chose", () => {
    const plan = (last: number, lockedStart?: number) => {
      STOP_LAST_RIDE_MIN.bottom = last;
      try { return days([topTown, walk], { locked: [{ placeId: "top-town" }, ...(lockedStart == null ? [] : [{ placeId: "the-walk", startMin: lockedStart }])] }); }
      finally { delete STOP_LAST_RIDE_MIN.bottom; }
    };
    const w = plan(24 * 60).items.find((i) => i.placeId === "the-walk")!;
    expect(w.durationMin).toBe(170);
    // Up to 190 minutes for the walk, then 6 to the stop.
    const slow = w.startMin! + 190 + 6;
    expect(plan(slow).items.map((i) => i.placeId)).toContain("the-walk");
    expect(plan(slow - 1).items.map((i) => i.placeId)).not.toContain("the-walk");
    const pinned = plan(slow - 1, w.startMin!);
    expect(pinned.items.map((i) => i.placeId)).toContain("the-walk");
    expect(pinned.warnings.join(" ")).not.toContain("last");
    // Left out, or in the way of one pinned at no time: for the last ride,
    // not for a day's end or a closing time it doesn't have.
    const why = (d: ReturnType<typeof days>, id: string) => d.considered.filter((x) => x.placeId === id).map((x) => x.detail);
    expect(why(plan(slow - 1), "the-walk")).toEqual([copy.plan.leftOut.slowWalkMissesRide(clock(slow - 1))]);
    // At its planned length it misses too: no slower pace to speak of.
    const usual = w.endMin! + 6;
    expect(why(plan(usual), "the-walk")).toEqual([copy.plan.leftOut.slowWalkMissesRide(clock(usual))]);
    expect(why(plan(usual - 1), "the-walk")).toEqual([copy.plan.leftOut.walkMissesRide(clock(usual - 1))]);
    STOP_LAST_RIDE_MIN.bottom = slow - 1;
    try {
      const d = days([topTown, walk], { locked: [{ placeId: "the-walk" }] });
      expect(d.items.map((i) => i.placeId)).toEqual(["the-walk"]);
      expect(why(d, "top-town").join(" ")).not.toContain("closes");
    } finally { delete STOP_LAST_RIDE_MIN.bottom; }
  });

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

  // Straight lines, in km north of the top town, and east of it.
  const spot = (id: string, north: number, east = 0) => place(id, "top", 35.522 + north / 111.2, { lon: 137.6 + east / 90.5 });
  const locked = false;
  const day = (...places: PlaceInput[]) => places.map((p) => ({ place: p, locked }));

  it("isn't a detour between the towns it joins", () => {
    expect(straysAt(day(topTown, bottomTown), walk, 1)).toBe(false);
    // Nor is the town at its end, before another a street on.
    expect(straysAt(day(walk, spot("a-street-on", 6.6)), bottomTown, 1)).toBe(false);
    expect(straysAt(day({ ...walk, id: "a-loop" }, spot("by-its-start", 0.2)), bottomTown, 1)).toBe(true);
  });

  it("counts its own length: one that starts far off the way is a detour, wherever it ends", () => {
    const far = { ...walk, id: "far-walk", lat: topTown.lat, lon: 137.6 + 10 / 90.5 };
    WALK_ENDS.set("far-walk", { station: "bottom", walkMin: 6, lat: bottomTown.lat!, lon: 137.6 });
    try {
      // 10 km out to it, over 11 back along it, for towns 6 km apart.
      expect(straysAt(day(topTown, bottomTown), far, 1)).toBe(true);
      const row = (p: PlaceInput, durationMin: number) => ({ placeId: p.id, durationMin, locked, startMin: null });
      const fit = (p: PlaceInput) => fitPlace({
        date: "2027-06-10", place: p, places: new Map([topTown, bottomTown, p].map((x) => [x.id, x])), travel, traveller, dayStartMin: 540,
        items: [row(topTown, 45), row(bottomTown, 45)] as never, at: 1,
      } as never).problems.find((x) => x.term === "out_of_way")?.text;
      expect(fit(far)).toMatch(/1[45]\.\d km/);
      expect(fit(walk)).toBeUndefined();
    } finally { WALK_ENDS.delete("far-walk"); }
  });

  it("knows a return to either end of it", () => {
    const away = spot("away", 3, 8);
    // Back to where it starts: before it, after it, and round by its end.
    expect(straysAt(day(topTown, away), walk, 2)).toBe(true);
    expect(straysAt(day(away, walk), topTown, 0)).toBe(true);
    expect(straysAt(day(walk, bottomTown), topTown, 2)).toBe(true);
    expect(straysAt(day(walk), topTown, 1)).toBe(true);
    // Put first, beside the stop it ends at, with its start still to come.
    expect(straysAt(day(bottomTown, topTown), walk, 0)).toBe(true);
    expect(straysAt(day(bottomTown, spot("further-on", 9)), walk, 0)).toBe(false);
    // A return the day already made isn't the walk's.
    expect(straysAt(day(bottomTown, away, spot("by-its-end", 6.5)), walk, 0)).toBe(false);
    const row = (p: PlaceInput) => ({ placeId: p.id, durationMin: 45, locked, startMin: null });
    expect(fitPlace({
      date: "2027-06-10", place: walk, places: new Map([topTown, bottomTown, walk].map((x) => [x.id, x])), travel, traveller, dayStartMin: 480,
      items: [row(bottomTown), row(topTown)] as never, at: 0,
    } as never).problems.map((x) => x.term)).toContain("out_of_way");
    // And to where it ends.
    expect(straysAt(day(walk, away), bottomTown, 2)).toBe(true);
    // On past its end is no return.
    expect(straysAt(day(topTown, walk), bottomTown, 2)).toBe(false);
    expect(straysAt(day(walk, bottomTown), spot("further-on", 9), 2)).toBe(false);
  });

  it("never comes back to the town at its start once the day has walked away from it", () => {
    for (const pace of ["relaxed", "standard", "packed"] as const) {
      const ids = days([walk, topTown, bottomTown], { traveller: { ...traveller, pace } }).items.map((i) => i.placeId);
      if (ids.includes("top-town")) expect(ids.indexOf("top-town"), pace).toBeLessThan(ids.indexOf("the-walk"));
    }
  });

  it("has Bento Man give the way on from its end, and the way there to its start", async () => {
    const store = {
      graph: async () => g, cities: async () => [], cityNames: async () => [], placeNames: async () => [walk, topTown, bottomTown], place: async () => null,
      searchPlaces: async (q: string) => [walk, topTown, bottomTown].filter((p) => p.id === q),
    };
    const ask = async (from: string, to: string) => JSON.parse((await runTool("route_between", { from, to }, { store, today: "2027-01-05" } as never)).result);
    const on = await ask("the-walk", "hub");
    expect(on.legs.join(" ")).toContain("Bottom");
    expect([on.from, on.walk_in_min]).toEqual(["the-walk", 6]);
    const there = await ask("hub", "the-walk");
    expect(there.legs.join(" ")).toContain("Top");
    expect(there.walk_out_min).toBe(4);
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
