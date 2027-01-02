/** A ride shut for part of every year (`NOT_RUNNING`): the bus up to
 *  Kamikochi, which stops from 16 November to 16 April. On a small network of
 *  its own, so it holds before any such place is in the seeds. */
import { describe, expect, it } from "vitest";
import { bothWays, buildGraph } from "@/lib/transit/graph";
import type { Station } from "@/lib/transit/types";
import { CITY_HUBS } from "../route";
import { planDay } from "../schedule";
import { NOT_RUNNING, timedRidesOf } from "../timed-rides";
import { closedYearlyOn } from "../closures";
import { arrivalMin, cityTrainMinutes, earlyMove, lateMove, leaveByMin, longWait, travelAround, travelAsMove, type TrainMinutes } from "../travel-day";
import { travelFromGraph } from "../travel";
import { onwardNote, rideNotes } from "@/lib/trips/ride-choice";
import { routeBetweenCities } from "../route";
import * as seed from "@/lib/transit/seed";
import { allPlaces } from "@/lib/places/seed";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";

const UP = "kamikochi-terminal";
const st = (id: string, name: string, cityId: string | null): Station => ({ id, name, cityId, lat: 36.2, lon: 137.9, lines: ["x"] });
const stations = [st("matsumoto", "Matsumoto", "matsumoto"), st("shin-shimashima", "Shin-Shimashima", null), st(UP, "Kamikochi", "kamikochi")];
const g = buildGraph(stations, [
  ...bothWays({ from: "matsumoto", to: "shin-shimashima", line: "Kamikochi Line", mode: "rail", operator: "alpico", minutes: 30, fareJpy: 710 }),
  ...bothWays({ from: "shin-shimashima", to: UP, line: "Kamikochi bus", mode: "bus", operator: "alpico-bus", minutes: 65, fareJpy: 3100 }),
]);
const trains = cityTrainMinutes(g);
const NINE = 9 * 60;
const SAYS = "The bus from Shin-Shimashima to Kamikochi doesn't run 16 Nov – 16 Apr, so this journey can't be made on this date";
const SAYS_BACK = "The bus from Kamikochi to Shin-Shimashima doesn't run 16 Nov – 16 Apr, so this journey can't be made on this date";
const move = (bed: string, origin: string | null, city: string, date: string, t: TrainMinutes = trains) => travelAsMove(travelAround(bed, origin, city, t, date), city, t)!;
const trip = (date: string) => move("matsumoto", null, "kamikochi", date);
const real = seedToPlaceInput(allPlaces.find((p) => p.city === "matsumoto" && !p.closedWeekdays?.length)!, { tier: "deep", status: "verified" });
const place = (id: string, cityId: string) => ({ ...real, id, name: id, cityId, opens: null, closes: null, closedYearly: [], closedDates: [], nearestStation: cityId === "kamikochi" ? UP : "matsumoto", stationWalkMin: 5 });
const plan = (date: string, cityId: string, m: ReturnType<typeof move>, more: object = {}) => planDay({
  date, cityId, places: [place("one", cityId), place("two", cityId)], travel: travelFromGraph(g), locked: [], bookedPlaceIds: [], move: m,
  traveller: { energy: 0.5, crowdTolerance: 0.5, discovery: 0.5, budgetBand: null, excludes: [], mobility: [], pace: "standard", interestTags: [] }, ...more,
} as never);

describe("a ride shut for part of every year", () => {
  it("is shut from its first day to its last, both ways", () => {
    // The Alpine Route's rides are there too (tateyama.test.ts).
    expect(Object.keys(NOT_RUNNING).filter((k) => k.includes(UP)).sort()).toEqual([`${UP}>shin-shimashima`, `shin-shimashima>${UP}`].sort());
    for (const d of ["2026-11-16", "2026-12-31", "2027-01-20", "2027-04-16"]) expect(lateMove(NINE, trip(d)), d).toBe(SAYS);
    for (const d of ["2026-11-15", "2027-04-17", "2027-08-01"]) expect(lateMove(NINE, trip(d)), d).not.toBe(SAYS);
  });
  it("is no departure at all: no clock sum meets it", () => {
    const r = routeBetweenCities("matsumoto", "kamikochi", g)!;
    // The train below runs all year; the bus up is not among them.
    expect(timedRidesOf(r, 0, "2027-01-20").map((x) => x.toName)).toEqual(["Shin-Shimashima"]);
    const m = trip("2027-01-20");
    expect(JSON.stringify(m)).not.toMatch(/null,|NaN/);
    expect(m.leaveByMin).toBeUndefined();
    expect(leaveByMin(travelAround("matsumoto", null, "kamikochi", trains, "2027-01-20"), "kamikochi")).toBeUndefined();
  });
  it("is never answered with an earlier start or a long wait", () => {
    expect(earlyMove(NINE, trip("2027-01-20"))).toBeNull();
    expect(longWait(NINE, trip("2027-01-20"))).toBeNull();
    expect(arrivalMin(NINE, trip("2027-01-20"))).toBeGreaterThanOrEqual(24 * 60);
  });
  it("leaves a fresh day empty and says why, even with a start they named", () => {
    for (const more of [{}, { dayStartMin: 10 * 60, startNamed: true }]) {
      const d = plan("2027-01-20", "kamikochi", trip("2027-01-20"), more);
      expect(d.items).toEqual([]);
      expect(d.warnings).toContain(SAYS);
    }
    expect(plan("2027-06-10", "kamikochi", trip("2027-06-10")).items.length).toBeGreaterThan(0);
  });
  it("keeps what the traveller pinned, adds nothing to it and says why", () => {
    for (const more of [{}, { dayStartMin: 10 * 60 }]) {
      const d = plan("2027-01-20", "kamikochi", trip("2027-01-20"), { ...more, locked: [{ placeId: "one", startMin: 11 * 60, durationMin: 60 }] });
      expect(d.items.map((i) => i.placeId)).toEqual(["one"]);
      expect(d.warnings).toContain(SAYS);
    }
  });
  it("shuts the way back too: a day trip on it is no day, a move on after the day is said and the day stays", () => {
    const oneWay: TrainMinutes = Object.assign((a: string, b: string, d?: boolean) => trains(a, b, d), { timed: trains.timed, closed: (a: string, b: string, d: boolean, date?: string) => (a === "kamikochi" ? trains.closed!(a, b, d, date) : null) });
    const back = move("matsumoto", null, "kamikochi", "2027-01-20", oneWay);
    expect(lateMove(NINE, back)).toBe(SAYS_BACK);
    expect(plan("2027-01-20", "kamikochi", back).items).toEqual([]);
    const on = move("kamikochi", "matsumoto", "matsumoto", "2027-01-20");
    const d = plan("2027-01-20", "matsumoto", on);
    expect(d.items.length).toBeGreaterThan(0);
    expect(d.warnings).toContain(SAYS);
  });
  it("is said for checking out on the day after the last bus", () => {
    expect(lateMove(NINE, move("matsumoto", "kamikochi", "matsumoto", "2026-11-16"))).toBe(SAYS_BACK);
  });
  it("is said on the travel cards of a day already saved", () => {
    const items = [{ name: "One", startMin: 600, durationMin: 60 }];
    for (const slower of [true, false]) expect(rideNotes({ note: null, slower, items, move: trip("2027-01-20"), usualStart: NINE, plan: null })).toEqual({ lines: [SAYS], retime: false });
    expect(onwardNote({ fasterBy: null, items, move: move("kamikochi", "matsumoto", "matsumoto", "2027-01-20"), usualStart: NINE })).toBe(SAYS);
  });
  it("changes nothing with no date", () => {
    expect(lateMove(NINE, travelAsMove(travelAround("matsumoto", null, "kamikochi", trains), "kamikochi", trains))).toBeNull();
  });
  it("cuts off no other city from Matsumoto or Takayama, and is a hop inside a city only while all that city is shut", () => {
    const whole = buildGraph(seed.stations, seed.edges);
    const cityOf = new Map(seed.stations.map((s) => [s.id, s.cityId]));
    const open = buildGraph(seed.stations, seed.edges.filter((e) => !NOT_RUNNING[`${e.from}>${e.to}`]));
    // Day timings take no date, so a hop between two of a city's places may
    // go by such a ride only when every place of that city is shut on every
    // date the ride is (the Alpine Route's, from Murodo to Kurobe Dam).
    const year = Array.from({ length: 366 }, (_, i) => new Date(Date.UTC(2028, 0, 1 + i)).toISOString().slice(0, 10));
    for (const e of seed.edges.filter((x) => NOT_RUNNING[`${x.from}>${x.to}`])) {
      const city = cityOf.get(e.from);
      if (city == null || city !== cityOf.get(e.to)) continue;
      const mine = allPlaces.filter((p) => p.city === city);
      expect(mine.length, `${e.from}>${e.to}`).toBeGreaterThan(0);
      for (const date of year) if (closedYearlyOn({ closedYearly: [NOT_RUNNING[`${e.from}>${e.to}`]] }, date))
        for (const p of mine) expect(closedYearlyOn(p, date), `${e.from}>${e.to} ${p.id} ${date}`).not.toBeNull();
    }
    // Take those rides away, and only the cities at either end of them change:
    // Kamikochi, Tateyama and Nagano (Alpico's bus to Ogizawa) are left out
    // here. That the Alpine Route, a crossing, changes no journey between two
    // other cities is checked over every pair in tateyama.test.ts.
    const ends = new Set(Object.keys(NOT_RUNNING).flatMap((k) => k.split(">")).map((id) => cityOf.get(id)).filter(Boolean));
    for (const c of ["matsumoto", "takayama"]) for (const d of Object.keys(CITY_HUBS)) {
      if (c === d || ends.has(d)) continue;
      expect(routeBetweenCities(c, d, open)?.minutes, `${c} > ${d}`).toBe(routeBetweenCities(c, d, whole)?.minutes);
    }
  }, 30_000);
});
