/** Prepare the accepted itinerary for the trip page, keeping engine calls
 *  outside components. Stored days override the route's date allocation. */
import { allocateDates, cityLeg, type RouteLegAssessment } from "@/lib/engine/route";
import { dayStats } from "@/lib/engine/day-stats";
import { cityTrainMinutes, dayTravel, toFive, travelDayMoves, travelDayOrigins } from "@/lib/engine/travel-day";
import { clock } from "./diff";
import type { TravelMove } from "@/lib/engine/types";
import { showsMainSights } from "@/lib/trips/route-card";
import { copy } from "@/copy";
import type { CoverageTier } from "@/lib/types";
import { byRouteOrder, type TripState, type TripStore } from "./store";
import { isCustomStop } from "./custom-stop";
import { arrivalFloor, type ArrivalFloor } from "@/lib/engine/booked-arrival";
import { firstDayArrivals } from "@/lib/vault/arrival-booking";
import type { TicketLike } from "@/lib/vault/match";

/** Each travel day's trains, from Bento's own train data, worked out again
 *  from the accepted route so they always match it, and date by date the
 *  way the planner's move is (`travelDayMoves`): from the stay slept in the
 *  night before to the city the day is saved in. When that city isn't the
 *  stay arriving that date (Himeji, on the way), the ride on to the stay
 *  follows, after the day. A zero-night city on the route with no day saved
 *  on a travel date is never on the way: the planner moves straight to the
 *  stay, and so does the card. */
export async function tripTravelDays(store: Pick<TripStore, "cities" | "graph">, state: TripState) {
  const out = new Map<string, RouteLegAssessment[]>();
  const sorted = [...state.cities].sort(byRouteOrder);
  if (sorted.length < 2) return out;
  const [list, graph] = await Promise.all([store.cities(), store.graph()]);
  const facts = new Map(list.map((f) => [f.id, f]));
  const picks = new Set(state.trip.ridePicks ?? []);
  const leg = (a: string, b: string, stay: string) => cityLeg(a, b, stay, graph, facts, picks);
  const { startDate, endDate } = state.trip;
  const arriving = new Map<string, string>();
  for (const c of allocateDates(startDate, sorted, endDate)) if (c.nights > 0 && c.arriveDate) arriving.set(c.arriveDate, c.cityId);
  const savedCity = new Map(state.days.filter((d) => d.cityId).map((d) => [d.date, d.cityId!]));
  for (const [date, from] of travelDayOrigins(startDate, sorted, endDate)) {
    const stay = arriving.get(date);
    if (!stay) continue;
    const day = savedCity.get(date) ?? stay;
    // A day in any other city, another stay of the route included, is on
    // the way, as the planner times it (`dayTravel`). A day kept in the
    // city slept in has the move after it (`travelDayParts`).
    const via = day !== stay && day !== from ? day : null;
    out.set(date, via ? [leg(from, via, stay), leg(via, stay, stay)] : [leg(from, stay, stay)]);
  }
  return out;
}

/** The rides there and back of the day trip saved on `date`, for its
 *  cards; null when it isn't one. As Bento suggests, whatever the trip's
 *  own moves picked, like the planner's time for them (`cityTrainMinutes`).
 *  A day whose way in or out is shut has none: the page says that instead
 *  (`closedDayLine`). One date only, since the page shows one. */
export async function dayTripRides(store: Pick<TripStore, "cities" | "graph">, state: TripState, date: string | null): Promise<{ there: RouteLegAssessment; back: RouteLegAssessment } | null> {
  const cityId = state.days.find((d) => d.date === date)?.cityId;
  if (!date || !cityId) return null;
  const { startDate, endDate } = state.trip;
  const route = [...state.cities].sort(byRouteOrder);
  // Whether it is a day trip, and from which bed, needs no train.
  const around = dayTravel({ startDate, endDate, route, date, cityId, trainMinutes: () => null });
  if (!around?.dayTrip) return null;
  const { bed } = around;
  const [list, graph] = await Promise.all([store.cities(), store.graph()]);
  const facts = new Map(list.map((f) => [f.id, f]));
  const { closed } = cityTrainMinutes(graph, facts);
  if (closed?.(bed, cityId, true, date) || closed?.(cityId, bed, true, date)) return null;
  return { there: cityLeg(bed, cityId, null, graph, facts), back: cityLeg(cityId, bed, null, graph, facts) };
}

/** The first day's booked arrival with a time, as the planner takes it
 *  (`firstDayArrivals`, with that date's move for a day trip), for the
 *  saved day's lines. Null without one. */
export async function tripArrival(store: Pick<TripStore, "cities" | "graph">, state: TripState, bookings: TicketLike[]): Promise<ArrivalFloor | null> {
  const date = state.trip.startDate;
  if (!date || !bookings.length) return null;
  const sorted = [...state.cities].sort(byRouteOrder);
  const [list, graph] = await Promise.all([store.cities(), store.graph()]);
  const facts = new Map(list.map((f) => [f.id, f]));
  const trains = cityTrainMinutes(graph, facts, new Set(state.trip.ridePicks ?? []));
  const arrival = firstDayArrivals({ startDate: date, cities: sorted, bookings, trainMinutes: trains, cityName: (id) => facts.get(id)?.name ?? id })(date);
  const cityId = state.days.find((d) => d.date === date)?.cityId ?? sorted.find((c) => c.nights > 0)?.cityId;
  const move = cityId ? travelDayMoves(date, state.trip.endDate, sorted, trains)(date, cityId) : undefined;
  return arrivalFloor(arrival, move);
}

/** Each date's travel (a travel day's move, a day trip's trains there and
 *  back), worked out from the accepted route the way the planner does
 *  (`travelDayMoves`), for the day box and its travel card. */
export async function tripMoves(store: Pick<TripStore, "cities" | "graph">, state: TripState): Promise<Map<string, TravelMove>> {
  // A one-stay trip too: nobody moves, but a day trip off the route has
  // its trains there and back (review R1, 29 Nov 2026).
  const out = new Map<string, TravelMove>();
  const sorted = [...state.cities].sort(byRouteOrder);
  if (!sorted.length) return out;
  const [facts, graph] = await Promise.all([store.cities(), store.graph()]);
  const moveOn = travelDayMoves(state.trip.startDate, state.trip.endDate, sorted, cityTrainMinutes(graph, new Map(facts.map((f) => [f.id, f])), new Set(state.trip.ridePicks ?? [])));
  for (const [date, meta] of tripDates(state)) {
    const m = meta.cityId ? moveOn(date, meta.cityId) : undefined;
    if (m) out.set(date, m);
  }
  return out;
}

/** The travel-day card's line: the time the plan allows for the move, to
 *  five minutes, since it is an allowance, not a timetable. With a guessed
 *  train in it (`TravelMove.guessed`, the first or the ride on) it gives no
 *  figure: the train card says there is no train in
 *  Bento's data, and the plan's warning says the guess, once. */
export function travelMoveLine(move: TravelMove, fromName: string, flies = false, waitMin = 0): string {
  if (move.guessed) return copy.trip.travelDay.moveUnknown(fromName, flies);
  return copy.trip.travelDay.move(fromName, copy.time.duration(Math.round(((move.beforeMin ?? move.minutes) + waitMin) / 5) * 5), flies);
}

/** After an edit lifted a travel day's start to the arrival (the address
 *  carries only `note=start-lifted`), the line the page shows, from the
 *  saved day. Null when there is no move or no timed stop. */
export function startLiftedLine(move: TravelMove | null | undefined, items: { startMin: number | null }[], fromName: string): string | null {
  const starts = items.map((i) => i.startMin).filter((m): m is number => m != null);
  if (!move || !starts.length) return null;
  return copy.plan.warnings.liftedStart(clock(toFive(Math.min(...starts))), fromName);
}

/** What the day box shows about how well Bento knows the day's city: the
 *  chip's words, whether the day can be edited and re-planned (not in a
 *  city Bento can't plan), whether it is the "can't plan here" box, and
 *  whether it carries the main-sights line. Anything unknown reads as not
 *  covered. */
export function dayCoverage(meta: { cityId: string | null; tier: string }, stops: number) {
  const tier = (meta.tier in copy.coverage ? meta.tier : "stub") as CoverageTier;
  return {
    words: copy.coverage[tier],
    editable: Boolean(meta.cityId) && tier !== "stub",
    uncovered: tier === "stub",
    mainSights: showsMainSights(tier, stops),
  };
}

/** Every date of the trip with its city: the route's, or a stored day's own. */
function tripDates(state: TripState) {
  const cityById = new Map(state.cities.map((c) => [c.cityId, c]));
  const dates = new Map<string, { cityId: string | null; cityName: string; tier: string }>();
  for (const c of allocateDates(state.trip.startDate, [...state.cities].sort(byRouteOrder), state.trip.endDate)) {
    for (const d of c.dates) dates.set(d, { cityId: c.cityId, cityName: cityById.get(c.cityId)?.name ?? c.cityId, tier: cityById.get(c.cityId)?.tier ?? "stub" });
  }
  for (const d of state.days) {
    // The day's own city first: a day trip's city is often not on the route.
    const c = d.cityId ? cityById.get(d.cityId) : null;
    dates.set(d.date, { cityId: d.cityId, cityName: d.city?.name ?? c?.name ?? d.cityId ?? "—", tier: d.city?.tier ?? c?.tier ?? "stub" });
  }
  return dates;
}

/** `moves` (`tripMoves`): a travel day is measured against the day less
 *  its move, as it was planned. Without them, every day is a whole day. */
export function buildTripView(state: TripState, requested: string | null, moves?: Map<string, TravelMove> | null) {
  const dates = tripDates(state);
  const dayList = [...dates.entries()].sort(([a], [b]) => a.localeCompare(b));
  const daysByDate = new Map(state.days.map((d) => [d.date, d]));
  const statsByDate = new Map(state.days.map((d) => [d.date, dayStats(d.items, state.prefs.pace, moves?.get(d.date)?.minutes ?? 0)]));
  const selected = requested && dates.has(requested) ? requested : dayList[0]?.[0] ?? null;
  const selectedDay = selected ? daysByDate.get(selected) : undefined;
  // Keep the public place names paired with the saved day data. A missing
  // mapName means the place is no longer in places_public, so the box hides its link.
  const dayItems = selectedDay?.items.map((item) => ({
    placeId: item.placeId,
    name: item.name,
    mapName: item.mapName ?? null,
    nameJa: item.nameJa ?? null,
    startMin: item.startMin,
    durationMin: item.durationMin,
    locked: item.locked,
    reason: item.reason,
    reasonTerms: item.reasonTerms,
    arriveMode: item.arriveMode,
    arriveMinutes: item.arriveMinutes,
    arriveDetail: item.arriveDetail,
    // A stop the traveller named that Bento doesn't know (0036).
    unchecked: isCustomStop(item.placeId),
  }));
  const selectedMeta = selected ? dates.get(selected)! : null;
  const stats = selectedDay ? statsByDate.get(selectedDay.date)! : null;
  return { dayList, statsByDate, selected, selectedDay, dayItems, selectedMeta, stats };
}
