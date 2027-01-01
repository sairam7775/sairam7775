/** The one prompt at the top of a plan that has a route and no planned day:
 *  what to do next, so accepting a route never leaves the traveller looking
 *  for the way on. Worked out from what the page already read, never by
 *  asking the model. Days are planned on dates, so dates come first; a
 *  route Bento can't plan anywhere gets no button that can't work; days
 *  already waiting for an answer are pointed to, not asked for again. */
export type NextStep = "add-dates" | "plan-days" | "waiting" | "not-covered";

/** The `?ask=` key that fills the chat box with "Plan my days" without
 *  JavaScript (the card's link, read by the plan page). */
export const PLAN_DAYS_ASK = "plan-days";

export function nextStep({ hasRoute, hasDates, plannedDays, daysWaiting, allUncovered }: {
  hasRoute: boolean;
  hasDates: boolean;
  plannedDays: number;
  /** A proposal with days is waiting for Accept or Reject. */
  daysWaiting: boolean;
  /** Every city on the route is one Bento can't plan days in yet ("stub"). */
  allUncovered: boolean;
}): NextStep | null {
  if (!hasRoute || plannedDays > 0) return null;
  if (!hasDates) return "add-dates";
  if (allUncovered) return "not-covered";
  return daysWaiting ? "waiting" : "plan-days";
}

/** The same step inside the chat, under a first route just accepted: on a
 *  phone the chat's sheet covers the card on the page. Only the two steps
 *  with a button; on Bookings the note links to the plan instead. */
export function nextAfterAccept({ firstRoute, onBookings, step }: { firstRoute: boolean; onBookings: boolean; step: NextStep | null }): "plan-days" | "add-dates" | null {
  if (!firstRoute || onBookings) return null;
  return step === "plan-days" || step === "add-dates" ? step : null;
}
