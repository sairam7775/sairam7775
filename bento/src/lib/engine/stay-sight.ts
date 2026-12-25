import { hardFilter } from "./filter";
import { isMainSight } from "./schedule";
import type { PlaceInput, TravellerInput } from "./types";

/** The top sights a day in a stay of two days or more must hold
 *  (`DayInput.holdSights`), or undefined when none: the stay has one already,
 *  or a later chance to see it (owner, 25 December 2026). The stay's top
 *  sights are the highest-signature main sights the traveller can still
 *  visit on this day or on one of the `chances`, or has on another day. */
export function sightsToHold(input: {
  cityId: string;
  places: PlaceInput[];
  traveller: TravellerInput;
  date: string;
  /** The stay's other dates that still have to be planned. */
  chances: string[];
  /** Places on the trip's other days, pinned ones included. */
  seen: ReadonlySet<string>;
  /** Places they hold a ticket for on a date. */
  booked: (date: string) => string[];
}): string[] | undefined {
  const openOn = (date: string) => {
    const ctx = { date, weekday: new Date(`${date}T00:00:00Z`).getUTCDay(), bookedPlaceIds: new Set(input.booked(date)), usedPlaceIds: new Set<string>() };
    return (p: PlaceInput) => hardFilter(p, input.traveller, ctx) == null;
  };
  const today = openOn(input.date);
  const later = input.chances.map(openOn);
  const mains = input.places.filter((p) => p.cityId === input.cityId && isMainSight(p) && (input.seen.has(p.id) || today(p) || later.some((open) => open(p))));
  const top = Math.max(...mains.map((p) => p.signature));
  const tops = mains.filter((p) => p.signature === top);
  if (tops.some((p) => input.seen.has(p.id) || later.some((open) => open(p)))) return undefined;
  return tops.length ? tops.map((p) => p.id) : undefined;
}
