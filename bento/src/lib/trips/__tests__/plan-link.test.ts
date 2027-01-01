import { describe, expect, it } from "vitest";
import { planLinkAfterAccept } from "../plan-link";

const TRIP = "11111111-1111-4111-8111-111111111111";
const day = (date: string) => ({ date }) as never;
const route = { kind: "route" } as never;

describe("planLinkAfterAccept: where 'See it on your plan' goes after accepting on Bookings", () => {
  it("opens the earliest day a proposal planned", () => {
    expect(planLinkAfterAccept(TRIP, { route: undefined, days: [day("2027-04-12"), day("2027-04-10")] })).toBe(`/trips/${TRIP}?day=2027-04-10`);
  });

  it("opens the plan for a route with no days", () => {
    expect(planLinkAfterAccept(TRIP, { route, days: [] })).toBe(`/trips/${TRIP}`);
  });

  it("offers nothing when neither the days nor the route changed", () => {
    expect(planLinkAfterAccept(TRIP, { route: undefined, days: [] })).toBeNull();
  });
});
