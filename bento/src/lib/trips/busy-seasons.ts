/** Japan's three busy seasons: when most of the country travels at once,
 *  so hotels and trains fill and prices rise. See
 *  docs/bento/60-direction/busy-seasons.md. Pure: dates in, words out.
 *
 *  The dates are JR's own peak periods for 2026-27 (every Nozomi seat
 *  reserved: https://railway.jr-central.co.jp/nozomi/, checked 11 December
 *  2026), used every year and worded "about". Check them each January,
 *  when JR publishes the next ones. */
import { copy } from "@/copy";

export type BusySeasonId = "new-year" | "golden-week" | "obon";

export interface BusySeason {
  id: BusySeasonId;
  /** What a dismissal is kept under: this season, this year. */
  key: string;
  /** "YYYY-MM-DD", both included. */
  start: string;
  end: string;
}

export interface BusyNote {
  key: string;
  title: string;
  detail: string;
}

const SEASONS: { id: BusySeasonId; from: string; to: string }[] = [
  { id: "golden-week", from: "04-24", to: "05-06" },
  { id: "obon", from: "08-07", to: "08-16" },
  { id: "new-year", from: "12-25", to: "01-05" },
];

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** The seasons any day from `start` to `end` falls in, soonest first: the
 *  first time round of each, so no range gives more than three. */
export function busySeasons(start: string, end: string): BusySeason[] {
  if (!DATE.test(start) || !DATE.test(end) || end < start) return [];
  // The first one not over by `start` began, at the earliest, the year
  // before (New Year) and, at the latest, the year after.
  const first = Number(start.slice(0, 4)) - 1;
  const year = (n: number) => String(n).padStart(4, "0");
  return SEASONS.flatMap(({ id, from, to }) => {
    for (let y = first; y <= first + 2; y++) {
      const season = { id, key: `busy:${id}:${y}`, start: `${year(y)}-${from}`, end: `${year(to < from ? y + 1 : y)}-${to}` };
      if (season.end >= start) return season.start <= end ? [season] : [];
    }
    return [];
  }).sort((a, b) => a.start.localeCompare(b.start));
}

/** The seasons a month ("YYYY-MM") has any of, for a trip with no dates yet. */
export const busyInMonth = (month: string): BusySeason[] => busySeasons(`${month}-01`, `${month}-31`);

/** The seasons a trip of `days` days from `start` falls in. */
export function busyInDays(start: string, days: number): BusySeason[] {
  if (!DATE.test(start)) return [];
  const last = new Date(Date.parse(`${start}T00:00:00Z`) + (days - 1) * 86_400_000);
  return Number.isNaN(last.getTime()) ? [] : busySeasons(start, last.toISOString().slice(0, 10));
}

const t = copy.trips.busy;
const day = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString(copy.locale, { day: "numeric", month: "short", timeZone: "UTC" });

/** What to say about a season: the trip is in it, or (`rough`) might be. */
export function busyWords(season: BusySeason, rough = false): { title: string; detail: string } {
  return {
    title: (rough ? t.roughTitle : t.title)(t.names[season.id], day(season.start), day(season.end)),
    detail: rough ? t.roughDetail : t.details[season.id],
  };
}

/** A trip's cards: the seasons still ahead or under way, and those set
 *  aside. Never gaps: a season doesn't mean anything is missing. */
export function busyNotes(trip: {
  start: string | null;
  end: string | null;
  /** Today in Japan, "YYYY-MM-DD". */
  today: string;
  dismissed: Set<string>;
}): { live: BusyNote[]; dismissed: BusyNote[] } {
  if (!trip.start || !trip.end || trip.end < trip.today) return { live: [], dismissed: [] };
  const notes = busySeasons(trip.start, trip.end)
    .filter((s) => s.end >= trip.today)
    .map((s) => ({ key: s.key, ...busyWords(s) }));
  return {
    live: notes.filter((n) => !trip.dismissed.has(n.key)),
    dismissed: notes.filter((n) => trip.dismissed.has(n.key)),
  };
}
