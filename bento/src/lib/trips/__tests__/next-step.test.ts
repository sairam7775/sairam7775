import { describe, expect, it } from "vitest";
import { nextStep } from "../next-step";

const base = { hasRoute: true, hasDates: true, plannedDays: 0, daysWaiting: false, allUncovered: false };

describe("nextStep: the one prompt at the top of a plan with a route and no planned days", () => {
  it("asks for dates first when the trip has none: days can't be planned without them", () => {
    expect(nextStep({ ...base, hasDates: false })).toBe("add-dates");
  });

  it("offers to plan the days once there are dates", () => {
    expect(nextStep(base)).toBe("plan-days");
  });

  it("points to a days proposal waiting for an answer instead of asking for another", () => {
    expect(nextStep({ ...base, daysWaiting: true })).toBe("waiting");
  });

  it("offers nothing that can't work when Bento can't plan any city on the route", () => {
    expect(nextStep({ ...base, allUncovered: true })).toBe("not-covered");
    expect(nextStep({ ...base, allUncovered: true, daysWaiting: true })).toBe("not-covered");
  });

  it("says nothing once a day is planned", () => {
    expect(nextStep({ ...base, plannedDays: 1 })).toBeNull();
    expect(nextStep({ ...base, hasDates: false, plannedDays: 2 })).toBeNull();
  });

  it("says nothing before there is a route: the chat's own first steps cover that", () => {
    expect(nextStep({ ...base, hasRoute: false })).toBeNull();
    expect(nextStep({ ...base, hasRoute: false, hasDates: false })).toBeNull();
  });
});
