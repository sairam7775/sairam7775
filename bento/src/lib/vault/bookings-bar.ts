import { copy } from "@/copy";
import type { GapReport } from "./gaps";

const t = copy.trip.bookingsBar;

/** The plan's one line about bookings: the most serious gap, else how the
 *  nights stand. "Every night has a bed" only when everything was checked.
 *  No nights asks for dates only when there are none: a same-day trip has its
 *  dates and simply no night to sleep. */
export function bookingsBarLine(r: Pick<GapReport, "gaps" | "coveredNights" | "totalNights" | "incomplete"> & Partial<Pick<GapReport, "sameDay">>): string {
  if (r.gaps[0]) return r.gaps[0].title;
  if (r.incomplete) return t.notChecked;
  if (r.totalNights > 0) return t.allBeds(r.coveredNights, r.totalNights);
  return r.sameDay ? t.sameDay : t.noDates;
}
