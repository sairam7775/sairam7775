/** Time or money, or whether to fly, once the traveller has picked
 *  (engine/cheaper.ts, `RideChoice`): what
 *  the trip then holds, what the card says, and the day re-timed for the
 *  picked way. A pick never moves a saved time by itself (the owner's
 *  rule, 18 December 2026): the day is re-timed only when they ask. */
import { copy } from "@/copy";
import { ridePick, type WayName } from "@/lib/engine/cheaper";
import { retimeDay } from "@/lib/engine/retime";
import { usualDayStart } from "@/lib/engine/schedule";
import { travelFromGraph } from "@/lib/engine/travel";
import { closedRideLine, followRides } from "@/lib/engine/timed-rides";
import { arrivalMin, cannotGo, EARLIEST_SET_OUT_MIN, earlyMove, lateMove, longWait, missedLine, missedRide, toFive, unconfirmedRides } from "@/lib/engine/travel-day";
import type { TravelMove } from "@/lib/engine/types";
import { clock } from "@/lib/bento-man/diff-text";
import type { ItemRow, TripState, TripStore } from "@/lib/bento-man/store";
import { tripMoves } from "@/lib/bento-man/trip-view";
import { retimedRows, retimeItems } from "./swap-days";

const DAY_MIN = 24 * 60;

/** As many picks as the database keeps (0044). A trip has far fewer
 *  journeys; the oldest are of ones its route no longer has. */
const MAX_PICKS = 60;

/** The trip's picks with one journey set to one way, the newest last. One
 *  pick a journey, whichever choice it was from. */
export function withRide(picks: string[], from: string, to: string, way: WayName): string[] {
  const own = (["fastest", "cheaper", "flight", "ground"] as const).map((w) => ridePick(from, to, w));
  return [...picks.filter((p) => !own.includes(p)), ridePick(from, to, way)].slice(-MAX_PICKS);
}

export interface RideRetime {
  /** The day's stops as re-timing would save them; a pin keeps its time. */
  rows: ItemRow[];
  /** When its first stop would really start, whatever time a pin there keeps. */
  startMin: number;
  /** Whether any stop's time would change. */
  changes: boolean;
  /** Some stop would start after midnight: a day's times can't be saved so. */
  pastMidnight: boolean;
  /** Pinned stops the day can't reach in time, starting from the arrival. */
  late: { name: string; pinned: number; reached: number;
    /** The planner's hour for lunch comes before it. */
    lunch: boolean }[];
}

/** A travel day timed again from when the traveller gets there by the train
 *  the trip now takes. Null with no move that day or nothing planned. */
export async function rideRetime(store: Pick<TripStore, "cities" | "graph" | "places">, state: TripState, date: string): Promise<RideRetime | null> {
  const day = state.days.find((d) => d.date === date);
  if (!day?.cityId || !day.items.length) return null;
  const move = (await tripMoves(store, state)).get(date);
  if (!move) return null;
  const [graph, list] = await Promise.all([store.graph(), store.places(day.cityId)]);
  const places = new Map(list.map((p) => [p.id, p]));
  const items = [...day.items].sort((a, b) => a.sortOrder - b.sortOrder);
  const { items: timed, meals } = retimeDay({
    date,
    items: retimeItems(items, places),
    places,
    travel: travelFromGraph(graph, { mobility: state.prefs.mobility }),
    pace: state.prefs.pace,
    dayStartMin: arrivalMin(usualDayStart(state.prefs.crowdTolerance), move),
    moveMin: move.minutes,
  });
  const rows = retimedRows(items, timed);
  return {
    rows,
    startMin: timed[0].startMin,
    changes: rows.some((r, i) => r.startMin !== items[i].startMin),
    pastMidnight: rows.some((r) => (r.startMin ?? 0) >= DAY_MIN),
    late: timed.flatMap((t, i) => (t.pinShortMin > 0 ? [{ name: items[i].name, pinned: items[i].startMin!, reached: t.reachedMin, lunch: meals.some((m) => m.startMin < t.reachedMin) }] : [])),
  };
}

/** A time in round fives, or to the minute where rounding would put it at
 *  or before the one it comes after. */
const shownAfter = (min: number, after: number) => (toFive(min) > after ? toFive(min) : min);

/** What the travel card says about the picked way, and whether it offers to
 *  re-time the day. On every visit: the stops the slower way gets there too
 *  late for, and the pins the day would then miss, or only that it arrives
 *  after midnight. After a pick (the address
 *  carries only a key, never words): the offer, where the day could start at
 *  another time. After re-timing: when the day now starts, unless the train
 *  was changed elsewhere meanwhile; then the offer again. */
export function rideNotes(input: {
  note: unknown;
  /** The day goes the slower of two ways (`slowerPicked`). */
  slower: boolean;
  items: { name: string; startMin: number | null }[];
  move: TravelMove | null;
  usualStart: number;
  /** Null when it couldn't be worked out: then nothing is offered. */
  plan: RideRetime | null;
}): { lines: string[]; retime: boolean } {
  const t = copy.trip.travelDay.choice;
  const lines: string[] = [];
  if (!input.move) return { lines, retime: false };
  const timed = input.items.filter((i): i is { name: string; startMin: number } => i.startMin != null);
  const first = timed.length ? Math.min(...timed.map((i) => i.startMin)) : null;
  const starts = input.plan?.startMin ?? first;
  if (input.note === "ride-retimed" && starts != null && !input.plan?.changes) lines.push(t.nowStarts(clock(toFive(starts))));
  const missed = new Set<string>();
  const there = arrivalMin(input.usualStart, input.move);
  // A flight or a boat that has gone; or, with nothing to choose, only a
  // way that arrives after midnight.
  const late = input.move.closed || input.move.closedAfter || missedRide(input.usualStart, input.move) || !input.slower ? lateMove(input.usualStart, input.move) : null;
  // The ride there, timed by times not published for the date.
  const unsure = unconfirmedRides(input.move, "before");
  if (late) return { lines: [...lines, late, ...unsure], retime: false };
  const early = earlyMove(input.usualStart, input.move);
  if (early) lines.push(early);
  const wait = longWait(input.usualStart, input.move);
  if (wait) lines.push(wait);
  lines.push(...unsure);
  // Stops kept before a wait's late arrival (an edit doesn't move them past
  // midnight for it).
  if (!input.slower && input.move.timed && first != null && toFive(first) < toFive(there)) {
    const w = copy.plan.warnings;
    lines.push((input.move.dayTrip ? w.beforeDayTripArrival : w.beforeArrival)(clock(first), clock(toFive(there))));
  }
  if (input.slower && toFive(there) >= DAY_MIN) return { lines: [...lines, t.afterMidnight(clock(input.usualStart), input.items.length > 0)], retime: false };
  if (input.slower) {
    for (const i of timed) {
      if (i.startMin >= there) continue;
      missed.add(i.name);
      lines.push(t.tooEarly(i.name, clock(i.startMin), clock(shownAfter(there, i.startMin)), clock(input.usualStart)));
    }
    for (const p of input.plan?.late ?? []) if (!missed.has(p.name)) lines.push(t.pinLate(p.name, clock(p.pinned), clock(shownAfter(p.reached, p.pinned)), p.lunch));
  }
  const couldMove = input.note === "ride-retimed" || (input.note === "ride-changed" && first !== input.plan?.startMin);
  return { lines, retime: Boolean(input.plan?.changes && !input.plan.pastMidnight && (missed.size || couldMove)) };
}

/** What a saved day says above its stops when its ride there, or a day trip's
 *  ride back, is shut for the season. A day trip has no travel card to say it
 *  on; where there is one (`card`), `rideNotes` does. */
export const closedDayLine = (move: TravelMove | null, card: boolean): string | null =>
  !card && move && cannotGo(move) ? closedRideLine((move.closed ?? move.closedAfter)!) : null;

/** What the card of a ride on, after the day's stops, says when it arrives
 *  after midnight, whichever way it goes: leaving after the last stop, or at
 *  the usual start (or once they are there) with nothing planned. Or that a
 *  flight or a boat on the way has gone by then. The ride's minutes are the
 *  move's after the day (`beforeMin` is the part before it), its allowance
 *  included. Null when there is nothing to say, or the train is a guess. */
export function onwardNote(input: {
  /** How many minutes quicker the other way is, when the day goes the slower
   *  of two; null otherwise. */
  fasterBy: number | null;
  items: { name: string; startMin: number | null; durationMin: number | null }[];
  move: TravelMove | null;
  usualStart: number;
}): string | null {
  const { move } = input;
  if (!move || move.dayTrip) return null;
  if (move.closedAfter) return closedRideLine(move.closedAfter);
  if (move.guessed) return null;
  const rideMin = move.minutes - (move.beforeMin ?? move.minutes);
  if (rideMin <= 0) return null;
  const t = copy.trip.travelDay.choice;
  const ends = input.items.flatMap((i) => (i.startMin == null ? [] : [{ name: i.name, end: i.startMin + (i.durationMin ?? 0) }]));
  const last = ends.length ? ends.reduce((a, b) => (b.end > a.end ? b : a)) : null;
  // Nothing timed: from when they are in the day's city.
  const leave = last?.end ?? arrivalMin(input.usualStart, move);
  // The ride there is after midnight itself: its own card says so.
  if (!last && leave >= DAY_MIN) return null;
  const early = last ? null : earlyMove(input.usualStart, move);
  // A ride on timed by times not published for the date says so too, as
  // sentences: after one that ends with a full stop, each its own.
  const said = (line: string) => {
    const unsure = unconfirmedRides(move, "after");
    return line.endsWith(".") ? [line, ...unsure.map((u) => `${u}.`)].join(" ") : [line, ...unsure].join(". ");
  };
  if (early) return said(early);
  const { waitMin, missed } = followRides(leave, move.timedAfter);
  if (missed) return said(missedLine(missed, toFive(leave), move.beforeMin === 0 ? EARLIEST_SET_OUT_MIN : arrivalMin(input.usualStart, move)));
  const there = leave + rideMin + waitMin;
  if (toFive(there) < DAY_MIN) return null;
  const faster = input.fasterBy != null && toFive(there - input.fasterBy) < DAY_MIN;
  return said(last ? t.onwardAfterMidnight(last.name, clock(toFive(leave)), faster) : t.onwardEmptyAfterMidnight(clock(toFive(leave)), faster));
}
