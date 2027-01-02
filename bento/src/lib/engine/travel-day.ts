/** Travel days: the day a traveller moves from one stay to the next. The
 *  day in the new city starts once they are there, not at the usual hour,
 *  and has that much less time. Pure: the route, the dates and the train
 *  graph in, the move out. */
import { allocateDates, CITY_HUBS, FIRST_ARRIVAL_MIN, LAST_DEPARTURE_MIN, LAST_RIDE_LEAD_MIN, routeBetweenCities, STOP_LAST_RIDE_MIN, STOP_LAST_RIDE_ON, type CityFacts, type RouteCityInput } from "./route";
import { copy } from "@/copy";
import type { Graph } from "@/lib/transit/graph";
import type { Route } from "@/lib/transit/types";
import { busTimesUnknown, closedRideLine, closedRideOf, followRides, lastBusGone, ridesTaken, setOutBy, slowerBy, timedRidesOf, unconfirmedLine, unconfirmedOf, type ClosedRide, type MissedRide, type TimedRide } from "./timed-rides";
import type { PlaceInput, TravelFn, TravelMove } from "./types";
import { DAY_BUDGET_MINUTES, type TravelPace } from "@/lib/types";
import { leavesFrom } from "./walk-ends";

/** The morning of a move, besides the train: checking out, getting to the
 *  departure station and onto the platform with bags, and from the arrival
 *  station to the new hotel to leave them. A planning allowance, not a
 *  measured figure. It is less than `CHANGE_COST_MIN` (two hours, the whole
 *  cost of a city change in the route verdict) because packing comes before
 *  the usual start, like breakfast, and checking in comes after the day's
 *  sightseeing: hotels take bags in the morning and rooms from mid-afternoon. */
export const MOVE_ALLOWANCE_MIN = 60;

/** The train time assumed when Bento has no train between the two hubs:
 *  longer than Tokyo to Kyoto (134 minutes hub to hub in Bento's train
 *  data), so a guess errs towards a shorter day, never a crammed one. The day says it is a guess. */
export const UNKNOWN_TRAIN_MIN = 150;

/** The move to a city from the stay before, with its train when known. */
export function travelMove(fromCityId: string, trainMin: number | null): TravelMove {
  return { fromCityId, trainMin, minutes: MOVE_ALLOWANCE_MIN + (trainMin ?? UNKNOWN_TRAIN_MIN), ...(trainMin == null ? { guessed: true as const } : {}) };
}

/** How much of a whole day a day is, for sharing a city's places across a
 *  stay (`cityDaysLeft`): a travel day counts for the time the move leaves,
 *  and one they can't arrive on for nothing. */
export function dayShare(pace: TravelPace, move: TravelMove | null | undefined, usualStart: number): number {
  if (move && arrivalMin(usualStart, move) >= DAY_MIN) return 0;
  const full = DAY_BUDGET_MINUTES[pace];
  return Math.max(0, full - (move?.minutes ?? 0)) / full;
}

/** Each travel day's date, with the city the traveller slept in the night
 *  before: the arrival date of every stay after the first. Not the trip's
 *  first day (arriving in Japan is a separate question), and never a day
 *  trip there and back from where they sleep, which is not a move. A stay
 *  in the same city as the one before is not a move either. */
export function travelDayOrigins(startDate: string | null, cities: RouteCityInput[], endDate: string | null = null): Map<string, string> {
  const out = new Map<string, string>();
  let before: string | null = null;
  for (const c of allocateDates(startDate, cities, endDate)) {
    if (c.nights === 0) continue;
    if (before && before !== c.cityId && c.arriveDate && (!endDate || c.arriveDate <= endDate)) out.set(c.arriveDate, before);
    before = c.cityId;
  }
  return out;
}

/** A train's minutes between two cities, null when unknown. `dayTrip`: the
 *  ride is there or back on a day trip, not a move. */
export interface TrainMinutes {
  (from: string, to: string, dayTrip?: boolean): number | null;
  /** The journey's rides that can't be taken at any hour, when known;
   *  `beforeMin` comes before it sets out. */
  timed?: (from: string, to: string, dayTrip: boolean, beforeMin: number, date?: string) => TimedRide[];
  /** The journey's ride that is shut for the season on `date`, if one is. */
  closed?: (from: string, to: string, dayTrip: boolean, date?: string) => ClosedRide | null;
}

/** The move for a date planned in a city, from the route: what `plan_days`,
 *  a re-plan, the day box and the ready-made planner (through `travelAsMove`)
 *  all use, so they never disagree. It is `dayTravel`'s figures as a
 *  `TravelMove`: `minutes` all of the date's trains (and the allowance on a
 *  moving date), `beforeMin` the part before the sightseeing when not all of
 *  it. Undefined for a date with no travel: a day where they sleep on a date
 *  with no move, a date the route doesn't hold, a day trip whose train Bento
 *  doesn't know. */
export function travelDayMoves(
  startDate: string | null,
  endDate: string | null,
  cities: RouteCityInput[],
  trainMinutes: TrainMinutes,
): (date: string, cityId: string) => TravelMove | undefined {
  return (date, cityId) => {
    const d = dayTravel({ startDate, endDate, route: cities, date, cityId, trainMinutes });
    return d ? travelAsMove(d, cityId, trainMinutes) : undefined;
  };
}

/** A date's travel (`travelAround`) for a day in `cityId`, as the planner's
 *  move. Undefined when nothing is counted. */
export function travelAsMove(d: DayTravel, cityId: string, trainMinutes: TrainMinutes): TravelMove | undefined {
  if (d.beforeMin + d.afterMin === 0 && !d.closed && !d.closedAfter) return undefined;
  // The arrival: the move as it always was, all of it before the day.
  const firstIn = cityId === d.origin ? undefined : FIRST_ARRIVAL_MIN[cityId];
  const leaveBy = leaveByMin(d, cityId);
  const late = {
    ...(firstIn == null ? {} : { notBeforeMin: firstIn }), ...(leaveBy == null ? {} : { leaveByMin: leaveBy }),
    ...(d.timed.length ? { timed: d.timed } : {}), ...(d.timedAfter.length ? { timedAfter: d.timedAfter } : {}),
    ...(d.closed ? { closed: d.closed } : {}), ...(d.closedAfter ? { closedAfter: d.closedAfter } : {}),
  };
  if (d.origin && cityId === d.bed) return { ...travelMove(d.origin, trainMinutes(d.origin, d.bed)), ...late };
  // The day's first train, for the card: from
  // where they woke to the day's city, or (a day kept where they slept on a
  // moving date) the evening's move on.
  const first = d.origin ? trainMinutes(d.origin, cityId === d.origin ? d.bed : cityId) : d.thereMin;
  return { fromCityId: d.origin ?? d.bed, trainMin: first, minutes: d.beforeMin + d.afterMin, beforeMin: d.beforeMin, ...late, ...(d.dayTrip ? { dayTrip: true as const } : {}), ...(d.guessed ? { guessed: true as const } : {}) };
}

export interface DayTravel {
  bed: string;
  /** Where they slept the night before a travel day; null on other dates. */
  origin: string | null;
  beforeMin: number;
  afterMin: number;
  /** A day trip from the bed (no move that date). */
  dayTrip: boolean;
  thereMin: number | null;
  backMin: number | null;
  /** A travel day's train was guessed. */
  guessed: boolean;
  /** The rides before the day, and after it, that can't be taken at any
   *  hour. */
  timed: TimedRide[];
  timedAfter: TimedRide[];
  /** One of them that is shut for the season on this date. */
  closed?: ClosedRide;
  closedAfter?: ClosedRide;
}

/** A date's travel around a plan spent in `cityId`, as the route lays the
 *  date out: its bed (the stay whose dates hold it) and, on a moving date,
 *  where they woke (`travelDayOrigins`), then `travelAround`. Null for a
 *  date the route doesn't hold. Used by the day swap
 *  (`lib/trips/swap-days.ts`) and, through `travelDayMoves`, by everything
 *  that plans or measures a day. */
export function dayTravel(input: {
  startDate: string | null;
  endDate: string | null;
  route: RouteCityInput[];
  date: string;
  cityId: string;
  trainMinutes: TrainMinutes;
}): DayTravel | null {
  let bed: string | null = null;
  for (const c of allocateDates(input.startDate, input.route, input.endDate)) if (c.dates.includes(input.date)) bed = c.cityId;
  if (!bed) return null;
  const origin = travelDayOrigins(input.startDate, input.route, input.endDate).get(input.date) ?? null;
  return travelAround(bed, origin, input.cityId, input.trainMinutes, input.date);
}

/** The travel around a day in `cityId` for a traveller who sleeps in `bed`
 *  and woke in `origin` (null, or the bed itself: no move that date): what
 *  comes before the sightseeing and what comes after it. On a travel day
 *  the move's allowance (`MOVE_ALLOWANCE_MIN`: checking out, bags) is
 *  counted once, with the first train of the day; a train Bento doesn't
 *  know on a travel day is the cautious `UNKNOWN_TRAIN_MIN` guess
 *  (`guessed`), since the move happens anyway. On any other date a plan
 *  outside the bed's city is a day trip there and back; with either train
 *  unknown nothing is counted for it and `thereMin`/`backMin` say so.
 *  `date` is for boats that keep other times on one day. */
export function travelAround(bed: string, origin: string | null, cityId: string, t: TrainMinutes, date?: string): DayTravel {
  const from = origin === bed ? null : origin;
  const d = travelOf(bed, from, cityId, t, date);
  const shut = (a: string, b: string) => (a === b ? null : t.closed?.(a, b, d.dayTrip, date) ?? null);
  const closed = shut(from ?? bed, cityId);
  const closedAfter = shut(cityId, bed);
  // A move on that nobody can make takes no time from the day it follows.
  const stays = closedAfter && !d.dayTrip ? { afterMin: 0, timedAfter: [] } : {};
  return { ...d, ...stays, ...(closed ? { closed } : {}), ...(closedAfter ? { closedAfter } : {}) };
}

function travelOf(bed: string, from: string | null, cityId: string, t: TrainMinutes, date?: string): DayTravel {
  const timed = (a: string, b: string, dayTrip: boolean, before: number) => t.timed?.(a, b, dayTrip, before, date) ?? [];
  if (!from) {
    if (cityId === bed) return { bed, origin: null, beforeMin: 0, afterMin: 0, dayTrip: false, thereMin: null, backMin: null, guessed: false, timed: [], timedAfter: [] };
    const thereMin = t(bed, cityId, true);
    const backMin = t(cityId, bed, true);
    const known = thereMin != null && backMin != null;
    return { bed, origin: null, beforeMin: known ? thereMin : 0, afterMin: known ? backMin : 0, dayTrip: true, thereMin, backMin, guessed: false, timed: known ? timed(bed, cityId, true, 0) : [], timedAfter: known ? timed(cityId, bed, true, 0) : [] };
  }
  let guessed = false;
  const leg = (a: string, b: string) => {
    const m = t(a, b);
    if (m == null) guessed = true;
    return m ?? UNKNOWN_TRAIN_MIN;
  };
  let beforeMin: number;
  let afterMin: number;
  let before: TimedRide[] = [];
  let after: TimedRide[] = [];
  if (cityId === bed) {
    beforeMin = MOVE_ALLOWANCE_MIN + leg(from, bed);
    afterMin = 0;
    before = timed(from, bed, false, MOVE_ALLOWANCE_MIN);
  } else if (cityId === from) {
    beforeMin = 0;
    afterMin = MOVE_ALLOWANCE_MIN + leg(from, bed);
    after = timed(from, bed, false, MOVE_ALLOWANCE_MIN);
  } else {
    beforeMin = MOVE_ALLOWANCE_MIN + leg(from, cityId);
    afterMin = leg(cityId, bed);
    before = timed(from, cityId, false, MOVE_ALLOWANCE_MIN);
    after = timed(cityId, bed, false, 0);
  }
  return { bed, origin: from, beforeMin, afterMin, dayTrip: false, thereMin: null, backMin: null, guessed, timed: before, timedAfter: after };
}

const DAY_MIN = 24 * 60;
const clock = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

/** A time said to a traveller about the move, to five minutes: it rests on
 *  an allowance, not a timetable. */
export function toFive(min: number): number {
  return Math.round(min / 5) * 5;
}

/** The last ride out of `cityId`, for a traveller who leaves it that day: its
 *  own, or when to leave for a flight or a boat further on, if sooner. */
export function leaveByMin(d: DayTravel, cityId: string): number | undefined {
  // Nor for a way out that is shut: a train further on still has its times.
  if (d.afterMin === 0 || cityId === d.bed || d.closedAfter) return undefined;
  const by = Math.min(LAST_DEPARTURE_MIN[cityId] ?? Infinity, setOutBy(d.timedAfter) ?? Infinity);
  return by === Infinity ? undefined : by;
}

/** The earliest Bento sets a traveller out for a ride they would miss at
 *  their usual hour: its own earliest usual start. */
const EARLY_SET_OUT_MIN = 7 * 60;
/** Earlier than this it isn't even suggested. */
export const EARLIEST_SET_OUT_MIN = 5 * 60;

/** A wait worth setting out early for, when that cuts it by as much. */
const WAIT_CUT_MIN = 120;
/** A wait worth telling the traveller of, when it can't be helped. */
const LONG_WAIT_MIN = 180;

/** When they set out: their usual start, or sooner (from 7:00) where that
 *  catches a flight or a boat they would miss, or cuts hours of waiting for
 *  one. Of those hours, the one with the shortest journey, the latest first. */
function setOutFor(usualStart: number, rides: TimedRide[] | undefined): number {
  if (!rides?.length) return usualStart;
  const usual = followRides(usualStart, rides);
  if (!usual.missed && usual.waitMin < WAIT_CUT_MIN) return usualStart;
  let best = usualStart;
  let wait = usual.missed ? Infinity : usual.waitMin - WAIT_CUT_MIN + 1;
  for (let s = usualStart - 1; s >= EARLY_SET_OUT_MIN; s--) {
    const f = followRides(s, rides);
    if (!f.missed && f.waitMin < wait) [best, wait] = [s, f.waitMin];
  }
  return best;
}

/** The date's rides from the bed they woke in, and when they set out for
 *  them: before the day; or after it, on a day kept where they slept, where
 *  only a ride they would miss matters (they aren't waiting for it). */
function firstRides(usualStart: number, move: TravelMove): { rides: TimedRide[] | undefined; setOut: number } {
  if (move.beforeMin !== 0) return { rides: move.timed, setOut: setOutFor(usualStart, move.timed) };
  const missed = followRides(usualStart, move.timedAfter).missed;
  return { rides: move.timedAfter, setOut: missed ? setOutFor(usualStart, move.timedAfter) : usualStart };
}

/** The ride they set out early for: `setOutBy` is when, `nextMin` the one
 *  they would otherwise wait for, `miss` the ride they would otherwise miss
 *  (it, or a later one it is in time for). Null when they set out as usual. */
export function earlySetOut(usualStart: number, move: TravelMove | undefined | null): (Omit<MissedRide, "setOutBy"> & { setOutBy: number; nextMin: number | null; miss: MissedRide | null }) | null {
  if (!move || move.closed || move.closedAfter) return null;
  const { rides, setOut } = firstRides(usualStart, move);
  if (!rides || setOut >= usualStart) return null;
  const then = ridesTaken(usualStart, rides);
  const now = ridesTaken(setOut, rides);
  const miss = followRides(usualStart, rides).missed;
  // Missed: the first ride they take sooner for it. Waited for: the one
  // whose departure moves the most. A frequent one's last has no time.
  const sooner = (k: number) => (now[k] == null ? -1 : then[k] == null ? 0 : then[k]! - now[k]!);
  const i = miss
    ? rides.findIndex((_, k) => now[k] != null && now[k] !== then[k])
    : rides.map((_, k) => k).reduce((a, b) => (sooner(b) > sooner(a) ? b : a));
  if (i < 0) return { ...miss!, setOutBy: setOut, nextMin: null, miss };
  return { fromName: rides[i].fromName, toName: rides[i].toName, leavesMin: now[i]!, setOutBy: setOut, nextMin: then[i], miss };
}

/** A ride of the day's travel that has gone by the time they are there,
 *  even setting out early: the journey can't be made that day. */
export function missedRide(usualStart: number, move: TravelMove | undefined | null): MissedRide | null {
  if (!move) return null;
  const { rides, setOut } = firstRides(usualStart, move);
  return followRides(setOut, rides).missed
    ?? (move.beforeMin ? followRides(arrivalMin(usualStart, move), move.timedAfter).missed : null);
}

/** A missed ride in words, setting out at `leave`; when to have left, if
 *  that is no sooner than `from`. */
export function missedLine(r: MissedRide, leave: number, from: number, dayTrip = false): string {
  const by = Math.floor(r.setOutBy / 5) * 5;
  return copy.plan.warnings.missedRide(r.fromName, r.toName, clock(r.leavesMin), clock(toFive(leave)), by >= from && by < leave ? clock(by) : null, dayTrip);
}

/** What to say when the day's travel can't be done that day: a ride that has
 *  gone, or an arrival after midnight (before the day; a ride on after its
 *  stops depends on them, and the travel card says it). Null when it can. */
export function lateMove(usualStart: number, move: TravelMove | undefined | null): string | null {
  if (!move) return null;
  const w = copy.plan.warnings;
  const shut = move.closed ?? move.closedAfter;
  if (shut) return closedRideLine(shut);
  const missed = missedRide(usualStart, move);
  // One before the day is missed from the bed; one after it, from the city.
  if (missed) {
    const { rides, setOut } = firstRides(usualStart, move);
    if (followRides(setOut, rides).missed) return missedLine(missed, usualStart, EARLIEST_SET_OUT_MIN, move.dayTrip);
    const there = arrivalMin(usualStart, move);
    return missedLine(missed, there, there, move.dayTrip);
  }
  return !move.guessed && toFive(arrivalMin(usualStart, move)) >= DAY_MIN ? w.arrivesAfterMidnight(clock(usualStart)) : null;
}

/** What to say when they set out early for a ride. Null when they don't. */
export function earlyMove(usualStart: number, move: TravelMove | undefined | null): string | null {
  const r = earlySetOut(usualStart, move);
  if (!r) return null;
  const w = copy.plan.warnings;
  const itself = r.miss && r.miss.leavesMin === r.leavesMin && r.miss.toName === r.toName;
  const why = itself ? w.earlyForLast
    : r.miss ? w.earlyOrMiss(clock(usualStart), clock(r.miss.leavesMin), r.miss.fromName, r.miss.toName)
    : w.earlyOrWait(clock(usualStart), clock(r.nextMin!));
  // Not "timed from it" when its times aren't confirmed: `unconfirmedRides` says so.
  const sure = !firstRides(usualStart, move!).rides?.find((x) => x.fromName === r.fromName && x.toName === r.toName)?.unconfirmed;
  return w.setOutEarly(clock(Math.floor(r.setOutBy / 5) * 5), r.fromName, r.toName, clock(r.leavesMin), why, move?.beforeMin !== 0 && sure);
}

/** What to say of the day's rides there, back or on whose times aren't
 *  published for its date: each is timed by its last published times all
 *  the same. `which`: the rides before the day, after it, or both. */
export function unconfirmedRides(move: TravelMove | undefined | null, which: "before" | "after" | "both" = "both"): string[] {
  // Nothing of a journey that isn't made: the day nobody can reach, or a
  // move on that is shut.
  const there = cannotGo(move) ? [] : move?.timed ?? [];
  const after = cannotGo(move) || move?.closedAfter ? [] : move?.timedAfter ?? [];
  const rides = [...(which === "after" ? [] : there), ...(which === "before" ? [] : after)];
  return [...new Set(rides.filter((r) => r.unconfirmed).map(unconfirmedLine))];
}

/** What to say when the journey there waits hours for a flight or a boat and
 *  setting out early doesn't help. Null when it doesn't. */
export function longWait(usualStart: number, move: TravelMove | undefined | null): string | null {
  if (!move?.timed || lateMove(usualStart, move) || earlySetOut(usualStart, move)) return null;
  if (moveWait(usualStart, move) < LONG_WAIT_MIN) return null;
  const taken = ridesTaken(usualStart, move.timed);
  let before = 0;
  const waits = move.timed.map((r, i) => {
    const w = taken[i] == null ? 0 : taken[i]! - usualStart - before - r.readyMin + (r.boardMin ?? 0);
    before += w + (taken[i] == null ? 0 : slowerBy(r, taken[i]!));
    return w;
  });
  // A slower train's own minutes are spent riding it.
  const wait = waits.reduce((a, b) => a + b, 0);
  if (wait < LONG_WAIT_MIN) return null;
  const i = waits.indexOf(Math.max(...waits));
  return copy.plan.warnings.longWait(clock(usualStart), move.timed[i].fromName, move.timed[i].toName, clock(taken[i]!), Math.round(wait / 60));
}

/** The minutes its flights, boats and few trains add to a journey before the
 *  day: waiting for them, and riding a slower one. */
export function moveWait(usualStart: number, move: TravelMove): number {
  return followRides(setOutFor(usualStart, move.timed), move.timed).waitMin;
}

/** Nobody can be in the day's city that day: the ride there is shut for the
 *  season, or a day trip's ride back is. A move on after the day that can't
 *  be made is said, and leaves the day where they are. */
export const cannotGo = (move: TravelMove | undefined | null): boolean => Boolean(move?.closed || (move?.dayTrip && move.closedAfter));

/** When a traveller who sets out at their usual start (or sooner, for a ride
 *  they would miss) is in the day's city, the wait for a flight with few a
 *  day included. One that has gone puts it past midnight: not that day. */
export function arrivalMin(usualStart: number, move?: TravelMove): number {
  const setOut = setOutFor(usualStart, move?.timed);
  const { waitMin, missed } = followRides(setOut, move?.timed);
  const there = Math.max(setOut + (move?.beforeMin ?? move?.minutes ?? 0) + waitMin, move?.notBeforeMin ?? 0);
  return missed || cannotGo(move) ? Math.max(there, DAY_MIN) : there;
}

/** The last ride from the stop a place is left from: the day's own last
 *  ride out (`leaveBy`) when it calls there, or that stop's if it is sooner. Infinity when
 *  neither is known. `date`: for a stop with its own last ride that day. */
export function lastRideAt(leaveBy: number | undefined, p: { id?: string; nearestStation: string | null } | undefined, date: string): number {
  const stop = (p && leavesFrom(p))?.nearestStation ?? "";
  return Math.min((leaveBy ?? Infinity) - (LAST_RIDE_LEAD_MIN[stop] ?? 0), STOP_LAST_RIDE_ON[date]?.[stop] ?? STOP_LAST_RIDE_MIN[stop] ?? Infinity);
}

/** When a visit there must end to walk back for it. */
export function lastRideEndBy(leaveBy: number | undefined, p: { id?: string; stationWalkMin: number | null; nearestStation: string | null } | undefined, date: string): number {
  return visitEndBy(lastRideAt(leaveBy, p, date), (p && leavesFrom(p))?.stationWalkMin);
}

/** When a visit must end to walk to its station by `leaveBy`. */
export function visitEndBy(leaveBy: number, stationWalkMin: number | null | undefined): number {
  return leaveBy - (stationWalkMin ?? 10);
}

/** When a travel day starts. Nothing kept: the usual start plus the move.
 *  A kept start (a re-plan or an edit keeping its first stop) stays, unless
 *  it is before the traveller can arrive: a day saved before the move was
 *  allowed for. A start the traveller names is not this: it is taken as
 *  it is, with a warning (`planDay`). */
export function travelDayStart(kept: number | null | undefined, usualStart: number, move?: TravelMove): number {
  const arrive = arrivalMin(usualStart, move);
  if (kept == null) return arrive;
  // Not that day at all: a day already planned stays as it is, and is told.
  return move && arrive < DAY_MIN ? Math.max(kept, arrive) : kept;
}

/** The start for re-timing a day already saved (an edit, a swap): as
 *  `travelDayStart`, but never midnight or later, which a day can't hold. */
export function savedDayStart(kept: number | null | undefined, usualStart: number, move?: TravelMove): number {
  const start = travelDayStart(kept, usualStart, move);
  return start < DAY_MIN ? start : usualStart;
}

/** Train minutes between two cities' hubs, as the route's legs count them;
 *  null when Bento has no train between them. `picks`: the trip's own
 *  (`ridePicks`), for its moves; a day trip goes as Bento suggests, since
 *  its card offers no choice. */
export function cityTrainMinutes(graph: Graph, facts?: Map<string, CityFacts>, picks?: ReadonlySet<string>): TrainMinutes {
  const memo = new Map<string, Route | null>();
  const routeOf = (from: string, to: string, dayTrip: boolean) => {
    const k = `${from}>${to}${dayTrip ? ":day-trip" : ""}`;
    if (!memo.has(k)) memo.set(k, routeBetweenCities(from, to, graph, facts, dayTrip ? undefined : picks));
    return memo.get(k)!;
  };
  const minutes: TrainMinutes = (from, to, dayTrip = false) => routeOf(from, to, dayTrip)?.minutes ?? null;
  minutes.closed = (from, to, dayTrip, date) => closedRideOf(routeOf(from, to, dayTrip), date);
  minutes.timed = (from, to, dayTrip, beforeMin, date) => timedRidesOf(routeOf(from, to, dayTrip), beforeMin, date);
  return minutes;
}

/** The last stop of a day that leaves the city: when the last bus back to the
 *  city's station leaves, if they are done too late for it and a taxi still
 *  makes the last ride out. Null when neither is so. */
export function taxiBackAfter(leaveBy: number | undefined, last: PlaceInput | undefined, endMin: number, date: string): number | null {
  const p = last && leavesFrom(last);
  if (leaveBy == null || !p?.nearestStation || endMin > lastRideEndBy(leaveBy, p, date)) return null;
  return lastBusGone(p.nearestStation, CITY_HUBS[p.cityId], endMin + (p.stationWalkMin ?? 0), date);
}

/** Whether a stop of a day that leaves the city hangs on a bus to and from
 *  the city's station with no times published for the date. */
export const stopBusUnknown = (leaveBy: number | undefined, p: PlaceInput | undefined, date: string): boolean =>
  leaveBy != null && p?.nearestStation != null && busTimesUnknown(p.nearestStation, CITY_HUBS[p.cityId], date);

/** A city's hub as a place, to ask for the ride to or from `p`. */
export const hubPlace = (p: PlaceInput, hub: string): PlaceInput =>
  ({ ...p, id: `hub:${hub}`, name: hub, category: "station", physicalDemand: null, nearestStation: hub, stationWalkMin: 0, lat: null, lon: null });

/** What to say of the way back from the day's last stop. A bus whose times
 *  aren't published for the date is said to be unknown; a train past its
 *  dates is timed by its last published ones (`lastBusGone`), said through
 *  `travel`'s ride back to the city's station. */
export function backWarnings(leaveBy: number | undefined, last: PlaceInput | undefined, endMin: number, date: string, travel?: TravelFn): string[] {
  const p = last && leavesFrom(last);
  if (p && stopBusUnknown(leaveBy, p, date)) return [copy.plan.warnings.busTimesUnknown(p.name)];
  const hub = last && CITY_HUBS[last.cityId];
  const unsure = leaveBy != null && last && hub && travel && p?.nearestStation !== hub ? unconfirmedOf(travel(last, hubPlace(last, hub)), date) : [];
  const at = taxiBackAfter(leaveBy, p, endMin, date);
  return [...unsure, ...(at == null ? [] : [copy.plan.warnings.taxiBack(p!.name, `${String(Math.floor(at / 60)).padStart(2, "0")}:${String(at % 60).padStart(2, "0")}`)])];
}
