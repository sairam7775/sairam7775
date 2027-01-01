/** Bookings is a side page: until a day is planned it doesn't present the
 *  trip's unbooked nights as blocking. A route just accepted has no planned
 *  day yet, so its every night reads as a missing bed; shown as red gap
 *  cards, that sent new travellers to book before they had planned anything.
 *  The gaps themselves are worked out as always (`gaps.ts`); only how the
 *  pages show them waits. Pure: counts in, a yes or no out. */

/** Days with at least one stop (a traveller's own stop counts). */
export function plannedDays(stopsPerDay: readonly number[]): number {
  return stopsPerDay.filter((n) => n > 0).length;
}

/** Calm while nothing is booked and either the trip has no dates or no day
 *  has a stop. Anything booked shows the gaps: "Nothing booked yet" would be
 *  false, and the traveller is booking. Never calm on a guess: days or
 *  bookings that couldn't be read (null), or a gap check that couldn't read
 *  everything (`incomplete`), show the page as before, which says so. */
export function bookingsCalm({ hasDates, plannedDays, bookings, incomplete = false }: { hasDates: boolean; plannedDays: number | null; bookings: number | null; incomplete?: boolean }): boolean {
  if (incomplete || bookings == null || bookings > 0) return false;
  if (!hasDates) return true;
  return plannedDays === 0;
}
