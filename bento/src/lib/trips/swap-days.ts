/** Swapping two days' plans ("Swap with another day", or a held day tab
 *  dropped on another). Pure: the trip's dates, route, days, places,
 *  trains and bookings in; both plans re-timed for their new dates, and
 *  the sheet's sentences, out. No network, no model.
 *
 *  The route never changes. Each date keeps its bed (the stay whose dates
 *  hold it, as `allocateDates` lays the route out) and its move (a travel
 *  day stays a travel day, `travelDayOrigins`). Only the two dates' plans,
 *  the day's city and its stops, trade places:
 *
 *  - Same city: each stop is re-timed for its new date (`retimeDay`), and
 *    the date's rules are checked again by `savedDayProblems` (closed that
 *    weekday, date or every year, many shops closed, a ticket held that
 *    day, a hike's daylight, an evening place, the day's end).
 *  - Another city: the plan becomes a day trip from that date's bed. The
 *    train there and back (`trainMinutes`, the route legs' own figure) is
 *    taken out of the day like a travel day's move, and the day starts after
 *    the train there. Unknown train: said, and nothing counted.
 *  - Onto a travel day: the move comes out of the day, as the box measures
 *    it, so a whole day's plan usually runs over, by a figure it says.
 *
 *  Nothing new is decided here: the rules and their words are the
 *  planner's. The sentences say why each day is where it is (a travel day,
 *  a day trip, a pin, an evening stop, a booking, a stop's rule on the
 *  other date) and what the move does to it. Bookings are never changed: a
 *  ticket for a stop that would move, or a booking planned into a day whose
 *  plan would move, is listed so the traveller can double check. */
import { arrivalFloor } from "@/lib/engine/booked-arrival";
import type { BookedArrival } from "@/lib/engine/types";
import { hoursOn } from "@/lib/engine/hours";
import { copy } from "@/copy";
import { savedDayProblems } from "@/lib/engine/fit";
import { retimeDay, type RetimedItem, type RetimeItem } from "@/lib/engine/retime";
import { allocateDates, beforeHubMin, FIRST_ARRIVAL_MIN, type RouteCityInput } from "@/lib/engine/route";
import { eveningFrom } from "@/lib/engine/schedule";
import { closedRideLine, type ClosedRide, type TimedRide } from "@/lib/engine/timed-rides";
import { dayTravel, lateMove, leaveByMin, toFive, savedDayStart, type TrainMinutes } from "@/lib/engine/travel-day";
import type { PlaceInput, TravelFn, TravellerInput } from "@/lib/engine/types";
import { leavesFrom } from "@/lib/engine/walk-ends";
import { bookedPlaceIds, bookingHoldsPlace, type TicketLike } from "@/lib/vault/match";
import { DAY_BUDGET_MINUTES } from "@/lib/types";
import { isCustomStop } from "@/lib/bento-man/custom-stop";
import type { ItemRow } from "@/lib/bento-man/store";

const s = copy.day.swap;
const dur = copy.time.duration;
const clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
/** As `shift.ts` writes a date. */
export const swapDateWord = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString(copy.locale, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** Trains there and back taking more than this share of the day's time
 *  (the pace's `DAY_BUDGET_MINUTES`) is too long for a day trip: half an
 *  8-hour day is four hours on trains. A planning line, not a rule the
 *  swap enforces; the traveller decides. */
export const DAY_TRIP_MAX_SHARE = 0.5;

/** Bookings about the route, not a day's plan: a stay, a flight, a train.
 *  The route doesn't change, so they never tie a day to its date. */
const ROUTE_KINDS = new Set(["accommodation", "flight", "transport"]);

export interface SwapBooking extends TicketLike {
  id: string;
  /** The booked time, wall-clock at the place stored as if UTC. */
  startsAt: string | null;
  startTimeKnown: boolean;
  plannedOn: string | null;
}

export interface SwapDayInput {
  date: string;
  cityId: string | null;
  items: ItemRow[];
}

export interface SwapInput {
  a: string;
  b: string;
  trip: { startDate: string | null; endDate: string | null };
  /** The accepted route, in travel order. */
  route: RouteCityInput[];
  /** The trip's saved days (others are ignored). */
  days: SwapDayInput[];
  /** Every place the two plans' stops refer to. */
  places: Map<string, PlaceInput>;
  traveller: TravellerInput;
  usualStartMin: number;
  travel: TravelFn;
  /** Hub-to-hub train minutes between two cities, or null (`cityTrainMinutes`). */
  trainMinutes: TrainMinutes;
  bookings: SwapBooking[];
  cityName: (cityId: string) => string;
  /** The first day's booked arrival (`firstDayArrivals`): a plan moved onto
   *  it with a stop before it says so. */
  arrival?: (date: string) => BookedArrival | undefined;
}

export interface SwapSide {
  /** The plan's date now, and the date it moves to. */
  from: string;
  to: string;
  /** The day's city on `from` now (the saved day's, else the route's). */
  fromCityId: string;
  /** The plan's city on its new date. */
  cityId: string;
  /** Its stops, re-timed for the new date. */
  items: ItemRow[];
  /** Why it is on `from`. */
  why: string[];
  /** What moving to `to` does to it. */
  after: string[];
  dayTrip: { from: string; thereMin: number | null; backMin: number | null } | null;
  tooFar: boolean;
  /** The time the new date leaves for the plan, and how far over it runs. */
  budgetMin: number;
  overBy: number;
  /** A ride of its travel is shut for the season on `to`. */
  shut?: true;
}

export interface SwapPlan {
  /** [the first date's plan moved to the second, the second's moved to the first] */
  sides: [SwapSide, SwapSide];
  /** Nothing ties either day to its date. */
  free: boolean;
  /** Bookings to double check: a swap never changes them. */
  bookings: string[];
}

export type SwapRefusal = { error: "same" | "not-a-day" | "nothing" | "midnight" };

interface DayContext {
  bed: string;
  /** Where the traveller slept the night before a travel day. */
  origin: string | null;
  /** The day starts after this many minutes of travel. */
  pushMin: number;
  /** Minutes of travel taken out of the day's time, before and after. */
  outMin: number;
  /** The last ride out, when they leave that day. */
  leaveByMin?: number;
  /** The rides there, and on, that can't be taken at any hour. */
  timed: TimedRide[];
  timedAfter: TimedRide[];
  closed?: ClosedRide;
  closedAfter?: ClosedRide;
  dayTrip: SwapSide["dayTrip"];
  /** A travel day's train was guessed. */
  guessed: boolean;
  /** A travel day spent in a third city, between the two stays. */
  via: boolean;
}

export function planSwap(input: SwapInput): SwapPlan | SwapRefusal {
  const { a, b, trip, route } = input;
  if (a === b) return { error: "same" };
  const beds = new Map<string, string>();
  for (const c of allocateDates(trip.startDate, route, trip.endDate)) for (const d of c.dates) beds.set(d, c.cityId);
  const inTrip = (d: string) => beds.has(d) && (!trip.startDate || d >= trip.startDate) && (!trip.endDate || d <= trip.endDate);
  if (!inTrip(a) || !inTrip(b)) return { error: "not-a-day" };

  const pace = input.traveller.pace;
  const fullDay = DAY_BUDGET_MINUTES[pace];

  // Travel before the sightseeing (from where they woke) and after it (on
  // to the night's bed): `dayTravel`, so no case leaves a leg out.
  const context = (date: string, cityId: string): DayContext => {
    const d = dayTravel({ startDate: trip.startDate, endDate: trip.endDate, route, date, cityId, trainMinutes: input.trainMinutes })!;
    return {
      bed: d.bed,
      origin: d.origin,
      pushMin: d.beforeMin,
      outMin: d.beforeMin + d.afterMin,
      leaveByMin: leaveByMin(d, cityId),
      timed: d.timed,
      timedAfter: d.timedAfter,
      ...(d.closed ? { closed: d.closed } : {}),
      ...(d.closedAfter ? { closedAfter: d.closedAfter } : {}),
      dayTrip: d.dayTrip ? { from: d.bed, thereMin: d.thereMin, backMin: d.backMin } : null,
      guessed: d.guessed,
      via: d.origin != null && cityId !== d.bed && cityId !== d.origin,
    };
  };

  const planOf = (date: string): SwapDayInput => {
    const saved = input.days.find((d) => d.date === date);
    const items = [...(saved?.items ?? [])].sort((x, y) => x.sortOrder - y.sortOrder);
    return { date, cityId: saved?.cityId ?? beds.get(date)!, items };
  };
  const pa = planOf(a);
  const pb = planOf(b);
  if (!pa.items.length && !pb.items.length) return { error: "nothing" };

  const sideA = moveSide(pa, b);
  const sideB = moveSide(pb, a);
  const bookings = [...doubleCheck(pa, b), ...doubleCheck(pb, a)];
  // A day can't hold a stop that starts after midnight.
  if ([sideA, sideB].some((x) => x.items.some((i) => (i.startMin ?? 0) >= 24 * 60))) return { error: "midnight" };
  return {
    sides: [sideA, sideB],
    free: !sideA.why.length && !sideB.why.length && !bookings.length && !sideA.shut && !sideB.shut,
    bookings,
  };

  function moveSide(plan: SwapDayInput, to: string): SwapSide {
    // An empty plan takes nothing with it: the date gets its own city.
    const cityId = plan.items.length ? plan.cityId ?? beds.get(plan.date)! : beds.get(to)!;
    const src = context(plan.date, cityId);
    const dst = context(to, cityId);
    // A day trip that starts or ends at a stop on the way (Obuse) doesn't
    // ride on to the city's station: its time each way is that much less.
    if (dst.dayTrip?.thereMin != null && dst.dayTrip.backMin != null && plan.items.length) {
      const last = placeOf(plan.items[plan.items.length - 1]);
      const sooner = [beforeHubMin(placeOf(plan.items[0])), beforeHubMin(last && leavesFrom(last))];
      dst.dayTrip = { ...dst.dayTrip, thereMin: dst.dayTrip.thereMin - sooner[0], backMin: dst.dayTrip.backMin - sooner[1] };
      dst.outMin -= sooner[0] + sooner[1];
    }
    const starts = plan.items.map((i) => i.startMin).filter((m): m is number => m != null);
    // A start the day kept, unless it was set by a train that day had.
    const kept = starts.length && src.pushMin === 0 ? Math.min(...starts) : null;
    // Nobody arrives there that day: the plan keeps its hours, and is told.
    const shut = dst.closed != null || (dst.dayTrip != null && dst.closedAfter != null);
    const dayStartMin = shut ? (starts.length ? Math.min(...starts) : input.usualStartMin) : dst.pushMin > 0
      ? savedDayStart(kept, input.usualStartMin, { fromCityId: dst.bed, trainMin: null, minutes: dst.pushMin, notBeforeMin: FIRST_ARRIVAL_MIN[cityId], timed: dst.timed })
      : kept ?? input.usualStartMin;
    // Timed on the date it lands on, with that date's hours (0046).
    const from = (start: number) => retimeDay({ date: to, items: retimeItems(plan.items, input.places), places: input.places, travel: input.travel, pace, dayStartMin: start, moveMin: dst.outMin });
    let timed = from(dayStartMin);
    // An arrival that would push a stop past midnight, which a day can't
    // hold, isn't followed: the plan keeps its hours, and is told below.
    const own = kept ?? input.usualStartMin;
    const heldBack = dayStartMin > own && timed.items.some((t) => (t.startMin ?? 0) >= 24 * 60);
    if (heldBack) timed = from(own);
    const items = shut ? plan.items : retimedRows(plan.items, timed.items);
    const overBy = shut ? 0 : timed.overBy;

    const why: string[] = [];
    const after: string[] = [];
    if (!plan.items.length) {
      const ride = dst.closed ?? dst.closedAfter;
      if (ride) after.push(closedRideLine(ride));
      return { from: plan.date, to, fromCityId: plan.cityId ?? beds.get(plan.date)!, cityId, items, why, after, dayTrip: null, tooFar: false, budgetMin: timed.budgetMin, overBy: 0, ...(ride ? { shut: true as const } : {}) };
    }

    // ---- why it is where it is
    if (src.origin) why.push(s.travelDay(input.cityName(src.origin), input.cityName(src.bed)));
    if (src.dayTrip) why.push(s.dayTrip(input.cityName(cityId), input.cityName(src.bed)));
    for (const it of plan.items) {
      if (it.locked) why.push(s.pinned(it.name, it.startMin != null ? clock(it.startMin) : null));
      // With this date's own hours (0046): a stop can open by day on it.
      const stored = placeOf(it);
      const p = stored && hoursOn(stored, plan.date);
      const evening = p ? eveningFrom(p) : null;
      if (evening != null) why.push(s.evening(p!.name, clock(evening)));
    }
    for (const bk of tiedBookings(plan)) why.push(s.booking(bk.b.title, bookingWhen(bk.b)));
    // The other date's rules, in the planner's words: only what is new there.
    // Nothing of its hours or its ride where nobody gets there: only that.
    const before = shut ? [] : problems(plan.date, plan.items, src);
    const there = shut ? [] : problems(to, items, dst);
    if (!shut) items.forEach((it, i) => {
      for (const text of there[i]) if (!before[i]?.includes(text)) why.push(s.stopOnOther(swapDateWord(to), it.name, text));
    });

    // ---- what the move does
    let tooFar = false;
    if (!shut && dst.dayTrip && !(src.dayTrip && src.dayTrip.from === dst.dayTrip.from)) {
      const { thereMin, backMin } = dst.dayTrip;
      if (thereMin != null && backMin != null) {
        after.push(s.becomesDayTrip(input.cityName(cityId), input.cityName(dst.bed), dur(thereMin), dur(backMin)));
      } else after.push(s.dayTripNoTrain(input.cityName(cityId), input.cityName(dst.bed)));
    }
    if (!shut && dst.dayTrip && dst.dayTrip.thereMin != null && dst.dayTrip.backMin != null) {
      const total = dst.dayTrip.thereMin + dst.dayTrip.backMin;
      tooFar = total > fullDay * DAY_TRIP_MAX_SHARE;
      if (tooFar) after.push(s.tooFar(dur(total), dur(fullDay)));
    }
    if (dst.origin && !(src.origin === dst.origin && src.bed === dst.bed)) {
      const from = input.cityName(dst.origin);
      const bed = input.cityName(dst.bed);
      if (dst.closed || dst.closedAfter) { /* said below: no travel to time */ }
      else if (dst.guessed) after.push(s.ontoTravelDayNoTrain(from, bed));
      else if (dst.via) after.push(s.ontoTravelDayVia(from, bed, input.cityName(cityId), dur(toFive(dst.outMin))));
      else after.push(s.ontoTravelDay(from, bed, dur(toFive(dst.outMin))));
    }
    // A flight or a boat the plan's new date can't catch from there.
    const late = lateMove(input.usualStartMin, { fromCityId: dst.bed, trainMin: null, minutes: dst.outMin, beforeMin: dst.pushMin, timed: dst.timed, timedAfter: dst.timedAfter, ...(dst.closed ? { closed: dst.closed } : {}), ...(dst.closedAfter ? { closedAfter: dst.closedAfter } : {}), ...(dst.guessed ? { guessed: true as const } : {}), ...(dst.dayTrip ? { dayTrip: true as const } : {}) });
    if (late) after.push(late);
    else if (heldBack) after.push((dst.dayTrip ? copy.plan.warnings.beforeDayTripArrival : copy.plan.warnings.beforeArrival)(clock(own), clock(toFive(dayStartMin))));
    // Its hours on a date nobody gets there mean nothing more.
    if (!shut) timed.items.forEach((t, idx) => {
      const row = plan.items[idx];
      if (row.locked && row.startMin != null && t.pinShortMin > 0) after.push(s.pinLate(row.name, clock(row.startMin), clock(row.startMin + t.pinShortMin)));
    });
    if (!shut) after.push(...timed.gone);
    if (overBy > 0) after.push(s.over(dur(overBy), dur(timed.budgetMin)));
    if (!after.length) after.push(s.fits);

    return { from: plan.date, to, fromCityId: plan.cityId ?? beds.get(plan.date)!, cityId, items, why, after, dayTrip: dst.dayTrip, tooFar, budgetMin: timed.budgetMin, overBy, ...(dst.closed || dst.closedAfter ? { shut: true as const } : {}) };
  }

  function placeOf(it: ItemRow): PlaceInput | undefined {
    return isCustomStop(it.placeId) ? undefined : input.places.get(it.placeId);
  }

  /** What is off about each stop on `date`, by `savedDayProblems`. */
  function problems(date: string, items: ItemRow[], ctx: DayContext): string[][] {
    // A day trip that date reaches its city after the train there too.
    const arrival = arrivalFloor(input.arrival?.(date), ctx.pushMin > 0 ? { fromCityId: ctx.bed, trainMin: null, minutes: ctx.outMin, beforeMin: ctx.pushMin } : undefined);
    const onDay = items.map(placeOf).filter((p): p is PlaceInput => p != null);
    return savedDayProblems({
      date,
      items: items.map((i) => ({ placeId: i.placeId, startMin: i.startMin, durationMin: i.durationMin, unchecked: isCustomStop(i.placeId) })),
      places: input.places,
      traveller: input.traveller,
      bookedPlaceIds: bookedPlaceIds(input.bookings, onDay, date),
      moveMin: ctx.outMin,
      leaveByMin: ctx.leaveByMin,
      arrival,
    });
  }

  /** Bookings that tie a plan to its date: a ticket for one of its stops
   *  that day, or a booking planned into that day (not a stay, a flight or
   *  a train: the route doesn't move). */
  function tiedBookings(plan: SwapDayInput): { b: SwapBooking; stop: string | null }[] {
    const out: { b: SwapBooking; stop: string | null }[] = [];
    for (const bk of input.bookings) {
      if (!bk.startsOn && !bk.plannedOn) continue;
      const held = bk.startsOn
        ? plan.items.map(placeOf).find((p) => p != null && bookingHoldsPlace(bk, p, plan.date) && bk.startsOn === plan.date)
        : undefined;
      if (held) out.push({ b: bk, stop: held.name });
      else if (bk.plannedOn === plan.date && !ROUTE_KINDS.has(bk.type)) out.push({ b: bk, stop: null });
    }
    return out;
  }

  function doubleCheck(plan: SwapDayInput, to: string): string[] {
    if (!plan.items.length) return [];
    return tiedBookings(plan).map(({ b: bk, stop }) => (stop
      ? s.bookingMoves(bk.title, swapDateWord(bk.startsOn!), stop, swapDateWord(to))
      : s.bookingStays(bk.title, swapDateWord(plan.date), swapDateWord(to))));
  }
}

/** A booking's date, and its time when one was given. */
function bookingWhen(b: SwapBooking): string {
  const day = swapDateWord((b.startsOn ?? b.plannedOn)!);
  return b.startTimeKnown && b.startsAt ? `${day}, ${b.startsAt.slice(11, 16)}` : day;
}

/** The same stops with the re-timer's times, as they are saved. A pin keeps
 *  the time the traveller gave it, even when the day now reaches it later:
 *  that is said, never moved silently. */
export function retimedRows(rows: ItemRow[], timed: RetimedItem[]): ItemRow[] {
  return timed.map((t, idx) => ({
    ...rows[idx],
    sortOrder: idx,
    startMin: rows[idx].locked && rows[idx].startMin != null ? rows[idx].startMin : t.startMin,
    durationMin: t.durationMin,
    arriveMode: t.arriveBy?.mode ?? null,
    arriveMinutes: t.arriveBy?.minutes ?? null,
    arriveDetail: t.arriveBy?.detail ?? null,
  }));
}

/** A day's stops as the re-timer takes them: a pin keeps its time. */
export function retimeItems(items: ItemRow[], places: Map<string, PlaceInput>): RetimeItem[] {
  return items.map((i) => ({
    placeId: i.placeId,
    name: i.name,
    durationMin: i.durationMin ?? places.get(i.placeId)?.durationTypicalMin ?? 60,
    locked: i.locked,
    startMin: i.locked ? i.startMin : null,
    unchecked: isCustomStop(i.placeId),
  }));
}
