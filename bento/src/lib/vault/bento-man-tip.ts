import { copy } from "@/copy";
import type { GapReport } from "./gaps";

const t = copy.vault.bentoMan;
const MAX_ASKS = 3;

export interface BentoManTip {
  tip: string;
  /** Questions he can take, one per gap: they fill the chat box, never send. */
  asks: { key: string; question: string }[];
}

/** What Bento Man says at the top of Bookings. The gaps arrive most
 *  serious first, so the tip is about the first one. `calm`: nothing is
 *  booked and no day is planned yet (`calm.ts`), so no gap is named: no
 *  rush, nothing recorded yet, and what comes first (dates, then the route,
 *  then the days; on a route whose every city Bento can't plan yet,
 *  `plannable: false`, nothing that waits on days; with something booked,
 *  `booked`, never "nothing recorded"). Never that nothing
 *  needs booking. UI words only: none of
 *  this reaches the model. Pure: gaps in, words out. */
export function bentoManTip(report: Pick<GapReport, "gaps" | "dismissed" | "coveredNights" | "totalNights"> & { incomplete?: boolean; dayTrip?: boolean }, opts: { calm: boolean; hasRoute: boolean; plannable?: boolean; booked?: boolean }): BentoManTip {
  if (opts.calm && opts.booked) return { tip: t.calmBooked, asks: [] };
  // No nights means no dates only when it isn't a day trip (dates, same day).
  const noDates = report.totalNights === 0 && !report.dayTrip;
  if (opts.calm) return { tip: noDates ? t.calmNoDates : !opts.hasRoute ? t.calmNoRoute : opts.plannable === false ? t.calmNotCovered : t.calm, asks: [] };
  const asks = report.gaps.flatMap((g) => {
    const q = g.actions.find((a) => a.kind === "ask_bento_man")?.hint;
    return q ? [{ key: g.key, question: q }] : [];
  }).slice(0, MAX_ASKS);

  const first = report.gaps[0];
  if (first) {
    const canHelp = first.actions.some((a) => a.kind === "ask_bento_man");
    return { tip: canHelp ? `${first.title} ${t.offer}` : first.title, asks };
  }
  if (noDates) return { tip: t.noDates, asks };
  if (report.incomplete) return { tip: t.notChecked, asks };
  if (report.totalNights === 0 && report.dismissed.length === 0) return { tip: t.dayTrip, asks };
  // "All covered" only when it is: a dismissed gap is still unbooked.
  const covered = report.dismissed.length === 0 && report.coveredNights >= report.totalNights;
  return { tip: covered ? t.allSet : t.setAside, asks };
}
