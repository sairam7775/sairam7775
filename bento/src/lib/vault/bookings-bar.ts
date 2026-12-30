import { copy } from "@/copy";
import type { GapReport } from "./gaps";

const t = copy.trip.bookingsBar;

/** The plan's one line about bookings: the most serious gap, else how the
 *  nights stand. "Every night has a bed" only when everything was checked. */
export function bookingsBarLine(r: Pick<GapReport, "gaps" | "coveredNights" | "totalNights" | "incomplete">): string {
  if (r.gaps[0]) return r.gaps[0].title;
  if (r.incomplete) return t.notChecked;
  return r.totalNights > 0 ? t.allBeds(r.coveredNights, r.totalNights) : t.noDates;
}
