/** Time or money, once the traveller has picked (engine/cheaper.ts): what
 *  the trip then holds, and the days whose start the new train moves. Pure. */
import { copy } from "@/copy";
import { ridePick, type RideWayName } from "@/lib/engine/cheaper";
import type { CityFacts } from "@/lib/engine/route";
import { retimeDay } from "@/lib/engine/retime";
import { usualDayStart } from "@/lib/engine/schedule";
import { arrivalMin, cityTrainMinutes, toFive, travelDayMoves, travelDayStart } from "@/lib/engine/travel-day";
import type { PlaceInput, TravelFn, TravelMove } from "@/lib/engine/types";
import type { Graph } from "@/lib/transit/graph";
import { dayBase } from "@/lib/bento-man/diff";
import { clock } from "@/lib/bento-man/diff-text";
import { byRouteOrder, type SwapWrite, type TripState } from "@/lib/bento-man/store";
import { retimedRows, retimeItems } from "./swap-days";

/** As many picks as the database keeps (0044). A trip has far fewer
 *  journeys; the oldest are of ones its route no longer has. */
const MAX_PICKS = 60;

/** The trip's picks with one journey set to the fastest or the cheaper way,
 *  the newest last. */
export function withRide(picks: string[], from: string, to: string, way: RideWayName): string[] {
  const own = [ridePick(from, to, "fastest"), ridePick(from, to, "cheaper")];
  return [...picks.filter((p) => !own.includes(p)), ridePick(from, to, way)].slice(-MAX_PICKS);
}

/** The saved days the picks re-time, as the store writes them. A day is
 *  only touched when the traveller now gets there earlier or later. */
export function rideChoiceDays(input: {
  state: TripState;
  graph: Graph;
  facts: Map<string, CityFacts>;
  /** Every place the trip's days refer to. */
  places: Map<string, PlaceInput>;
  travel: TravelFn;
  /** The picks as they would be. */
  picks: string[];
}): SwapWrite[] {
  const { state, graph, facts, places } = input;
  const route = [...state.cities].sort(byRouteOrder);
  const movesWith = (picks: string[]) => travelDayMoves(state.trip.startDate, state.trip.endDate, route, cityTrainMinutes(graph, facts, new Set(picks)));
  const before = movesWith(state.trip.ridePicks ?? []);
  const after = movesWith(input.picks);
  const usual = usualDayStart(state.prefs.crowdTolerance);
  const out: SwapWrite[] = [];
  for (const day of state.days) {
    if (!day.cityId || !day.items.length) continue;
    const was = before(day.date, day.cityId);
    const now = after(day.date, day.cityId);
    if (!was || !now || arrivalMin(usual, was) === arrivalMin(usual, now)) continue;
    const items = [...day.items].sort((a, b) => a.sortOrder - b.sortOrder);
    const timedFrom = (dayStartMin: number, moveMin: number) =>
      retimeDay({ items: retimeItems(items, places), places, travel: input.travel, pace: state.prefs.pace, dayStartMin, moveMin }).items;
    const starts = items.map((i) => i.startMin).filter((m): m is number => m != null);
    const kept = starts.length ? Math.min(...starts) : null;
    // A start the old train set moves with the new one, earlier too: the
    // arrival, or later where the day waits first (lunch, an opening). A
    // later one the traveller chose stays, unless they can't be there by then.
    const chosen = kept != null && kept > timedFrom(arrivalMin(usual, was), was.minutes)[0].startMin;
    const dayStart = travelDayStart(chosen ? kept : null, usual, now);
    if (dayStart === kept) continue;
    const rows = retimedRows(items, timedFrom(dayStart, now.minutes));
    if (rows.every((r, i) => r.startMin === items[i].startMin)) continue;
    out.push({ day: { date: day.date, cityId: day.cityId, items: rows }, base: dayBase(day.items), wasCity: day.cityId });
  }
  return out;
}

/** What the travel card says about the picked way: after a pick (the
 *  address carries only a key, never words) when the day now starts, and
 *  on every visit which stops the cheaper way gets there too late for. */
export function rideNotes(input: {
  note: unknown;
  picked: RideWayName;
  items: { name: string; startMin: number | null }[];
  move: TravelMove | null;
  usualStart: number;
}): string[] {
  const t = copy.trip.travelDay.choice;
  const out: string[] = [];
  const timed = input.items.filter((i): i is { name: string; startMin: number } => i.startMin != null);
  if (input.note === "ride-moved" && timed.length) out.push(t.nowStarts(clock(toFive(Math.min(...timed.map((i) => i.startMin))))));
  if (input.note === "ride-changed") out.push(t.done);
  if (input.picked === "cheaper" && input.move) {
    const there = toFive(arrivalMin(input.usualStart, input.move));
    for (const i of timed) if (i.startMin < there - 5) out.push(t.tooEarly(i.name, clock(i.startMin), clock(there), clock(input.usualStart)));
  }
  return out;
}
