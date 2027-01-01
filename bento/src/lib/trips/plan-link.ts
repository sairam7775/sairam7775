import type { Proposal } from "@/lib/bento-man/diff";

/** Where "See it on your plan" goes after a proposal is accepted on
 *  Bookings: the earliest day it planned, else the plan for a new route;
 *  nothing when neither the days nor the route changed. */
export function planLinkAfterAccept(tripId: string, p: Pick<Proposal, "route" | "days">): string | null {
  const first = p.days.map((d) => d.date).sort()[0];
  if (first) return `/trips/${tripId}?day=${first}`;
  return p.route ? `/trips/${tripId}` : null;
}
