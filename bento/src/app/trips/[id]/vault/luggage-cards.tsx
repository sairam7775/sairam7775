import Link from "next/link";
import type { LuggageNote } from "@/lib/vault/luggage";
import { copy } from "@/copy";
import { DismissForm } from "./gap-cards";

const t = copy.vault;

/** What to know about big cases on each change of city, in the gap card's
 *  look but apart from the gaps: a note doesn't mean anything is missing. */
export function LuggageCards({ tripId, notes }: { tripId: string; notes: LuggageNote[] }) {
  if (!notes.length) return null;
  return (
    <section aria-label={t.luggage.label} className="mt-3 grid gap-3 sm:grid-cols-2">
      {notes.map((n) => (
        <div key={`${n.key}:${n.date}`} className="tile up flex flex-col bg-surface p-5">
          <span className="mono text-[0.6rem] uppercase tracking-[0.1em] text-ink-3">{t.severity.worth_knowing}</span>
          <p className="disp mt-2 text-[1.15rem] font-bold leading-snug">{n.title}</p>
          <p className="mt-2 flex-1 text-[0.88rem] leading-relaxed text-ink-2">{n.detail}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/guides/luggage" className="inline-flex min-h-10 items-center rounded-full bg-lacquer px-4 text-[0.84rem] font-medium text-rice">
              {t.luggage.showMe}
            </Link>
            <DismissForm tripId={tripId} gapKey={n.key} />
          </div>
        </div>
      ))}
    </section>
  );
}
