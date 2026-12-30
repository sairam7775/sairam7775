import type { DayPlaceOption } from "./day-actions";

/** The places "Add a place" offers, for one opening of the sheet. Each
 *  opening reads the day again (it may have changed): until that read
 *  answers there is nothing to pick, a failed read leaves nothing to pick,
 *  and an answer meant for an earlier opening is dropped. So only the
 *  current day's places can be chosen. */
export type PlaceList = { opening: number; places: DayPlaceOption[] | null; error: string | null };

export function opened(opening: number): PlaceList {
  return { opening, places: null, error: null };
}

export function answered(list: PlaceList, opening: number, read: { places: DayPlaceOption[] } | { error: string }): PlaceList {
  if (opening !== list.opening) return list;
  return "error" in read ? { opening, places: null, error: read.error } : { opening, places: read.places, error: null };
}
