/** A saved trip's rides, for the rail-pass check, and each saved day's
 *  money: entry fees and local fares (docs `60-direction/rail-passes-and-cash.md`).
 *  Worked out from the same computations the trip page already shows:
 *  travel days' trains (`tripTravelDays`), day trips there and back
 *  (`dayTravel`, `cityLeg`), and the hops between a day's saved stops,
 *  recomputed in their saved order (`travelFromGraph`). Whatever can't be
 *  worked out is named in `uncertain`, never dropped. Fares are per adult. */
import { cityLeg, type RouteLegAssessment } from "@/lib/engine/route";
import type { DatedRide } from "@/lib/engine/passes";
import { closedRideLine, followHop } from "@/lib/engine/timed-rides";
import { travelFromGraph } from "@/lib/engine/travel";
import { cannotGo, cityTrainMinutes, dayTravel, travelAsMove } from "@/lib/engine/travel-day";
import type { PlaceInput } from "@/lib/engine/types";
import type { Ride } from "@/lib/transit/types";
import { isCustomStop } from "@/lib/bento-man/custom-stop";
import { byRouteOrder, type TripState, type TripStore } from "@/lib/bento-man/store";
import { tripTravelDays } from "@/lib/bento-man/trip-view";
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
  const [travelDays, facts, graph] = await Promise.all([
    tripTravelDays(store, state),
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
  const dates = [...new Set([...travelDays.keys(), ...savedByDate.keys()])].sort();
  const route = [...state.cities].sort(byRouteOrder);
  const picks = new Set(state.trip.ridePicks ?? []);
  const trainMinutes = cityTrainMinutes(graph, factMap, picks);
  const nameOf = (id: string) => factMap.get(id)?.name ?? id;
  // A day trip's trains there or back. A way Bento can't route is named:
  // the planner counts no time for a day trip with either train unknown
  // (`travelAround`), but the journey is still made.
  const addTripLeg = (date: string, from: string, to: string) => {
    const leg = cityLeg(from, to, null, graph, factMap);
    if (leg.rides) addRides(date, leg.rides);
    else note(copy.plan.passes.noTravel(nameOf(from), nameOf(to)));
  };
  const travel = travelFromGraph(graph, { mobility: state.prefs.mobility });
  const placeCache = new Map<string, Promise<Map<string, PlaceInput>>>();
  const placesOf = (cityId: string) => {
    if (!placeCache.has(cityId)) placeCache.set(cityId, store.places(cityId).then((list) => new Map(list.map((p) => [p.id, p]))));
    return placeCache.get(cityId)!;
  };
  const days: DayMoney[] = [];

  for (const date of dates) {
    for (const leg of travelDays.get(date) ?? []) {
      // Shut for the season on this date: nobody rides it, or any after it.
      const shut = trainMinutes.closed?.(leg.fromCityId, leg.toCityId, false, date);
      if (shut) {
        note(closedRideLine(shut));
        break;
      }
      addLeg(date, leg);
    }
    const saved = savedByDate.get(date);
    // A saved day off the route on a date with no move: a day trip from the
    // bed, whether or not Bento knows its trains.
    const around = saved?.cityId ? dayTravel({ startDate: state.trip.startDate, endDate: state.trip.endDate, route, date, cityId: saved.cityId, trainMinutes }) : null;
    // A day nobody can be there: no train, no fare and no entry of it counts.
    const move = around && travelAsMove(around, saved!.cityId!, trainMinutes);
    if (move && cannotGo(move)) {
      note(closedRideLine((move.closed ?? move.closedAfter)!));
      continue;
    }
    const tripCity = around?.dayTrip ? saved!.cityId! : null;
    const bed = around?.bed ?? null;
    if (tripCity && bed) addTripLeg(date, bed, tripCity);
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
      // Stops in a hop Bento couldn't work out: that hop already names them.
      const inFailedHop = new Set<number>();
      for (let k = 1; k < items.length; k++) {
        const a = known[k - 1];
        const b = known[k];
        if (!a || !b) continue; // already named above
        const plain = travel(a, b);
        // As made at that hour: after the last local bus it is a taxi.
        const { startMin, durationMin } = items[k - 1];
        const leg = plain?.timed && startMin != null && durationMin != null ? followHop(startMin + durationMin, plain, date).leg : plain;
        if (!leg || !leg.rides) {
          note(copy.plan.passes.noTravel(items[k - 1].name, items[k].name));
          day.localFareKind = "estimate";
          inFailedHop.add(k - 1).add(k);
          continue;
        }
        addRides(date, leg.rides);
        day.localFaresJpy += leg.fareJpy;
        if (leg.fareKind === "estimate" || (leg.unpricedRides ?? 0) > 0) day.localFareKind = "estimate";
      }
      // A stop with no station: Bento can't count the trains to or from it,
      // whether or not it has neighbours (a day of that stop alone has no
      // hop to fail), so it is named on its own.
      known.forEach((p, k) => {
        if (p && !p.nearestStation && !inFailedHop.has(k)) {
          note(copy.plan.passes.noStation(items[k].name));
          day.localFareKind = "estimate";
        }
      });
      days.push(day);
    }
    if (tripCity && bed) addTripLeg(date, tripCity, bed);
  }
  return { rides, uncertain, days };
}
