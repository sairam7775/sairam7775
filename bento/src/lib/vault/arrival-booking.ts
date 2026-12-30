/** Which booking fixes when the traveller gets in on the trip's first day,
 *  for the planner (`DayInput.arrival`). Pure: the bookings as the store
 *  reads them (no reference, note or provider), the trip's start and its
 *  first city in, the arrival out.
 *
 *  Only the first day: later days start after a move the route models.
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
import type { BookedArrival } from "@/lib/engine/types";
import type { TicketLike } from "./match";

export function arrivalBooking(bookings: TicketLike[], trip: { startDate: string | null; firstCityId: string | null }, date: string): BookedArrival | undefined {
  if (!trip.startDate || date !== trip.startDate) return undefined;
  let best: BookedArrival | undefined;
  for (const b of bookings) {
    const kind = arrivalKind(b, trip.firstCityId);
    if (!kind) continue;
    // Stored wall time as if UTC: the date and clock are the string's own.
    const ends = b.endsAt ?? null;
    if ((ends ?? (b.startsAt ?? null))?.slice(0, 10) !== date) continue;
    const timed = ends != null && b.endTimeKnown !== false;
    const atMin = timed ? Number(ends.slice(11, 13)) * 60 + Number(ends.slice(14, 16)) : null;
    const next: BookedArrival = { kind, atMin };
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

const floorOf = (a: BookedArrival) => (a.atMin == null ? -1 : a.atMin + arrivalAllowance(a.kind));
const later = (a: BookedArrival, b: BookedArrival) => floorOf(a) > floorOf(b) || (floorOf(a) === floorOf(b) && a.kind === "flight" && b.kind !== "flight");
