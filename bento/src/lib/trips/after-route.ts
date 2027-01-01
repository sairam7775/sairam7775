/** What the chat says by itself after a trip's first route is accepted, so
 *  the traveller is carried on to planning their days instead of left
 *  looking for the way (or sent to Bookings, which is a side page):
 *  1. no dates yet: ask for them ("Add dates");
 *  2. one optional question about bookings ("Add a booking" / "Not yet"),
 *     asked once per trip, and never when the trip already has bookings;
 *  3. the places: a short lead into planning the days, with at most three
 *     starters that fill the chat box for the traveller to send; on a route
 *     Bento can't plan anywhere, one closing line that says so instead.
 *
 *  Scripted, in Bento's own words from the copy file: no model call, and
 *  nothing here is stored as a chat message, so the model never reads it as
 *  something it said. Worked out on each render from what the plan page
 *  already read (the chat, the dates, planned days, bookings and the one
 *  stored answer), so it resumes the same after a reload or on another
 *  device. The answer to the bookings question is a row in `gap_dismissals`
 *  under `BOOKINGS_ASKED_KEY`, as the arrival list's ticks and the reminder
 *  offer's "No thanks" are: never a gap, so it changes no count. Pure. */
import { copy } from "@/copy";
import type { Proposal } from "@/lib/bento-man/diff";

export type AfterRouteStep = "dates" | "bookings" | "places" | "uncovered";

/** Where the bookings question's answer ("Add a booking" or "Not yet") is kept. */
export const BOOKINGS_ASKED_KEY = "bookings:asked";

/** The most starters the places step offers. */
const MAX_CHIPS = 3;

type Message = { id: string; role: "user" | "assistant"; proposal: Pick<Proposal, "route" | "days"> | null; status: string | null };

/** The id of the trip's first route, accepted, when it is the last thing in
 *  the chat; null otherwise. A first route is one proposed on no cities
 *  (`before` empty) with no days: a ready-made trip's arrives with its days
 *  planned, so it never counts. Anything said after it ends the flow: the
 *  traveller is talking to Bento Man, and the plan's card still shows the
 *  way. A later route (proposed on another) never restarts it. */
export function firstRouteAt(messages: readonly Message[]): string | null {
  const last = messages[messages.length - 1];
  if (!last || last.role !== "assistant" || last.status !== "accepted") return null;
  const p = last.proposal;
  if (!p?.route || p.route.before.length > 0 || p.days.length > 0) return null;
  return last.id;
}

export interface AfterRouteInput {
  messages: readonly Message[];
  hasDates: boolean;
  /** Days with at least one stop. */
  plannedDays: number;
  bookings: number;
  /** The bookings question was answered (`BOOKINGS_ASKED_KEY` is stored). */
  asked: boolean;
  /** Every city on the route is one Bento can't plan days in yet. */
  allUncovered: boolean;
}

/** Which step the chat is on, or null when it says nothing. Dates come
 *  first (days are planned on real dates; a number of days is fixed once
 *  the dates are), then the one bookings question, then the places. With no
 *  city Bento can plan, the places step is one line saying so. The plan's
 *  card defers to it (`nextStep`'s `flow`). */
export function afterRouteStep(input: AfterRouteInput): AfterRouteStep | null {
  if (!firstRouteAt(input.messages) || input.plannedDays > 0) return null;
  if (!input.hasDates) return "dates";
  if (!input.asked && input.bookings === 0) return "bookings";
  return input.allUncovered ? "uncovered" : "places";
}

/** Whether the chat shows the step: right after the first route, and never
 *  while Bento Man is answering (the traveller has just sent something). */
export function showsAfterRoute(after: Pick<AfterRoute, "afterId"> | null, messages: readonly { id: string }[], busy: boolean): boolean {
  return Boolean(after) && !busy && messages[messages.length - 1]?.id === after!.afterId;
}

/** What a change of step means while the page is open (`prev` undefined: the
 *  page has just arrived, so nothing is said). Any new step is told to a
 *  screen reader; one that follows saved dates also brings the chat back
 *  into view (the phone's sheet was closed to show the dates). */
export function afterRouteMoved(prev: AfterRouteStep | null | undefined, next: AfterRouteStep | null): { announce: boolean; reopen: boolean } | null {
  if (prev === undefined || !next || prev === next) return null;
  return { announce: true, reopen: prev === "dates" };
}

const w = copy.chat.afterRoute;

/** The places step's starters: "Plan my days" first, then the must-sees of
 *  the first two cities on the route they sleep in that Bento can plan. Each
 *  asks something different; none restates what the trip already holds
 *  (plan_days takes only dates, so a starter naming stored interests would
 *  change nothing). Only those words and a city's name go in, as text. */
export function afterRouteChips({ cities }: { cities: readonly { name: string; tier: string; nights: number }[] }): string[] {
  const chips = [copy.chat.examples.days];
  for (const city of cities.filter((c) => c.nights > 0 && c.tier !== "stub").slice(0, MAX_CHIPS - 1)) chips.push(w.chips.mustSees(city.name));
  return chips;
}

export interface AfterRoute {
  /** The first route's message: the flow shows right after it, and only
   *  while it is still the last message on screen. */
  afterId: string;
  step: AfterRouteStep;
  /** The places step's starters; empty on the other steps. */
  chips: string[];
  /** The route's cities, for the closing line on a route Bento can't plan. */
  uncovered: string[];
}

/** What the plan page hands the chat. */
export function afterRoute(input: AfterRouteInput & Parameters<typeof afterRouteChips>[0]): AfterRoute | null {
  const step = afterRouteStep(input);
  const afterId = firstRouteAt(input.messages);
  if (!step || !afterId) return null;
  return { afterId, step, chips: step === "places" ? afterRouteChips(input) : [], uncovered: step === "uncovered" ? input.cities.map((c) => c.name) : [] };
}
