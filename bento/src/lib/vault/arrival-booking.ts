/** Which booking fixes when the traveller gets in on the trip's first day,
 *  for the planner (`DayInput.arrival`). Pure: the bookings as the store
 *  reads them (no reference, note or provider), the trip's start and its
 *  first city in, the arrival out.
 *
 *  Only the first day: later days start after a move the route models.
 *  A flight landing in another of the trip's cities adds the train on.
 *  Read from the booking's kind, dates and cities, never its title:
 *  - a flight from outside the trip's cities (no "from" city) that lands
 *    that day, wherever it lands: nobody sightsees before landing;
 *  - a flight or a booked ride (transport) into the first city that day,
 *    from anywhere but that city.
 *  A booking that gives a date but no time for getting in (only a start, or
 *  `ends_time_known` false) is an arrival with no time: Bento assumes none.
 *  Of several, the one that lets the day start latest; a known time wins
 *  over a missing one. */
import { arrivalAllowance } from "@/lib/engine/booked-arrival";
import { UNKNOWN_TRAIN_MIN } from "@/lib/engine/travel-day";
import type { BookedArrival } from "@/lib/engine/types";
import type { TicketLike } from "./match";

/** The train on from the city a flight lands in to the first stay's city,
 *  or null when Bento has none (`firstDayArrivals` guesses then). */
export type OnwardFrom = (landsIn: string) => BookedArrival["onward"] | null;

export function arrivalBooking(bookings: TicketLike[], trip: { startDate: string | null; firstCityId: string | null }, date: string, onward?: OnwardFrom): BookedArrival | undefined {
  if (!trip.startDate || date !== trip.startDate) return undefined;
  const dayBefore = new Date(Date.parse(`${date}T00:00:00Z`) - 864e5).toISOString().slice(0, 10);
  let best: BookedArrival | undefined;
  for (const b of bookings) {
    const kind = arrivalKind(b, trip.firstCityId);
    if (!kind) continue;
    // Stored wall time as if UTC: the date and clock are the string's own.
    const ends = b.endsAt ?? null;
    if (ends != null && ends.slice(0, 10) !== date) continue;
    // Only a start: that day, or the day before (an overnight flight). When
    // it gets in is unknown either way.
    if (ends == null && ![date, dayBefore].includes((b.startsAt ?? "").slice(0, 10))) continue;
    const timed = ends != null && b.endTimeKnown !== false;
    const atMin = timed ? Number(ends.slice(11, 13)) * 60 + Number(ends.slice(14, 16)) : null;
    // Landing in another of the trip's cities: the train on from it.
    const on = kind === "flight" && b.toCityId && b.toCityId !== trip.firstCityId && onward ? onward(b.toCityId) : null;
    const next: BookedArrival = { kind, atMin, ...(on ? { onward: on } : {}) };
    if (!best || later(next, best)) best = next;
  }
  return best;
}

function arrivalKind(b: TicketLike, firstCityId: string | null): BookedArrival["kind"] | null {
  if (b.type !== "flight" && b.type !== "transport") return null;
  const intoFirst = firstCityId != null && b.toCityId === firstCityId && b.cityId !== firstCityId;
  if (b.type === "flight" && (b.cityId == null || intoFirst)) return "flight";
  return intoFirst ? "ride" : null;
}

const floorOf = (a: BookedArrival) => (a.atMin == null ? -1 : a.atMin + arrivalAllowance(a.kind) + (a.onward?.min ?? 0));
const later = (a: BookedArrival, b: BookedArrival) => floorOf(a) > floorOf(b) || (floorOf(a) === floorOf(b) && a.kind === "flight" && b.kind !== "flight");

/** The first day's booked arrival for a trip, as every reader takes it:
 *  `plan_days`, `replan_day`, an edit and "Add a place", the day swap and
 *  the day's lines. The first stay is the route's first city with nights;
 *  a flight landing in another city takes the train on from there
 *  (`trainMinutes`, as the route's legs count it), or the cautious
 *  `UNKNOWN_TRAIN_MIN` guess when Bento has none. */
export function firstDayArrivals(input: {
  startDate: string | null;
  cities: { cityId: string; nights: number }[];
  bookings: TicketLike[];
  trainMinutes: (from: string, to: string) => number | null;
  cityName: (id: string) => string;
}): (date: string) => BookedArrival | undefined {
  const first = input.cities.find((c) => c.nights > 0)?.cityId ?? null;
  const onward: OnwardFrom = (landsIn) => (first ? { fromName: input.cityName(landsIn), toName: input.cityName(first), min: input.trainMinutes(landsIn, first) ?? UNKNOWN_TRAIN_MIN } : null);
  return (date) => arrivalBooking(input.bookings, { startDate: input.startDate, firstCityId: first }, date, onward);
}
