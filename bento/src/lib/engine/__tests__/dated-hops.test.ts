/** A ride inside a day on a date with its own times (a New Year notice): the
 *  hop is asked for with no date, and followed on one. */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bothWays, buildGraph } from "@/lib/transit/graph";
import { allPlaces } from "@/lib/places/seed";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { savedDayProblems } from "../fit";
import { retimeDay } from "../retime";
import { STOP_LAST_RIDE_MIN, STOP_LAST_RIDE_ON } from "../route";
import { planDay } from "../schedule";
import { DEPARTURES, DEPARTURES_ON, followHop, lastBusGone, PUBLISHED_FOR, timedRidesOf } from "../timed-rides";
import { lastRideAt, lastRideEndBy } from "../travel-day";
import { travelFromGraph } from "../travel";
import { route } from "@/lib/transit/graph";
import type { PlaceInput } from "../types";

const hm = (t: string) => Number(t.split(":")[0]) * 60 + Number(t.split(":")[1]);
const st = (id: string) => ({ id, name: id === "a-stop" ? "Alpha" : "Beta", cityId: "valley", lat: 35.5, lon: 137.6, lines: ["Bus"] });
const g = buildGraph([st("a-stop"), st("b-stop")], bothWays({ from: "a-stop", to: "b-stop", line: "Bus", mode: "bus", operator: "town", minutes: 20, fareJpy: 300 }));
const travel = travelFromGraph(g);
const real = seedToPlaceInput(allPlaces.find((p) => p.city === "matsumoto" && !p.closedWeekdays?.length)!, { tier: "deep", status: "verified" });
const at = (id: string, station: string): PlaceInput => ({ ...real, id, name: id, cityId: "valley", category: "street", opensAt: null, closesAt: null, closedYearly: [], closedDates: [], conflictsWith: [], pairsWith: [], nearestStation: station, stationWalkMin: 0, lat: null, lon: null });
const a = at("alpha", "a-stop");
const b = at("beta", "b-stop");
const USUAL = "2027-01-20";
const NEW_YEAR = "2027-01-01";
const KEY = "a-stop>b-stop";
const traveller = { energy: 0.5, crowdTolerance: 0.5, discovery: 0.5, budgetBand: null, excludes: [], mobility: [], pace: "standard" as const, interestTags: [] };

beforeAll(() => {
  DEPARTURES[KEY] = { times: [hm("10:00"), hm("12:00"), hm("17:00")] };
  DEPARTURES_ON[NEW_YEAR] = { [KEY]: { times: [hm("9:15"), hm("11:30"), hm("15:00")], inAt: [hm("9:40"), hm("11:55"), hm("15:20")] } };
  PUBLISHED_FOR[KEY] = ["2026-12-01", "2027-03-31"];
  STOP_LAST_RIDE_MIN["a-stop"] = hm("17:00");
  STOP_LAST_RIDE_ON[NEW_YEAR] = { "a-stop": hm("15:00") };
});
afterAll(() => {
  delete DEPARTURES[KEY];
  delete DEPARTURES_ON[NEW_YEAR];
  delete PUBLISHED_FOR[KEY];
  delete STOP_LAST_RIDE_MIN["a-stop"];
  delete STOP_LAST_RIDE_ON[NEW_YEAR];
});

describe("a ride inside a day, on a date with its own times", () => {
  // Asked for once the times above are in.
  const hopOf = () => travel(a, b)!;

  it("waits for that date's bus, and takes as long as that one does", () => {
    expect(followHop(hm("10:30"), hopOf(), USUAL).reachMin).toBe(hm("12:20"));
    expect(followHop(hm("10:30"), hopOf(), NEW_YEAR).reachMin).toBe(hm("11:55"));
  });

  it("says when that date's last one left", () => {
    expect(followHop(hm("16:00"), hopOf(), USUAL).gone).toEqual([]);
    expect(followHop(hm("16:00"), hopOf(), NEW_YEAR).gone).toEqual([expect.stringContaining("15:00")]);
  });

  it("is the same whether the date is known when the ride is asked for or later", () => {
    const r = route(g, "a-stop", "b-stop")!;
    for (const date of [USUAL, NEW_YEAR]) for (const start of ["9:00", "10:30", "14:59", "16:00"]) {
      const early = followHop(hm(start), { ...hopOf(), timed: timedRidesOf(r, 0, date) }, date);
      expect(early.reachMin, `${date} ${start}`).toBe(followHop(hm(start), hopOf(), date).reachMin);
    }
  });

  it("follows a day to the date it is moved to", () => {
    const day = (date: string) => retimeDay({
      date, places: new Map([a, b].map((p) => [p.id, p])), travel, pace: "standard", dayStartMin: hm("8:00"),
      items: [{ placeId: "alpha", durationMin: 60, locked: false, startMin: null }, { placeId: "beta", durationMin: 60, locked: false, startMin: null }] as never,
    }).items[1].startMin;
    expect([day(USUAL), day(NEW_YEAR), day(USUAL)]).toEqual([hm("10:20"), hm("9:40"), hm("10:20")]);
  });

  it("ends a visit in time for that date's last ride", () => {
    expect([lastRideAt(undefined, a, USUAL), lastRideAt(undefined, a, NEW_YEAR)]).toEqual([hm("17:00"), hm("15:00")]);
    expect(lastRideEndBy(undefined, a, NEW_YEAR)).toBe(hm("15:00"));
    const problems = (date: string) => savedDayProblems({
      date, places: new Map([[a.id, a]]), traveller, dayEnd: false, items: [{ placeId: "alpha", startMin: hm("15:00"), durationMin: 60 }],
    } as never)[0].filter((w) => w.includes("15:00"));
    expect([problems(USUAL).length, problems(NEW_YEAR).length]).toEqual([0, 1]);
  });

  it("changes only rides and stops that have usual times", () => {
    for (const rides of Object.values(DEPARTURES_ON)) for (const k of Object.keys(rides)) expect(DEPARTURES, k).toHaveProperty([k]);
    for (const stops of Object.values(STOP_LAST_RIDE_ON)) for (const s of Object.keys(stops)) expect(STOP_LAST_RIDE_MIN, s).toHaveProperty([s]);
  });

  it("says the last one back has gone by that date's times", () => {
    const gone = (date: string) => lastBusGone("a-stop", "b-stop", hm("16:00"), date);
    expect([gone(USUAL), gone(NEW_YEAR)]).toEqual([null, hm("15:00")]);
  });

  it("plans the day by it", () => {
    const end = (date: string) => {
      const d = planDay({ date, cityId: "valley", places: [{ ...a, bestWindow: ["afternoon"], opensAt: "14:30" }], travel, locked: [], bookedPlaceIds: [], onlyDay: true, traveller } as never);
      return d.items.length ? d.items[0].startMin! + d.items[0].durationMin! : null;
    };
    expect(end(USUAL)).toBeGreaterThan(hm("15:00"));
    expect(end(NEW_YEAR) ?? 0).toBeLessThanOrEqual(hm("15:00"));
  });
});
