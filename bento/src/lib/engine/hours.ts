/** A place's hours on a date: its regular opensAt/closesAt, or the date's
 *  own hours when it has dated hours then (0046: a short New Year day).
 *  Every reader with a date goes through here once, at its entry, so the
 *  code after it reads opensAt/closesAt as before. A full closure
 *  (closedDates, closedWeekdays, closedYearly) is the filter's, and wins. */
import { closedYearlyOn } from "./closures";
import type { PlaceInput } from "./types";

export function hoursOn(p: PlaceInput, date: string): PlaceInput {
  const h = p.datedHours?.find((x) => x.date === date);
  if (!h) return p;
  // A dated entry is that day's published hours, not a season's shortest.
  // The list goes: the place is now that date's, so applying this again
  // (a hike's daylight cap taken after it, then the re-timer) changes nothing.
  return { ...p, opensAt: h.opens, closesAt: h.closes, hoursVary: false, hoursOnDate: date, datedHours: undefined };
}

/** The same for a map of places, as the re-timer and the day box hold them. */
export function placesOn(places: Map<string, PlaceInput>, date: string): Map<string, PlaceInput> {
  if (![...places.values()].some((p) => p.datedHours?.length)) return places;
  return new Map([...places].map(([id, p]) => [id, hoursOn(p, date)]));
}

/** Closed all day on the date: that weekday, a one-off date or a date every
 *  year. These win over hours on the date (the filter's rules, said once). */
export function fullyClosedOn(p: PlaceInput, date: string): boolean {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  return (p.closedWeekdays ?? []).includes(weekday) || (p.closedDates ?? []).includes(date) || closedYearlyOn(p, date) != null;
}
