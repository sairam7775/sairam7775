/** A place's hours on one-off dates (0046): the planner, the re-timer and
 *  `hoursOn` read the date's hours, and only on that date. */
import { describe, expect, it } from "vitest";
import { hoursOn } from "../hours";
import { planDay } from "../schedule";
import { retimeDay } from "../retime";
import { savedDayProblems } from "../fit";
import { copy } from "@/copy";
import type { PlaceInput, TravelFn } from "../types";

const base: PlaceInput = {
  id: "t", cityId: "test-city", name: "T", category: "viewpoint", interestTags: [], energy: 0.3, crowdLevel: 0.3,
  discovery: 0.5, signature: 0.9, physicalDemand: null, durationTasteMin: 45, durationTypicalMin: 45,
  durationFullMin: 45, bestWindow: [], skipIf: [], worthItIf: [], costJpy: 0, bookingReq: "none",
  bookingLeadDays: null, opensAt: "09:00", closesAt: "19:50", hoursVary: true, closedWeekdays: [], closedDates: [], conflictsWith: [],
  pairsWith: [], verificationStatus: "verified", coverageTier: "deep", nearestStation: "s", stationWalkMin: 0,
  datedHours: [{ date: "2027-01-01", opens: "09:00", closes: "15:50" }],
};
const box: PlaceInput = { ...base, id: "m", name: "M", category: "shopping", opensAt: "09:00", closesAt: "18:00", hoursVary: false, datedHours: [{ date: "2027-01-01", opens: "10:00", closes: "16:00" }] };
const tenMinutes: TravelFn = () => ({ mode: "walk", minutes: 10, fareJpy: 0, fareKind: "exact", detail: "", lines: [] });
const traveller = { pace: "packed" as const, interestTags: [], energy: 0.5, crowdTolerance: 0.6, discovery: 0.5, excludes: [], mobility: [], budgetBand: null };
const plan = (p: PlaceInput, date: string, dayStartMin: number) =>
  planDay({ date, cityId: "test-city", places: [p], traveller, travel: tenMinutes, dayStartMin });

describe("hoursOn", () => {
  it("gives the date's own hours on that date, exact, and the regular hours on every other", () => {
    expect([hoursOn(base, "2027-01-01").opensAt, hoursOn(base, "2027-01-01").closesAt, hoursOn(base, "2027-01-01").hoursVary, hoursOn(base, "2027-01-01").hoursOnDate]).toEqual(["09:00", "15:50", false, "2027-01-01"]);
    expect(hoursOn(base, "2027-01-12")).toBe(base);
  });
});

describe("the planner on a dated day", () => {
  it("plans an evening visit on an ordinary day, and leaves it out when the date closes earlier", () => {
    expect(plan(base, "2027-01-12", 16 * 60).items.map((i) => i.placeId)).toEqual(["t"]);
    expect(plan(base, "2027-01-01", 16 * 60).items).toEqual([]);
  });

  it("waits for a later opening on the date only", () => {
    expect(plan(box, "2027-01-12", 9 * 60).items[0].startMin).toBe(9 * 60);
    expect(plan(box, "2027-01-01", 9 * 60).items[0].startMin).toBe(10 * 60);
  });
});

describe("a pin past closing on a dated day (senior tester on #217)", () => {
  const pinned = (date: string) =>
    planDay({ date, cityId: "test-city", places: [base], traveller, travel: tenMinutes, dayStartMin: 9 * 60, locked: [{ placeId: "t", startMin: 16 * 60 + 30 }] });
  it("keeps the pin and says when the place closes that day, as a fact and not a season's guess", () => {
    const p = pinned("2027-01-01");
    expect(p.items.map((i) => [i.placeId, i.startMin])).toEqual([["t", 16 * 60 + 30]]);
    expect(p.warnings).toContain(copy.plan.warnings.pinnedPastClosing("T", "15:50", false, true));
  });
  it("says nothing on an ordinary day, when the same visit fits", () => {
    expect(pinned("2027-01-12").warnings.filter((w) => /clos/.test(w))).toEqual([]);
  });
});

describe("the re-timer on a dated day", () => {
  const timed = (date: string) => retimeDay({
    date, items: [{ placeId: "t", name: "T", durationMin: 45, startMin: 16 * 60 + 30, locked: true }],
    places: new Map([["t", base]]), travel: tenMinutes, pace: "packed", dayStartMin: 16 * 60 + 30,
  } as Parameters<typeof retimeDay>[0]);
  it("finds a 16:30 visit past closing on 1 January only", () => {
    expect(timed("2027-01-01").items[0].pastClosing).toBe(true);
    expect(timed("2027-01-12").items[0].pastClosing).toBe(false);
    expect(timed("2027-01-01").warnings).toContain(copy.plan.warnings.closesDuringDated("T", "15:50", "17:15"));
  });
});

describe("a saved day on a dated day (savedDayProblems)", () => {
  const owner = { ...traveller, excludes: [] };
  const problems = (p: PlaceInput, date: string, startMin: number, durationMin = 45) =>
    savedDayProblems({ date, items: [{ placeId: p.id, startMin, durationMin }], places: new Map([[p.id, p]]), traveller: owner, dayEnd: false })[0];
  const C = copy.plan;

  it("says a stop runs past the date's earlier closing, as that day's hours", () => {
    expect(problems(base, "2027-01-01", 16 * 60 + 30)).toEqual([C.warnings.closesDuringDated("T", "15:50", "17:15")]);
    expect(problems(base, "2027-01-12", 16 * 60 + 30)).toEqual([]);
  });

  it("says a stop starts before the date's later opening, and before a regular opening too", () => {
    expect(problems(box, "2027-01-01", 9 * 60 + 30)).toEqual([C.fit.beforeOpening("10:00", true)]);
    expect(problems(box, "2027-01-12", 9 * 60 + 30)).toEqual([]);
    expect(problems(box, "2027-01-12", 8 * 60 + 30)).toEqual([C.fit.beforeOpening("09:00", false)]);
    expect(C.fit.beforeOpening("10:00", true)).toMatch(/this day/);
  });
});
