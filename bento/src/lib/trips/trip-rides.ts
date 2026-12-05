/** A saved trip's rides, for the rail-pass check, and each saved day's
 *  money: entry fees and local fares (docs `60-direction/rail-passes-and-cash.md`).
 *  Worked out from the same computations the trip page already shows:
 *  travel days' trains (`tripTravelDays`), day trips there and back
 *  (`tripMoves`, `cityLeg`), and the hops between a day's saved stops,
 *  recomputed in their saved order (`travelFromGraph`). Whatever can't be
 *  worked out is named in `uncertain`, never dropped. Fares are per adult. */
import { cityLeg, type RouteLegAssessment } from "@/lib/engine/route";
import type { DatedRide } from "@/lib/engine/passes";
import { travelFromGraph } from "@/lib/engine/travel";
import type { PlaceInput } from "@/lib/engine/types";
import type { Ride } from "@/lib/transit/types";
import { isCustomStop } from "@/lib/bento-man/custom-stop";
import type { TripState, TripStore } from "@/lib/bento-man/store";
import { tripMoves, tripTravelDays } from "@/lib/bento-man/trip-view";
import { copy } from "@/copy";

export interface DayMoney {
  date: string;
  /** Entry fees of the day's stops with a cost on record. */
  entriesJpy: number;
  /** Stops with no cost on record (custom stops and places Bento no longer has too). */
  entriesUnknown: number;
  /** Fares between the day's stops; trains between cities are not in it. */
  localFaresJpy: number;
  localFareKind: "exact" | "estimate";
}

export interface TripRides {
  rides: DatedRide[];
  /** Travel Bento couldn't work out, named. */
  uncertain: string[];
  days: DayMoney[];
}

export async function tripRides(store: Pick<TripStore, "cities" | "graph" | "places">, state: TripState): Promise<TripRides> {
  const [travelDays, moves, facts, graph] = await Promise.all([
    tripTravelDays(store, state),
    tripMoves(store, state),
    store.cities(),
    store.graph(),
  ]);
  const factMap = new Map(facts.map((f) => [f.id, f]));
  const rides: DatedRide[] = [];
  const uncertain: string[] = [];
  const note = (line: string) => {
    if (!uncertain.includes(line)) uncertain.push(line);
  };
  // Each route numbers its fare runs from 1, so each gets its own journey.
  let journey = 0;
  const addRides = (date: string, list: Ride[]) => {
    if (!list.length) return;
    journey += 1;
    for (const r of list) rides.push({ ...r, date, journey });
  };
  const addLeg = (date: string, leg: RouteLegAssessment) => {
    if (leg.rides) addRides(date, leg.rides);
    else note(leg.summary);
  };

  const savedByDate = new Map(state.days.map((d) => [d.date, d]));
  const dates = [...new Set([...travelDays.keys(), ...moves.keys(), ...savedByDate.keys()])].sort();
  const travel = travelFromGraph(graph, { mobility: state.prefs.mobility });
  const placeCache = new Map<string, Promise<Map<string, PlaceInput>>>();
  const placesOf = (cityId: string) => {
    if (!placeCache.has(cityId)) placeCache.set(cityId, store.places(cityId).then((list) => new Map(list.map((p) => [p.id, p]))));
    return placeCache.get(cityId)!;
  };
  const days: DayMoney[] = [];

  for (const date of dates) {
    for (const leg of travelDays.get(date) ?? []) addLeg(date, leg);
    const saved = savedByDate.get(date);
    const move = moves.get(date);
    const tripCity = move?.dayTrip && saved?.cityId ? saved.cityId : null;
    if (tripCity) addLeg(date, cityLeg(move!.fromCityId, tripCity, null, graph, factMap));
    if (saved) {
      const places = saved.cityId ? await placesOf(saved.cityId) : new Map<string, PlaceInput>();
      const items = [...saved.items].sort((a, b) => a.sortOrder - b.sortOrder);
      const day: DayMoney = { date, entriesJpy: 0, entriesUnknown: 0, localFaresJpy: 0, localFareKind: "exact" };
      // A stop Bento can't place: a custom stop, or a place it no longer has.
      const known = items.map((i) => (isCustomStop(i.placeId) ? null : places.get(i.placeId) ?? null));
      known.forEach((p, k) => {
        if (p?.costJpy != null) day.entriesJpy += p.costJpy;
        else day.entriesUnknown += 1;
        if (!p) {
          note(copy.plan.passes.unknownStop(items[k].customName ?? items[k].name));
          day.localFareKind = "estimate";
        }
      });
      for (let k = 1; k < items.length; k++) {
        const a = known[k - 1];
        const b = known[k];
        if (!a || !b) continue; // already named above
        const leg = travel(a, b);
        if (!leg || !leg.rides) {
          note(copy.plan.passes.noTravel(items[k - 1].name, items[k].name));
          day.localFareKind = "estimate";
          continue;
        }
        addRides(date, leg.rides);
        day.localFaresJpy += leg.fareJpy;
        if (leg.fareKind === "estimate" || (leg.unpricedRides ?? 0) > 0) day.localFareKind = "estimate";
      }
      days.push(day);
    }
    if (tripCity) addLeg(date, cityLeg(tripCity, move!.fromCityId, null, graph, factMap));
  }
  return { rides, uncertain, days };
}
