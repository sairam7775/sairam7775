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

/** A trip starting within this many days (Japan date) is never calm: with
 *  dates and nothing booked, its nights are urgent, planned days or not. */
export const SOON_DAYS = 14;

const daysFrom = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/** Calm while the trip has no dates or no day has a stop, whatever is
 *  already booked: a first booking made before the days are planned (the
 *  chat's one question after a first route leads here) must not turn the
 *  page into a wall of missing beds. Calm words never say nothing is booked
 *  when something is (the page lists it). Never calm on a guess: days or
 *  bookings that couldn't be read (null), or a gap check that couldn't read
 *  everything (`incomplete`), show the page as before, which says so. Never
 *  calm for a trip arriving within `SOON_DAYS` (or already started), even
 *  one with no leaving date yet. */
export function bookingsCalm({ startDate, endDate, today, plannedDays, bookings, incomplete = false }: {
  startDate: string | null;
  endDate: string | null;
  /** "YYYY-MM-DD", the date in Japan. */
  today: string;
  plannedDays: number | null;
  bookings: number | null;
  incomplete?: boolean;
}): boolean {
  if (incomplete || bookings == null) return false;
  if (!startDate) return true;
  if (daysFrom(today, startDate) <= SOON_DAYS) return false;
  // An arrival date and no leaving date: nothing can be planned yet, so calm
  // while the arrival is far off (above), as with no dates.
  if (!endDate) return true;
  return plannedDays === 0;
}
