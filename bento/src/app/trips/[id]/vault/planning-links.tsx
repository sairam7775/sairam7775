"use client";

import Link from "next/link";
import { copy } from "@/copy";
import { track } from "@/lib/analytics/client";

const t = copy.vault;
const primary = "inline-flex min-h-11 items-center rounded-full bg-accent px-5 text-[0.9rem] font-medium text-on-accent hover:bg-accent-deep";

/** Bookings' main way out: back to the plan, where the days are planned.
 *  Counted by name, and whether the page was calm, only. */
export function BackToPlanLink({ tripId, calm }: { tripId: string; calm: boolean }) {
  return (
    <Link href={`/trips/${tripId}`} data-tour="back-to-plan" onClick={() => track("back_to_planning", { calm })} className={primary}>
      {t.backToPlan}
    </Link>
  );
}

/** In place of the ribbon and the gap cards before any day is planned and
 *  with nothing booked (`lib/vault/calm.ts`): nothing reads as blocking. */
export function VaultCalm({ tripId }: { tripId: string }) {
  return (
    <section aria-labelledby="vault-calm" className="tile up mt-5 px-5 py-6" style={{ animationDelay: ".1s" }}>
      <h2 id="vault-calm" className="disp text-[1.15rem] font-bold">{t.calm.title}</h2>
      <p className="mt-2 max-w-[56ch] text-[0.92rem] leading-relaxed text-ink-2">{t.calm.body}</p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <BackToPlanLink tripId={tripId} calm />
        {/* Opens the form where it is, as a gap card's Add a booking does. */}
        <a href={`/trips/${tripId}/vault?add=accommodation#add-booking`} className="inline-flex min-h-11 items-center rounded-full border border-rule bg-surface px-5 text-[0.9rem] font-medium hover:bg-sunk">
          {t.calm.add}
        </a>
      </div>
    </section>
  );
}
