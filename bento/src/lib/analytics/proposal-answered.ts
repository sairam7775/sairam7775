import { track } from "./client";
import type { Proposal } from "@/lib/bento-man/diff";

export interface ProposalAnswered {
  answer: "accepted" | "rejected";
  proposal_id: string;
  route: boolean;
  dates: boolean;
  days: number;
  verdict: string | null;
}

/** The proposal card reports each answer through one recorder, which sends
 *  it once per page session, however often the card is drawn again. */
export function answeredRecorder(send: (event: string, props: Record<string, string | number | boolean | null>) => void) {
  const sent = new Set<string>();
  return (p: ProposalAnswered) => {
    const key = `${p.proposal_id}:${p.answer}`;
    if (sent.has(key)) return;
    sent.add(key);
    send("proposal_answered", { ...p });
  };
}

export const recordProposalAnswered = answeredRecorder(track);

/** A trip's first route: proposed when the trip had no cities. Accepting it
 *  leaves the traveller where they are (the plan, normally), counted as
 *  `first_route_accepted`. A route proposed on another route is set aside
 *  if that changed meanwhile, so an empty `before` is still true at Accept. */
export function isFirstRoute(p: Pick<Proposal, "route">): boolean {
  return Boolean(p.route && p.route.before.length === 0);
}

/** What the proposal card sends when it turns answered (from `prev` to
 *  `status`, the server having applied it): the answer, and for an accepted
 *  first route where that left the traveller. Nothing for a card drawn
 *  already answered. */
export function answerEvents(messageId: string, prev: string, status: string, p: Pick<Proposal, "route" | "dates" | "days">, onBookings: boolean): [string, Record<string, string | number | boolean | null>][] {
  if (prev !== "proposed" || (status !== "accepted" && status !== "rejected")) return [];
  const answered: ProposalAnswered = { answer: status, proposal_id: messageId, route: Boolean(p.route), dates: Boolean(p.dates), days: p.days.length, verdict: p.route?.verdict ?? null };
  const events: [string, Record<string, string | number | boolean | null>][] = [["proposal_answered", { ...answered }]];
  if (status === "accepted" && isFirstRoute(p)) events.push(["first_route_accepted", { page: onBookings ? "bookings" : "plan" }]);
  return events;
}
