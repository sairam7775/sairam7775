import { hardFilter } from "./filter";
import { isMainSight } from "./schedule";
import type { PlaceInput, TravellerInput } from "./types";

interface Stay {
  cityId: string;
  places: PlaceInput[];
  traveller: TravellerInput;
  /** Places on the trip's other days, pinned ones included. */
  seen: ReadonlySet<string>;
  /** Places they hold a ticket for on a date. */
  booked: (date: string) => string[];
}

/** A stay's top sights: the highest-signature main sights the traveller has
 *  `seen` or can still visit on one of `dates`; and which dates those are. */
export function topSights(stay: Stay & { dates: string[] }): { ids: string[]; openOn: string[] } {
  const mains = stay.places.filter((p) => p.cityId === stay.cityId && isMainSight(p));
  const open = stay.dates.map((date) => {
    const ctx = { date, weekday: new Date(`${date}T00:00:00Z`).getUTCDay(), bookedPlaceIds: new Set(stay.booked(date)), usedPlaceIds: new Set<string>() };
    return { date, ids: new Set(mains.filter((p) => hardFilter(p, stay.traveller, ctx) == null).map((p) => p.id)) };
  });
  const could = mains.filter((p) => stay.seen.has(p.id) || open.some((o) => o.ids.has(p.id)));
  const top = Math.max(...could.map((p) => p.signature));
  const ids = could.filter((p) => p.signature === top).map((p) => p.id);
  return { ids, openOn: open.filter((o) => ids.some((id) => o.ids.has(id))).map((o) => o.date) };
}

/** The top sights a day in a stay of two days or more must hold
 *  (`DayInput.holdSights`), or undefined when none: another day has one, or
 *  one of the `chances` (dates still to be planned) finds one open (owner,
 *  25 December 2026). One already on the day (`onDay`, a re-plan) isn't
 *  given up for a later chance. */
export function sightsToHold(stay: Stay & { date: string; chances: string[]; onDay?: string[] }): string[] | undefined {
  const { ids, openOn } = topSights({ ...stay, dates: [stay.date, ...stay.chances] });
  if (!ids.length || ids.some((id) => stay.seen.has(id))) return undefined;
  if (openOn.some((d) => d !== stay.date) && !ids.some((id) => stay.onDay?.includes(id))) return undefined;
  return ids;
}

/** The most earlier days tried when the last chance has no room. Each try
 *  plans the stay again. */
const EARLIER_DAYS_MAX = 7;

/** Plans a stay so that it has a top sight if any of its days can. `plan`
 *  leaves the sight to its last chance; when that day has no room for it
 *  (pins, a travel day), the stay is planned again with each earlier day it
 *  is open (`openOn`) taken as the last chance, the latest first. */
export function planStay<T>(openOn: string[], plan: (lastChance?: string) => T, hasTop: (planned: T) => boolean): T {
  const first = plan();
  if (hasTop(first)) return first;
  for (const date of openOn.slice(0, -1).reverse().slice(0, EARLIER_DAYS_MAX)) {
    const again = plan(date);
    if (hasTop(again)) return again;
  }
  return first;
}
