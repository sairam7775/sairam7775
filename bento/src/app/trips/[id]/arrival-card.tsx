import Link from "next/link";
import { ARRIVAL_HIDDEN, type ArrivalList } from "@/lib/trips/arrival";
import { copy } from "@/copy";
import { SubmitButton } from "@/components/form-controls";
import { dismissGap, tickArrival } from "./vault/actions";

const t = copy.trips.arrival;

/** "Arriving in Japan" on the trip page, until the day after they land: a
 *  list to tick, closed to one line so the day plan stays near the top.
 *  `day` is the day on show, to return to when the list is hidden or a
 *  tick fails;
 *  Bookings brings it back. */
export function ArrivalCard({ tripId, day, list }: { tripId: string; day: string | null; list: ArrivalList }) {
  if (list.hidden) return null;
  return (
    <details id="arrival" className="tile up group mt-3 bg-surface px-5 py-4">
      <summary className="flex min-h-9 cursor-pointer list-none items-center gap-x-3 [&::-webkit-details-marker]:hidden">
        <span aria-hidden className="text-[1.1rem] leading-none text-ink-3 transition-transform group-open:rotate-90 motion-reduce:transition-none">▸</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[0.95rem] font-bold leading-snug">{t.label}</span>
          {list.next && <span className="block text-[0.84rem] leading-snug text-ink-2">{t.next(list.next)}</span>}
        </span>
        <span className="mono shrink-0 text-[0.72rem] text-ink-3">{list.done === list.total ? t.allDone : t.progress(list.done, list.total)}</span>
      </summary>
      <div className="mt-3 grid gap-x-8 gap-y-5 sm:grid-cols-2">
        {list.groups.map((g) => (
          <section key={g.id} aria-label={g.title} className="min-w-0">
            <h3 className="mono text-[0.62rem] uppercase tracking-[0.1em] text-ink-3">{g.title}</h3>
            <ul className="mt-2 flex flex-col gap-3">
              {g.steps.map((s) => (
                <li key={s.id} className="flex items-start gap-2">
                  <form action={tickArrival} className="-ml-2 -mt-2 shrink-0">
                    <input type="hidden" name="tripId" value={tripId} />
                    <input type="hidden" name="step" value={s.id} />
                    <input type="hidden" name="done" value={s.done ? "0" : "1"} />
                    {day && <input type="hidden" name="day" value={day} />}
                    <button
                      role="checkbox"
                      aria-checked={s.done}
                      aria-labelledby={`arrival-${s.id}`}
                      aria-describedby={`arrival-${s.id}-detail`}
                      className="group/tick grid size-11 place-items-center rounded-full"
                    >
                      <span aria-hidden className={`grid size-6 place-items-center rounded-lg border-2 text-[0.85rem] font-bold leading-none ${s.done ? "border-accent bg-accent text-on-accent" : "border-ink-3 bg-surface group-hover/tick:bg-sunk"}`}>
                        {s.done ? "✓" : ""}
                      </span>
                    </button>
                  </form>
                  <div className="min-w-0 flex-1">
                    <p id={`arrival-${s.id}`} className={`text-[0.92rem] font-medium leading-snug ${s.done ? "text-ink-3 line-through" : "text-ink"}`}>{s.title}</p>
                    <p id={`arrival-${s.id}-detail`} className="mt-0.5 text-[0.84rem] leading-relaxed text-ink-2">{s.detail}</p>
                    <Link href={s.href} aria-label={t.showMeFor(s.title)} className="inline-flex min-h-9 items-center text-[0.84rem] font-medium text-accent-ink hover:underline">
                      {t.showMe}
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <form action={dismissGap} className="-mr-2 mt-3 flex justify-end">
        <input type="hidden" name="tripId" value={tripId} />
        <input type="hidden" name="gapKey" value={ARRIVAL_HIDDEN} />
        <input type="hidden" name="from" value="trip" />
        {day && <input type="hidden" name="day" value={day} />}
        <SubmitButton pending={copy.common.saving} className="min-h-9 rounded-full px-3 text-[0.84rem] text-ink-2 hover:bg-sunk">{t.hide}</SubmitButton>
      </form>
    </details>
  );
}
