import { ChoiceButton } from "@/components/form-controls";
import { copy } from "@/copy";
import type { RideWay, RouteLegAssessment } from "@/lib/engine/route";
import { chooseRide } from "./ride-actions";

const t = copy.trip.travelDay.choice;
const yen = (n: number, estimate: boolean) => copy.plan.transit.yen(n.toLocaleString(copy.locale), estimate);
const wayLine = (w: RideWay) => t.way(copy.time.duration(w.minutes), yen(w.fareJpy, w.fareKind !== "exact"));

/** Time or money on one journey: both ways, the picked one pressed, and
 *  what the cheaper one saves and costs in time. Nothing where there is no
 *  much cheaper way (engine/cheaper.ts). */
export function RideChoiceForm({ tripId, date, fromName, toName, leg }: {
  tripId: string;
  date: string;
  fromName: string;
  toName: string;
  leg: Pick<RouteLegAssessment, "fromCityId" | "toCityId" | "choice">;
}) {
  if (!leg.choice) return null;
  const { picked, fastest, cheaper } = leg.choice;
  const saved = Math.round((fastest.fareJpy - cheaper.fareJpy) / 100) * 100;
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
        {t.difference(yen(saved, false), copy.time.duration(longer))}
      </p>
    </form>
  );
}
