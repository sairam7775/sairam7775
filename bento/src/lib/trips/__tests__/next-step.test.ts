import { describe, expect, it } from "vitest";
import { nextAfterAccept, nextStep } from "../next-step";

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

describe("nextAfterAccept: the next step inside the chat, under a first route just accepted", () => {
  it("repeats the card's plan-days or add-dates on the plan", () => {
    expect(nextAfterAccept({ firstRoute: true, onBookings: false, step: "plan-days" })).toBe("plan-days");
    expect(nextAfterAccept({ firstRoute: true, onBookings: false, step: "add-dates" })).toBe("add-dates");
  });
  it("offers nothing for a later proposal, on Bookings (it links to the plan), or without a step that works", () => {
    expect(nextAfterAccept({ firstRoute: false, onBookings: false, step: "plan-days" })).toBeNull();
    expect(nextAfterAccept({ firstRoute: true, onBookings: true, step: "plan-days" })).toBeNull();
    for (const step of ["waiting", "not-covered", null] as const) expect(nextAfterAccept({ firstRoute: true, onBookings: false, step })).toBeNull();
  });
});
