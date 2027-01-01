/** The one prompt at the top of a plan that has a route and no planned day:
 *  what to do next, so accepting a route never leaves the traveller looking
 *  for the way on. Worked out from what the page already read, never by
 *  asking the model. Days are planned on dates, so dates come first; a
 *  route Bento can't plan anywhere gets no button that can't work; days
 *  already waiting for an answer are pointed to, not asked for again. */
import type { AfterRouteStep } from "./after-route";

export type NextStep = "add-dates" | "plan-days" | "waiting" | "not-covered" | "chat-bookings" | "chat-places";

/** The `?ask=` key that fills the chat box with "Plan my days" without
 *  JavaScript (the card's link, read by the plan page). */
export const PLAN_DAYS_ASK = "plan-days";

export function nextStep({ hasRoute, hasDates, plannedDays, daysWaiting, allUncovered, flow = null }: {
  hasRoute: boolean;
  hasDates: boolean;
  plannedDays: number;
  /** A proposal with days is waiting for Accept or Reject. */
  daysWaiting: boolean;
  /** Every city on the route is one Bento can't plan days in yet ("stub"). */
  allUncovered: boolean;
  /** The chat's own step after a first route (`lib/trips/after-route.ts`):
   *  while it asks about bookings or offers the places, the card defers to
   *  it ("Continue with Bento Man", never a second prompt of its own). */
  flow?: AfterRouteStep | null;
}): NextStep | null {
  if (!hasRoute || plannedDays > 0) return null;
  if (flow === "bookings") return "chat-bookings";
  if (flow === "places") return "chat-places";
  if (!hasDates) return "add-dates";
  if (allUncovered) return "not-covered";
  return daysWaiting ? "waiting" : "plan-days";
}
