import { ChoiceButton, SubmitButton } from "@/components/form-controls";
import { copy } from "@/copy";
import type { RideWay, RouteLegAssessment } from "@/lib/engine/route";
import { clock } from "@/lib/bento-man/diff-text";
import { toFive } from "@/lib/engine/travel-day";
import { FocusNote } from "./focus-note";
import { chooseRide, retimeForRide } from "./ride-actions";

const t = copy.trip.travelDay.choice;
const yen = (n: number, estimate: boolean) => copy.plan.transit.yen(n.toLocaleString(copy.locale), estimate);
const wayLine = (w: RideWay) => t.way(copy.time.duration(w.minutes), yen(w.fareJpy, w.fareKind !== "exact"));

/** Time or money on one journey: both ways, the picked one pressed, and
 *  what the cheaper one saves and costs in time. Nothing where there is no
 *  much cheaper way (engine/cheaper.ts). */
export function RideChoiceForm({ tripId, date, fromName, toName, leg, saved }: {
  tripId: string;
  date: string;
  fromName: string;
  toName: string;
  leg: Pick<RouteLegAssessment, "fromCityId" | "toCityId" | "choice">;
  /** The traveller has just picked for this journey. */
  saved?: boolean;
}) {
  if (!leg.choice) return null;
  const { picked, fastest, cheaper } = leg.choice;
  const cheaperBy = Math.round((fastest.fareJpy - cheaper.fareJpy) / 100) * 100;
  const longer = Math.max(5, Math.round((cheaper.minutes - fastest.minutes) / 5) * 5);
  return (
    <form action={chooseRide} className="mt-2">
      <input type="hidden" name="tripId" value={tripId} />
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="from" value={leg.fromCityId} />
      <input type="hidden" name="to" value={leg.toCityId} />
      <p className="text-[0.86rem] font-medium text-ink">{t.label}</p>
      <div role="group" aria-label={t.group(fromName, toName)} className="mt-1.5 grid gap-2 sm:grid-cols-2">
        {([["fastest", t.fastest, fastest], ["cheaper", t.cheaper, cheaper]] as const).map(([way, label, w]) => (
          <ChoiceButton
            key={way}
            name="way"
            value={way}
            pressed={picked === way}
            className={`min-h-12 rounded-xl border px-3 py-2 text-left text-[0.9rem] leading-snug ${picked === way ? "border-accent bg-lacquer text-rice" : "border-rule text-ink hover:bg-sunk"}`}
          >
            <span className="block font-medium">{label}</span>
            <span className="mono block text-[0.78rem]">{wayLine(w)}</span>
          </ChoiceButton>
        ))}
      </div>
      <p className="mt-1.5 text-[0.82rem] leading-snug text-ink-2">
        {t.difference(yen(cheaperBy, false), copy.time.duration(longer))}
      </p>
      <FocusNote arrived={Boolean(saved)}>{saved ? t.done : null}</FocusNote>
    </form>
  );
}

/** Times the day again for the picked train, only when the traveller asks.
 *  It sends the day and the start the page showed: if either has changed,
 *  nothing is written. */
export function RideRetimeForm({ tripId, date, seen, startMin }: { tripId: string; date: string; seen: string; startMin: number }) {
  return (
    <form action={retimeForRide} className="mt-2">
      <input type="hidden" name="tripId" value={tripId} />
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="seen" value={seen} />
      <input type="hidden" name="start" value={startMin} />
      <SubmitButton pending={t.retiming} className="min-h-11 rounded-xl border border-rule px-3 py-2 text-[0.88rem] font-medium text-ink hover:bg-sunk">
        {t.retime(clock(toFive(startMin)))}
      </SubmitButton>
    </form>
  );
}
