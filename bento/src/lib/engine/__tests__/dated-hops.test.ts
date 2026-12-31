/** A ride inside a day on a date with its own times (a New Year notice): the
 *  hop is asked for with no date, and followed on one. */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { bothWays, buildGraph } from "@/lib/transit/graph";
import { allPlaces } from "@/lib/places/seed";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { planSwap } from "@/lib/trips/swap-days";
import { savedDayProblems } from "../fit";
import { retimeDay } from "../retime";
import { CITY_HUBS, LAST_RIDE_LEAD_MIN, STOP_LAST_RIDE_MIN, STOP_LAST_RIDE_ON } from "../route";
import { planDay } from "../schedule";
import { busTimesUnknown, DEPARTURES, DEPARTURES_ON, followHop, lastBusGone, PUBLISHED_FOR, timedRidesOf } from "../timed-rides";
import { backWarning, lastRideAt, lastRideEndBy } from "../travel-day";
import { travelFromGraph } from "../travel";
import { route } from "@/lib/transit/graph";
import type { PlaceInput } from "../types";
import { copy } from "@/copy";
import { busLinesAt, frequencyAt } from "@/lib/transit/frequency";
import { dayBase } from "@/lib/bento-man/diff";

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

/** The tables as they ship, before a test puts its own bus in. */
const SHIPPED = { rides: Object.entries(DEPARTURES_ON), stops: Object.entries(STOP_LAST_RIDE_ON) };

beforeEach(() => {
  DEPARTURES[KEY] = { times: [hm("10:00"), hm("12:00"), hm("17:00")] };
  DEPARTURES_ON[NEW_YEAR] = { [KEY]: { times: [hm("9:15"), hm("11:30"), hm("15:00")], inAt: [hm("9:40"), hm("11:55"), hm("15:20")] } };
  PUBLISHED_FOR[KEY] = ["2026-12-01", "2027-03-31"];
  STOP_LAST_RIDE_MIN["a-stop"] = hm("17:00");
  STOP_LAST_RIDE_ON[NEW_YEAR] = { "a-stop": hm("15:00") };
});
afterEach(() => {
  delete DEPARTURES[KEY];
  delete DEPARTURES_ON[NEW_YEAR];
  delete PUBLISHED_FOR[KEY];
  delete STOP_LAST_RIDE_MIN["a-stop"];
  delete STOP_LAST_RIDE_ON[NEW_YEAR];
});

describe("a ride inside a day, on a date with its own times", () => {
  // Asked for once the times above are in.
  const hopOf = () => travelFromGraph(g)(a, b)!;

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
      const late = followHop(hm(start), hopOf(), date);
      expect([early.reachMin, early.gone, early.guessed, early.leg.fareJpy], `${date} ${start}`).toEqual([late.reachMin, late.gone, late.guessed, late.leg.fareJpy]);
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

  it("allows for a wait on a date with no bus times, says so in words that don't depend on the hour, and gives no figure late on display", () => {
    const off = "2027-04-05";
    const day = followHop(hm("10:30"), hopOf(), off);
    expect(day.guessed).toEqual([copy.plan.warnings.busWaitGuessed("Alpha", "Beta", 30)]);
    expect(copy.plan.warnings.busWaitGuessed("Alpha", "Beta", 30)).not.toMatch(/guess/);
    const late = followHop(hm("22:00"), hopOf(), off);
    // The planner still allows the wait, and its own warning that day is for the hour,
    // by the same clock the day box uses (`busLinesAt` on the saved words).
    expect(late.reachMin - hm("22:00")).toBe(day.reachMin - hm("10:30"));
    expect(late.guessed).toEqual([copy.plan.warnings.busTimesLate("Alpha", "Beta", true)]);
    for (const t of ["18:00", "18:20", "18:30", "18:40", "22:00", "05:00", "10:30"]) {
      const hop = followHop(hm(t), hopOf(), off);
      expect(hop.guessed, t).toEqual(busLinesAt(hop.leg.detail, hm(t)));
      expect(frequencyAt(hop.leg.detail, hm(t)).endsWith(hop.guessed[0]), t).toBe(true);
    }
    // What is saved is the same at any hour: the directions, and so the day's base.
    expect(late.leg.detail).toBe(day.leg.detail);
    expect(late.leg.detail).toContain(copy.plan.warnings.busWaitGuessed("Alpha", "Beta", 30));
    const saved = (detail: string) => [{ placeId: "beta", sortOrder: 1, locked: false, startMin: hm("22:50"), durationMin: 60, arriveMode: "bus", arriveMinutes: 20, arriveDetail: detail, name: "Beta", reason: null, reasonTerms: [] }];
    expect(dayBase(saved(late.leg.detail))).toEqual(dayBase(saved(day.leg.detail)));
    // Shown for its hour: no figure late.
    expect(frequencyAt(late.leg.detail, hm("22:00"))).toContain(copy.plan.warnings.busTimesLate("Alpha", "Beta", true));
    expect(frequencyAt(late.leg.detail, hm("22:00"))).not.toContain(copy.plan.warnings.busWaitGuessed("Alpha", "Beta", 30));
    expect(frequencyAt(late.leg.detail, hm("10:30"))).toBe(late.leg.detail);
    expect(frequencyAt(late.leg.detail, hm("05:00"))).toContain(copy.plan.warnings.busTimesLate("Alpha", "Beta", false));
  });

  it("says the last one back has gone by that date's times", () => {
    const gone = (date: string) => lastBusGone("a-stop", "b-stop", hm("16:00"), date);
    expect([gone(USUAL), gone(NEW_YEAR)]).toEqual([null, hm("15:00")]);
  });

  it("takes a date's own times as published, outside the dates the usual ones are for", () => {
    PUBLISHED_FOR[KEY] = ["2027-01-10", "2027-03-31"];
    const r = route(g, "a-stop", "b-stop")!;
    for (const hop of [hopOf(), { ...hopOf(), timed: timedRidesOf(r, 0, NEW_YEAR) }]) {
      const f = followHop(hm("10:30"), hop, NEW_YEAR);
      expect([f.reachMin, f.guessed]).toEqual([hm("11:55"), []]);
    }
    expect(busTimesUnknown("a-stop", "b-stop", NEW_YEAR)).toBe(false);
    expect(lastBusGone("a-stop", "b-stop", hm("16:00"), NEW_YEAR)).toBe(hm("15:00"));
    // Any other date outside them is still a guess.
    expect(followHop(hm("10:30"), hopOf(), "2027-01-05").guessed).toHaveLength(1);
    expect(busTimesUnknown("a-stop", "b-stop", "2027-01-05")).toBe(true);
    delete PUBLISHED_FOR[KEY];
    expect(lastBusGone("a-stop", "b-stop", hm("16:00"), NEW_YEAR)).toBe(hm("15:00"));
  });

  it("goes between a full list and a last ride only, either way", () => {
    const listed = DEPARTURES[KEY];
    const frequent = { last: hm("15:00") };
    DEPARTURES_ON[NEW_YEAR] = { [KEY]: frequent };
    expect(followHop(hm("10:30"), hopOf(), NEW_YEAR).reachMin).toBe(hm("10:50"));
    expect(followHop(hm("15:30"), hopOf(), NEW_YEAR).gone).toHaveLength(1);
    expect(lastBusGone("a-stop", "b-stop", hm("16:00"), NEW_YEAR)).toBe(hm("15:00"));
    DEPARTURES[KEY] = frequent;
    DEPARTURES_ON[NEW_YEAR] = { [KEY]: listed };
    expect(followHop(hm("10:30"), hopOf(), USUAL).reachMin).toBe(hm("10:50"));
    expect(followHop(hm("10:30"), hopOf(), NEW_YEAR).reachMin).toBe(hm("12:20"));
  });

  it("warns of the last bus back by the date's times", () => {
    delete STOP_LAST_RIDE_MIN["a-stop"];
    delete STOP_LAST_RIDE_ON[NEW_YEAR];
    CITY_HUBS.valley = "b-stop";
    try {
      const warning = (date: string) => backWarning(hm("20:00"), a, hm("16:00"), date);
      expect(warning(USUAL)).toBeNull();
      expect(warning(NEW_YEAR)).toContain("15:00");
      // A last ride only, outside the dates the usual times are for.
      PUBLISHED_FOR[KEY] = ["2027-01-10", "2027-03-31"];
      DEPARTURES_ON[NEW_YEAR] = { [KEY]: { last: hm("14:30") } };
      expect(warning(NEW_YEAR)).toContain("14:30");
      expect(warning(NEW_YEAR)).toBe(copy.plan.warnings.taxiBack("alpha", "14:30"));
    } finally { delete CITY_HUBS.valley; }
  });

  it("follows a day swapped onto the date", () => {
    const item = (placeId: string, sortOrder: number, startMin: number | null) => ({ id: placeId, placeId, startMin, durationMin: 60, locked: false, status: "suggested", sortOrder, reason: null, travelMode: null, travelMin: null, travelDetail: null });
    const swapped = (to: string) => {
      const r = planSwap({
        a: "2027-01-03", b: to, trip: { startDate: "2026-12-30", endDate: "2027-01-06" }, route: [{ cityId: "valley", nights: 7 }],
        days: [{ date: "2027-01-03", cityId: "valley", items: [item("alpha", 0, hm("8:00")), item("beta", 1, hm("10:20"))] }],
        places: new Map([a, b].map((p) => [p.id, p])), traveller, usualStartMin: hm("8:00"), travel, trainMinutes: () => null, bookings: [], cityName: (id: string) => id,
      } as never);
      if ("error" in r) throw new Error(r.error);
      return JSON.stringify(r.sides.find((s) => s.from === "2027-01-03"));
    };
    expect(swapped("2027-01-04")).toContain(`"startMin":${hm("10:20")}`);
    expect(swapped(NEW_YEAR)).toContain(`"startMin":${hm("9:40")}`);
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

describe("the dates with their own times", () => {
  it("change only rides and stops that have usual times", () => {
    for (const [date, rides] of SHIPPED.rides) for (const k of Object.keys(rides)) expect(DEPARTURES, `${date} ${k}`).toHaveProperty([k]);
    for (const [date, stops] of SHIPPED.stops) for (const s of Object.keys(stops)) expect(STOP_LAST_RIDE_MIN[s], `${date} ${s}`).toBeDefined();
  });

  it("leave alone a stop whose day trip lead is counted from the usual times", () => {
    // Yubu's 176 minutes: until a lead can have a date's own too.
    for (const [date, rides] of SHIPPED.rides) for (const k of Object.keys(rides)) expect(LAST_RIDE_LEAD_MIN, `${date} ${k}`).not.toHaveProperty([k.split(">")[0]]);
    for (const [date, stops] of SHIPPED.stops) for (const s of Object.keys(stops)) expect(LAST_RIDE_LEAD_MIN, `${date} ${s}`).not.toHaveProperty([s]);
  });
});
