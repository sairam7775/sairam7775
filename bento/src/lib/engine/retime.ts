/** Re-time a day the traveller has rearranged by hand.
 *
 *  Drag, pin, remove are the traveller's own edits and apply at once (§08:
 *  their edits never vanish). What must not go stale is the clock: after
 *  a change, every stop's start, the leg between stops, and whether the
 *  day still fits its budget are recomputed here — by the engine, not by
 *  the UI, and not by a model. No choices are made: the order is the
 *  traveller's, the times follow from it. */
import { hoursOn } from "./hours";
import { DAY_BUDGET_MINUTES, type TravelPace } from "@/lib/types";
import { parseClock } from "./filter";
import { followHop } from "./timed-rides";
import type { PlaceInput, TravelFn, TravelLeg } from "./types";
import { copy } from "@/copy";

export interface RetimeItem {
  placeId: string;
  /** What the traveller calls it, for a stop with no place (a free-text stop). */
  name?: string;
  durationMin: number;
  locked: boolean;
  /** A time the traveller fixed. Only honoured on locked items. */
  startMin: number | null;
  /** A stop Bento doesn't know (a free-text stop, 0036): no hours to keep,
   *  and the legs to and from it are the fallback guess, said as one. */
  unchecked?: boolean;
}

export interface RetimedItem extends RetimeItem {
  startMin: number;
  endMin: number;
  arriveBy: TravelLeg | null;
  /** Fell past the day's budget. */
  over: boolean;
  /** When the day gets there, before any wait for a pinned time or opening. */
  reachedMin: number;
  /** Minutes the day waits for it to open. */
  waitMin: number;
  /** Minutes after its pinned time the day reaches it; 0 when on time. */
  pinShortMin: number;
  /** The visit runs past its closing time. */
  pastClosing: boolean;
}

export interface RetimedDay {
  items: RetimedItem[];
  meals: { kind: "lunch"; startMin: number; endMin: number }[];
  startMin: number;
  endMin: number;
  budgetMin: number;
  activeMin: number;
  /** Minutes past the budget, 0 when it fits. */
  overBy: number;
  warnings: string[];
  /** Of those, the last buses and trains gone by the time they are there. */
  gone: string[];
}

export const FALLBACK_TRAVEL_MIN = 45;
const LUNCH_MIN = 60;
const LUNCH_EARLIEST = 11 * 60 + 30;
const LUNCH_LATEST = 14 * 60;
const clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

export function retimeDay(input: {
  /** "YYYY-MM-DD": the day's date, for a place's hours on it (0046). */
  date: string;
  items: RetimeItem[];
  places: Map<string, PlaceInput>;
  travel: TravelFn;
  pace: TravelPace;
  dayStartMin: number;
  /** A travel day's move, in minutes (`dayStats` takes the same). */
  moveMin?: number;
}): RetimedDay {
  // A travel day's move comes out of the day's time, as the box measures it.
  const budgetMin = Math.max(0, DAY_BUDGET_MINUTES[input.pace] - (input.moveMin ?? 0));
  const warnings: string[] = [];
  const gone: string[] = [];
  const out: RetimedItem[] = [];
  let clockMin = input.dayStartMin;
  let activeMin = 0;
  let prev: PlaceInput | null = null;
  let lunchDone = false;
  let afterUnchecked = false;
  const meals: RetimedDay["meals"] = [];

  for (const it of input.items) {
    const stored = it.unchecked ? undefined : input.places.get(it.placeId);
    const place = stored && hoursOn(stored, input.date);
    let leg: TravelLeg | null = null;
    // To or from a stop Bento doesn't know, the leg is a guess, and stored
    // as one so the box says so and the day's sums count it.
    const guessed = out.length > 0 && (it.unchecked || afterUnchecked);
    if (guessed) leg = uncheckedLeg();
    else if (prev && place) {
      leg = input.travel(prev, place);
      if (!leg) warnings.push(copy.plan.warnings.noRouteAssumed(prev.name, place.name, FALLBACK_TRAVEL_MIN));
    }
    const travelMin = guessed || prev ? (leg?.minutes ?? FALLBACK_TRAVEL_MIN) : 0;
    // A bus few a day is waited for.
    const plain = leg;
    const reach = (from: number) => (plain ? followHop(from, plain, input.date).reachMin : from + travelMin);
    let start = reach(clockMin);

    // Lunch goes in the first gap it fits, before the stop that would
    // otherwise start after the window closes.
    if (!lunchDone && start >= LUNCH_EARLIEST && start <= LUNCH_LATEST + LUNCH_MIN) {
      const lunchStart = Math.max(clockMin, LUNCH_EARLIEST);
      meals.push({ kind: "lunch", startMin: lunchStart, endMin: lunchStart + LUNCH_MIN });
      start = Math.max(start, reach(lunchStart + LUNCH_MIN));
      lunchDone = true;
    }

    const reachedMin = start;
    // Said for when they really leave: after lunch, if that came first.
    if (leg) {
      const left = meals.length && meals[meals.length - 1].startMin >= clockMin ? meals[meals.length - 1].endMin : clockMin;
      const hop = followHop(left, leg, input.date);
      warnings.push(...hop.gone);
      gone.push(...hop.gone);
      leg = hop.leg;
    }
    let pinShortMin = 0;
    let waitMin = 0;
    if (it.locked && it.startMin != null) {
      if (it.startMin < start) {
        pinShortMin = start - it.startMin;
        warnings.push(copy.plan.warnings.pinnedShort(place?.name ?? it.placeId, clock(it.startMin), clock(start - travelMin), start - it.startMin));
      }
      start = Math.max(start, it.startMin);
    }

    if (place?.opensAt) {
      const opens = parseClock(place.opensAt);
      if (opens != null && start < opens) {
        warnings.push(copy.plan.warnings.opensWait(place.name, place.opensAt!, opens - start));
        waitMin = opens - start;
        start = opens;
      }
    }
    const end = start + it.durationMin;
    let pastClosing = false;
    if (place?.closesAt) {
      const closes = parseClock(place.closesAt);
      if (closes != null && end > closes) {
        pastClosing = true;
        warnings.push(place.hoursOnDate === input.date
          ? copy.plan.warnings.closesDuringDated(place.name, place.closesAt!, clock(end))
          : copy.plan.warnings.closesDuring(place.name, place.closesAt!, clock(end)));
      }
    }

    activeMin += travelMin + it.durationMin;
    out.push({ ...it, startMin: start, endMin: end, arriveBy: leg, over: activeMin > budgetMin, reachedMin, waitMin, pinShortMin, pastClosing });
    clockMin = end;
    prev = place ?? prev;
    afterUnchecked = Boolean(it.unchecked);
  }

  // A day that runs past the window without a gap still eats: lunch goes
  // after the stop that spanned it.
  if (!lunchDone && clockMin >= LUNCH_EARLIEST) {
    meals.push({ kind: "lunch", startMin: clockMin, endMin: clockMin + LUNCH_MIN });
    clockMin += LUNCH_MIN;
  }

  const overBy = Math.max(0, activeMin - budgetMin);
  if (overBy) warnings.push(copy.plan.warnings.overDay(`${Math.floor(overBy / 60) ? `${Math.floor(overBy / 60)}h ` : ""}${overBy % 60}m`, budgetMin / 60));

  return {
    items: out,
    meals,
    startMin: input.dayStartMin,
    endMin: clockMin,
    budgetMin,
    activeMin,
    overBy,
    warnings,
    gone,
  };
}

/** The leg to or from a stop Bento doesn't know: the fallback, said as a guess. */
export function uncheckedLeg(): TravelLeg {
  return {
    mode: "estimate",
    minutes: FALLBACK_TRAVEL_MIN,
    fareJpy: 0,
    fareKind: "estimate",
    detail: copy.plan.warnings.uncheckedLeg(FALLBACK_TRAVEL_MIN),
    lines: [],
  };
}
