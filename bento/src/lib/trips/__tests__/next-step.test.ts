import { describe, expect, it } from "vitest";
import { nextStep } from "../next-step";

describe("nextStep: the one prompt at the top of a plan with a route and no planned days", () => {
  it("asks for dates first when the trip has none: days can't be planned without them", () => {
    expect(nextStep({ hasRoute: true, hasDates: false, plannedDays: 0 })).toBe("add-dates");
  });

  it("offers to plan the days once there are dates", () => {
    expect(nextStep({ hasRoute: true, hasDates: true, plannedDays: 0 })).toBe("plan-days");
  });

  it("says nothing once a day is planned", () => {
    expect(nextStep({ hasRoute: true, hasDates: true, plannedDays: 1 })).toBeNull();
    expect(nextStep({ hasRoute: true, hasDates: false, plannedDays: 2 })).toBeNull();
  });

  it("says nothing before there is a route: the chat's own first steps cover that", () => {
    expect(nextStep({ hasRoute: false, hasDates: true, plannedDays: 0 })).toBeNull();
    expect(nextStep({ hasRoute: false, hasDates: false, plannedDays: 0 })).toBeNull();
  });
});
