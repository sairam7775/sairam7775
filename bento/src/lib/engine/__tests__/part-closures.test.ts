/** Part closures (0055): a named part of a place shut on given dates while
 *  the place is open. The traveller is warned on that day; the planner and
 *  everything Bento Man reads are unchanged. */
import { describe, expect, it } from "vitest";
import { copy } from "@/copy";
import { partsShutOn } from "../closures";
import { hardFilter } from "../filter";
import { savedDayProblems } from "../fit";
import { planDay } from "../schedule";
import type { PlaceInput, TravelFn } from "../types";

const castle: PlaceInput = {
  id: "c", cityId: "test-city", name: "Castle", category: "castle", interestTags: ["history"], energy: 0.3, crowdLevel: 0.3,
  discovery: 0.5, signature: 0.9, physicalDemand: null, durationTasteMin: 60, durationTypicalMin: 60,
  durationFullMin: 60, bestWindow: [], skipIf: [], worthItIf: [], costJpy: 0, bookingReq: "none",
  bookingLeadDays: null, opensAt: "08:45", closesAt: "17:00", closedWeekdays: [], closedDates: ["2027-01-20"], conflictsWith: [],
  pairsWith: [], verificationStatus: "verified", coverageTier: "deep", nearestStation: "s", stationWalkMin: 0,
  partClosures: [
    { part: "Ninomaru Palace", dates: ["2027-01-19", "2027-01-20", "2027-01-26"] },
    { part: "Honmaru Palace", dates: ["2027-01-18", "2027-01-19"] },
  ],
};
const traveller = { pace: "standard" as const, interestTags: [], energy: 0.5, crowdTolerance: 0.6, discovery: 0.5, excludes: [], mobility: [], budgetBand: null };
const problems = (p: PlaceInput, date: string) =>
  savedDayProblems({ date, items: [{ placeId: p.id, startMin: 10 * 60, durationMin: 60 }], places: new Map([[p.id, p]]), traveller, dayEnd: false })[0];
const plain: PlaceInput = { ...castle, partClosures: undefined };

describe("partsShutOn", () => {
  it("names the parts shut on the date, in the place's order", () => {
    expect(partsShutOn(castle, "2027-01-19")).toEqual(["Ninomaru Palace", "Honmaru Palace"]);
    expect(partsShutOn(castle, "2027-01-26")).toEqual(["Ninomaru Palace"]);
    expect(partsShutOn(castle, "2027-01-25")).toEqual([]);
    expect(partsShutOn(plain, "2027-01-19")).toEqual([]);
  });
});

describe("a saved stop on a day part of the place is shut (savedDayProblems)", () => {
  it("says so on that date, and not the day before or after", () => {
    expect(problems(castle, "2027-01-26")).toEqual([copy.plan.fit.partsShut(["Ninomaru Palace"])]);
    expect(problems(castle, "2027-01-25")).toEqual([]);
    expect(problems(castle, "2027-01-27")).toEqual([]);
  });

  it("names every part shut that day in one line", () => {
    expect(problems(castle, "2027-01-19")).toEqual([copy.plan.fit.partsShut(["Ninomaru Palace", "Honmaru Palace"])]);
    expect(copy.plan.fit.partsShut(["Ninomaru Palace", "Honmaru Palace"])).toBe("open, but its Ninomaru Palace and Honmaru Palace are shut that day");
    expect(copy.plan.fit.partsShut(["Ninomaru Palace"])).toBe("open, but its Ninomaru Palace is shut that day");
  });

  it("says only that it's closed when the whole place is shut that day", () => {
    expect(problems(castle, "2027-01-20")).toEqual([copy.plan.leftOut.closedDate]);
  });

  it("says nothing of its parts on a day the place is closed, whatever else is off", () => {
    expect(problems({ ...castle, coverageTier: "stub" }, "2027-01-20")).toEqual([copy.plan.leftOut.notCovered]);
    expect(problems({ ...castle, closedWeekdays: [2] }, "2027-01-26")).toEqual([copy.plan.leftOut.closed("Tuesday")]);
    expect(problems({ ...castle, closedYearly: ["01-26"] }, "2027-01-26")).toHaveLength(1);
  });

  it("still warns when the stop is off for a reason of the traveller's own", () => {
    const ticket = { ...castle, bookingReq: "required" as const };
    expect(problems(ticket, "2027-01-26")).toEqual([copy.plan.leftOut.needsTicket(null), copy.plan.fit.partsShut(["Ninomaru Palace"])]);
  });

  it("says nothing for a place without any", () => {
    expect(problems(plain, "2027-01-19")).toEqual([]);
  });
});

// The planner and Bento Man never read it: the same choices and the same
// "left out" reasons with or without it.
describe("the planner", () => {
  const tenMinutes: TravelFn = () => ({ mode: "walk", minutes: 10, fareJpy: 0, fareKind: "exact", detail: "", lines: [] });
  const plan = (p: PlaceInput, date: string) => planDay({ date, cityId: "test-city", places: [p], traveller, travel: tenMinutes, dayStartMin: 9 * 60 });
  const ctx = (date: string) => ({ date, weekday: new Date(`${date}T00:00:00Z`).getUTCDay(), bookedPlaceIds: new Set<string>(), usedPlaceIds: new Set<string>() });

  it.each(["2027-01-19", "2027-01-20", "2027-01-26"])("chooses and leaves out the same on %s", (date) => {
    expect(hardFilter(castle, traveller, ctx(date))).toEqual(hardFilter(plain, traveller, ctx(date)));
    expect(JSON.stringify(plan(castle, date))).toBe(JSON.stringify(plan(plain, date)));
  });
});
