import { ChoiceButton, SubmitButton } from "@/components/form-controls";
import { copy } from "@/copy";
import type { RideChoice, RideWay, RouteLegAssessment } from "@/lib/engine/route";
import { clock } from "@/lib/bento-man/diff-text";
import { toFive } from "@/lib/engine/travel-day";
import { FocusNote } from "./focus-note";
import { chooseRide, retimeForRide } from "./ride-actions";

const t = copy.trip.travelDay.choice;
const yen = (n: number, estimate: boolean) => copy.plan.transit.yen(n.toLocaleString(copy.locale), estimate);
const wayLine = (w: RideWay) => {
  const duration = copy.time.duration(w.minutes);
  return w.fareJpy == null ? t.flight.noFare(duration) : t.way(duration, yen(w.fareJpy, w.fareKind !== "exact"));
};
const longer = (min: number) => copy.time.duration(Math.max(5, Math.round(min / 5) * 5));
const saving = (jpy: number) => Math.round(jpy / 100) * 100;

/** The two ways, the line under them, and the words for the choice. */
function shown(c: RideChoice) {
  if (c.kind === "ride") {
    return {
      label: t.label, group: t.group,
      ways: [["fastest", t.fastest, c.fastest], ["cheaper", t.cheaper, c.cheaper]] as const,
      difference: t.difference(yen(saving(c.fastest.fareJpy - c.cheaper.fareJpy), false), longer(c.cheaper.minutes - c.fastest.minutes)),
    };
  }
  const f = t.flight;
  const later = c.ground.minutes - c.flight.minutes;
  const dearer = c.ground.fareJpy != null && c.flight.fareJpy != null ? saving(c.ground.fareJpy - c.flight.fareJpy) : 0;
  return {
    label: f.label, group: f.group,
    ways: [["flight", f.flight, c.flight], ["ground", f.ground, c.ground]] as const,
    difference: [
      ...(later ? [f.faster(later > 0, longer(Math.abs(later)))] : []),
      ...(dearer ? [f.cheaper(dearer > 0, yen(Math.abs(dearer), false))] : []),
      f.airport,
    ].join(" "),
  };
}

/** Time or money, or whether to fly, on one journey: both ways, the picked
 *  one pressed, and how they differ. Nothing where there is only one way. */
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
  const { picked } = leg.choice;
  const { label, group, ways, difference } = shown(leg.choice);
  return (
    <form action={chooseRide} className="mt-2">
      <input type="hidden" name="tripId" value={tripId} />
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="from" value={leg.fromCityId} />
      <input type="hidden" name="to" value={leg.toCityId} />
      <p className="text-[0.86rem] font-medium text-ink">{label}</p>
      <div role="group" aria-label={group(fromName, toName)} className="mt-1.5 grid gap-2 sm:grid-cols-2">
        {ways.map(([way, name, w]) => (
          <ChoiceButton
            key={way}
            name="way"
            value={way}
            pressed={picked === way}
            className={`min-h-12 rounded-xl border px-3 py-2 text-left text-[0.9rem] leading-snug ${picked === way ? "border-accent bg-lacquer text-rice" : "border-rule text-ink hover:bg-sunk"}`}
          >
            <span className="block font-medium">{name}</span>
            <span className="mono block text-[0.78rem]">{wayLine(w)}</span>
          </ChoiceButton>
        ))}
      </div>
      <p className="mt-1.5 text-[0.82rem] leading-snug text-ink-2">
        {difference}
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
