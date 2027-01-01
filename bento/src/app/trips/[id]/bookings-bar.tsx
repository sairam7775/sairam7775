import Link from "next/link";
import { copy } from "@/copy";
import type { GapReport } from "@/lib/vault/gaps";
import { bookingsBarLine } from "@/lib/vault/bookings-bar";

const t = copy.trip.bookingsBar;

/** The plan's way into Bookings, under the day strip: the most serious gap
 *  and a bar per night. `calm` (nothing booked, no day planned yet,
 *  `lib/vault/calm.ts`): a quiet way in, with no blocking count and no red
 *  nights, since planning the days comes first. */
export function BookingsBar({ tripId, gaps, calm }: { tripId: string; gaps: GapReport; calm: boolean }) {
  const blocking = calm ? 0 : gaps.blocking;
  return (
    <Link
      href={`/trips/${tripId}/vault`}
      data-tour="vault"
      className={`up lift mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-tile px-4 py-3 shadow-tile ${blocking ? "bg-ume-soft" : "bg-surface"}`}
      style={{ animationDelay: ".08s" }}
    >
      <span className={`mono text-[0.62rem] uppercase tracking-[0.1em] ${blocking ? "text-ume" : "text-ink-3"}`}>
        {blocking ? t.blocking(blocking) : t.label}
      </span>
      <span className="order-last min-w-0 basis-full text-[0.9rem] leading-snug sm:order-none sm:basis-auto sm:flex-1">
        {calm ? t.calm : bookingsBarLine(gaps)}
      </span>
      {!calm && gaps.totalNights > 0 && (
        <span aria-hidden className="flex shrink-0 gap-[3px]">
          {gaps.nights.map((n) => (
            <span key={n.date} className={`h-4 w-1.5 rounded-full ${n.covered ? "bg-edamame" : "bg-ume"}`} />
          ))}
        </span>
      )}
      <span className="ml-auto text-[0.85rem] font-medium text-accent-ink sm:ml-0">{t.open}</span>
    </Link>
  );
}
