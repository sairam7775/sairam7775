/** The one prompt at the top of a plan that has a route and no planned day:
 *  what to do next, so accepting a route never leaves the traveller looking
 *  for the way on. Days are planned on dates, so dates come first. */
export type NextStep = "add-dates" | "plan-days";

/** The `?ask=` key that fills the chat box with "Plan my days" without
 *  JavaScript (the card's link, read by the plan page). */
export const PLAN_DAYS_ASK = "plan-days";

export function nextStep({ hasRoute, hasDates, plannedDays }: { hasRoute: boolean; hasDates: boolean; plannedDays: number }): NextStep | null {
  if (!hasRoute || plannedDays > 0) return null;
  return hasDates ? "plan-days" : "add-dates";
}
