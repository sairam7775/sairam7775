/** Travel days: the day a traveller moves from one stay to the next. The
 *  day in the new city starts once they are there, not at the usual hour,
 *  and has that much less time. Pure: the route, the dates and the train
 *  graph in, the move out. */
import { allocateDates, FIRST_ARRIVAL_MIN, LAST_DEPARTURE_MIN, LAST_RIDE_LEAD_MIN, routeBetweenCities, STOP_LAST_RIDE_MIN, type CityFacts, type RouteCityInput } from "./route";
import type { Graph } from "@/lib/transit/graph";
import type { TravelMove } from "./types";
import { DAY_BUDGET_MINUTES, type TravelPace } from "@/lib/types";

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
 *  stay (`cityDaysLeft`): a travel day counts for the time the move leaves. */
export function dayShare(pace: TravelPace, move?: TravelMove | null): number {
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
export type TrainMinutes = (from: string, to: string, dayTrip?: boolean) => number | null;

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
  if (d.beforeMin + d.afterMin === 0) return undefined;
  // The arrival: the move as it always was, all of it before the day.
  const firstIn = cityId === d.origin ? undefined : FIRST_ARRIVAL_MIN[cityId];
  const leaveBy = leaveByMin(d, cityId);
  const late = { ...(firstIn == null ? {} : { notBeforeMin: firstIn }), ...(leaveBy == null ? {} : { leaveByMin: leaveBy }) };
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
  return travelAround(bed, origin, input.cityId, input.trainMinutes);
}

/** The travel around a day in `cityId` for a traveller who sleeps in `bed`
 *  and woke in `origin` (null, or the bed itself: no move that date): what
 *  comes before the sightseeing and what comes after it. On a travel day
 *  the move's allowance (`MOVE_ALLOWANCE_MIN`: checking out, bags) is
 *  counted once, with the first train of the day; a train Bento doesn't
 *  know on a travel day is the cautious `UNKNOWN_TRAIN_MIN` guess
 *  (`guessed`), since the move happens anyway. On any other date a plan
 *  outside the bed's city is a day trip there and back; with either train
 *  unknown nothing is counted for it and `thereMin`/`backMin` say so. */
export function travelAround(bed: string, origin: string | null, cityId: string, t: TrainMinutes): DayTravel {
  const from = origin === bed ? null : origin;
  if (!from) {
    if (cityId === bed) return { bed, origin: null, beforeMin: 0, afterMin: 0, dayTrip: false, thereMin: null, backMin: null, guessed: false };
    const thereMin = t(bed, cityId, true);
    const backMin = t(cityId, bed, true);
    const known = thereMin != null && backMin != null;
    return { bed, origin: null, beforeMin: known ? thereMin : 0, afterMin: known ? backMin : 0, dayTrip: true, thereMin, backMin, guessed: false };
  }
  let guessed = false;
  const leg = (a: string, b: string) => {
    const m = t(a, b);
    if (m == null) guessed = true;
    return m ?? UNKNOWN_TRAIN_MIN;
  };
  let beforeMin: number;
  let afterMin: number;
  if (cityId === bed) {
    beforeMin = MOVE_ALLOWANCE_MIN + leg(from, bed);
    afterMin = 0;
  } else if (cityId === from) {
    beforeMin = 0;
    afterMin = MOVE_ALLOWANCE_MIN + leg(from, bed);
  } else {
    beforeMin = MOVE_ALLOWANCE_MIN + leg(from, cityId);
    afterMin = leg(cityId, bed);
  }
  return { bed, origin: from, beforeMin, afterMin, dayTrip: false, thereMin: null, backMin: null, guessed };
}

/** A time said to a traveller about the move, to five minutes: it rests on
 *  an allowance, not a timetable. */
export function toFive(min: number): number {
  return Math.round(min / 5) * 5;
}

/** The last ride out of `cityId`, for a traveller who leaves it that day. */
export function leaveByMin(d: DayTravel, cityId: string): number | undefined {
  return d.afterMin > 0 && cityId !== d.bed ? LAST_DEPARTURE_MIN[cityId] : undefined;
}

/** The last ride from the stop a place is reached from: the day's own last
 *  ride out (`leaveBy`) when it calls there, or that stop's if it is sooner. Infinity when
 *  neither is known. */
export function lastRideAt(leaveBy: number | undefined, p?: { nearestStation: string | null }): number {
  const stop = p?.nearestStation ?? "";
  return Math.min((leaveBy ?? Infinity) - (LAST_RIDE_LEAD_MIN[stop] ?? 0), STOP_LAST_RIDE_MIN[stop] ?? Infinity);
}

/** When a visit there must end to walk back for it. */
export function lastRideEndBy(leaveBy: number | undefined, p?: { stationWalkMin: number | null; nearestStation: string | null }): number {
  return visitEndBy(lastRideAt(leaveBy, p), p?.stationWalkMin);
}

/** When a visit must end to walk to its station by `leaveBy`. */
export function visitEndBy(leaveBy: number, stationWalkMin: number | null | undefined): number {
  return leaveBy - (stationWalkMin ?? 10);
}

/** When a traveller who sets out at their usual start is in the day's city. */
export function arrivalMin(usualStart: number, move?: TravelMove): number {
  return Math.max(usualStart + (move?.beforeMin ?? move?.minutes ?? 0), move?.notBeforeMin ?? 0);
}

/** When a travel day starts. Nothing kept: the usual start plus the move.
 *  A kept start (a re-plan or an edit keeping its first stop) stays, unless
 *  it is before the traveller can arrive: a day saved before the move was
 *  allowed for. A start the traveller names is not this: it is taken as
 *  it is, with a warning (`planDay`). */
export function travelDayStart(kept: number | null | undefined, usualStart: number, move?: TravelMove): number {
  const arrive = arrivalMin(usualStart, move);
  if (kept == null) return arrive;
  return move ? Math.max(kept, arrive) : kept;
}

/** Train minutes between two cities' hubs, as the route's legs count them;
 *  null when Bento has no train between them. `picks`: the trip's own
 *  (`ridePicks`), for its moves; a day trip goes as Bento suggests, since
 *  its card offers no choice. */
export function cityTrainMinutes(graph: Graph, facts?: Map<string, CityFacts>, picks?: ReadonlySet<string>): TrainMinutes {
  const memo = new Map<string, number | null>();
  return (from, to, dayTrip = false) => {
    const k = `${from}>${to}${dayTrip ? ":day-trip" : ""}`;
    if (!memo.has(k)) memo.set(k, routeBetweenCities(from, to, graph, facts, dayTrip ? undefined : picks)?.minutes ?? null);
    return memo.get(k)!;
  };
}
