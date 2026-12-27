import { planDay, usualDayStart } from "./schedule";
import { planStay, sightsToHold, topSights } from "./stay-sight";
import type { ClosedRide } from "./timed-rides";
import { dayShare, travelAround, travelAsMove, type TrainMinutes } from "./travel-day";
import type { DayInput, DayPlan, LockedItem, PlaceInput, TravelFn, TravellerInput } from "./types";
import type { BudgetBand } from "@/lib/types";

export interface TripDay {
  date: string;
  cityId: string;
  locked?: LockedItem[];
  /** On a travel day, the city the traveller slept in the night before. */
  movingFrom?: string;
  /** The stay they sleep in that night (the route's city for the date).
   *  Absent: the day's own city. With a bed, a day in another city is a
   *  day trip from it, or a day on the way, timed as `travelDayMoves`
   *  times it. */
  bed?: string;
}

export interface TripInput {
  days: TripDay[];
  traveller: Omit<TravellerInput, "budgetBand">;
  /** D14: budget is per city, not per trip. */
  budgetByCity: Record<string, BudgetBand | null>;
  placesByCity: Record<string, PlaceInput[]>;
  travel: TravelFn;
  bookedPlaceIds?: string[];
  weights?: DayInput["weights"];
  /** Train minutes between two cities' hubs (`cityTrainMinutes`), for
   *  travel days. Null, or absent, allows a cautious time and says so. */
  trainMinutes?: (fromCityId: string, toCityId: string) => number | null;
}

export interface CityTotals {
  cityId: string;
  days: number;
  placesJpy: number;
  faresJpy: number;
  costJpy: number;
  fareKind: "exact" | "estimate";
}

export interface TripPlan {
  days: DayPlan[];
  byCity: CityTotals[];
  costJpy: number;
  fareKind: "exact" | "estimate";
}

/** The first of a trip's days whose travel can't be made on its date, a ride
 *  on the way being shut for the season; null when every one can. */
export function closedTravel(days: TripDay[], trains: TrainMinutes): { date: string; ride: ClosedRide } | null {
  for (const d of days) {
    const t = travelAround(d.bed ?? d.cityId, d.movingFrom ?? null, d.cityId, trains, d.date);
    const ride = t.closed ?? t.closedAfter;
    if (ride) return { date: d.date, ride };
  }
  return null;
}

/** Plans every day in order, so a place used on Tuesday is not offered
 *  again on Thursday, and totals cost per city — a ryokan night in one
 *  city must not read as overspending in another. A place pinned to one
 *  day is kept off every other day, so an earlier day can't take it first. */
export function planTrip(input: TripInput): TripPlan {
  const pinnedOn = new Map<string, string>();
  for (const d of input.days) for (const l of d.locked ?? []) if (!pinnedOn.has(l.placeId)) pinnedOn.set(l.placeId, d.date);

  // One rule for a date's travel with the chat's planner and the day box
  // (`travelAround`, as `travelDayMoves` uses it): a day trip loses its
  // trains there and back, a day on the way its ride on to the stay.
  const trains = input.trainMinutes ?? (() => null);
  const moveOf = (d: TripDay) => travelAsMove(travelAround(d.bed ?? d.cityId, d.movingFrom ?? null, d.cityId, trains, d.date), d.cityId, trains);
  // City by city: a place is in one city, so no stay's plan touches another's.
  const planned = new Map<TripDay, DayPlan>();
  for (const cityId of new Set(input.days.map((d) => d.cityId))) {
    const stay = input.days.filter((d) => d.cityId === cityId);
    const places = input.placesByCity[cityId] ?? [];
    const traveller = { ...input.traveller, budgetBand: input.budgetByCity[cityId] ?? null };
    const booked = () => input.bookedPlaceIds ?? [];
    const onlyDay = stay.length === 1;
    const plan = (lastChance?: string): DayPlan[] => {
      const used = new Set<string>();
      return stay.map((d, i) => {
        // The days still to plan in this city, a travel day counted by the
        // time its move leaves.
        const cityDaysLeft = stay.slice(i).reduce((s, x) => s + dayShare(input.traveller.pace, moveOf(x), usualDayStart(input.traveller.crowdTolerance)), 0);
        const pinnedElsewhere = [...pinnedOn].filter(([, date]) => date !== d.date).map(([id]) => id);
        const usedPlaceIds = [...used, ...pinnedElsewhere];
        const day = planDay({
          date: d.date,
          cityId,
          places,
          traveller,
          travel: input.travel,
          locked: d.locked,
          bookedPlaceIds: input.bookedPlaceIds,
          usedPlaceIds,
          weights: input.weights,
          cityDaysLeft,
          onlyDay,
          holdSights: onlyDay ? undefined : sightsToHold({
            cityId, places, traveller, booked, date: d.date, seen: new Set(usedPlaceIds),
            chances: d.date === lastChance ? [] : stay.slice(i + 1).map((x) => x.date),
          }),
          move: moveOf(d),
        });
        for (const it of day.items) used.add(it.placeId);
        return day;
      });
    };
    const top = topSights({ cityId, places, traveller, booked, dates: stay.map((d) => d.date), seen: new Set(pinnedOn.keys()) });
    const days = planStay(onlyDay ? [] : top.openOn, plan, (ps) => ps.some((p) => p.items.some((it) => top.ids.includes(it.placeId))));
    stay.forEach((d, i) => planned.set(d, days[i]));
  }
  const days = input.days.map((d) => planned.get(d)!);

  const byCityMap = new Map<string, CityTotals>();
  for (const p of days) {
    const c = byCityMap.get(p.cityId) ?? { cityId: p.cityId, days: 0, placesJpy: 0, faresJpy: 0, costJpy: 0, fareKind: "exact" as const };
    c.days++;
    c.placesJpy += p.placesJpy;
    c.faresJpy += p.faresJpy;
    c.costJpy += p.costJpy;
    if (p.fareKind === "estimate") c.fareKind = "estimate";
    byCityMap.set(p.cityId, c);
  }
  const byCity = [...byCityMap.values()];

  return {
    days,
    byCity,
    costJpy: byCity.reduce((s, c) => s + c.costJpy, 0),
    fareKind: byCity.some((c) => c.fareKind === "estimate") ? "estimate" : "exact",
  };
}
