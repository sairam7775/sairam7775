import type { BusyNote } from "@/lib/trips/busy-seasons";
import { copy } from "@/copy";
import { DismissForm } from "./vault/gap-cards";

/** The busy seasons a trip falls in, on the trip page until set aside.
 *  Bookings brings one back. `day` is the day on show, to return to. */
export function BusyCards({ tripId, day, notes }: { tripId: string; day: string | null; notes: BusyNote[] }) {
  if (!notes.length) return null;
  return (
    <section aria-label={copy.trips.busy.label} className="mt-3 flex flex-col gap-3">
      {notes.map((n) => (
        <div key={n.key} className="tile up bg-surface px-5 py-4">
          <p className="text-[0.95rem] font-bold leading-snug">{n.title}</p>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
            <p className="min-w-0 flex-1 basis-72 text-[0.88rem] leading-relaxed text-ink-2">{n.detail}</p>
            <DismissForm tripId={tripId} gapKey={n.key} back={{ day }} />
          </div>
        </div>
      ))}
    </section>
  );
}
