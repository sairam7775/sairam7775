import Link from "next/link";
import type { Gap, GapSeverity, NightCoverage } from "@/lib/vault/gaps";
import { dismissGap, restoreGap } from "./actions";
import { copy } from "@/copy";
import { SubmitButton } from "@/components/form-controls";
import { AskLink } from "../ask-link";

const t = copy.vault;

const SEVERITY: Record<GapSeverity, { label: string; tile: string; label_cls: string }> = {
  blocking: { label: t.severity.blocking, tile: "bg-ume-soft", label_cls: "text-ume" },
  closing: { label: t.severity.closing, tile: "bg-tamago-soft", label_cls: "text-tamago" },
  worth_knowing: { label: t.severity.worth_knowing, tile: "bg-surface", label_cls: "text-ink-3" },
};

const dayNum = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString(copy.locale, { day: "numeric", timeZone: "UTC" });

/** What is missing, or that nothing is: said only when everything was
 *  checked. Otherwise what was found, and that there may be more. */
export function GapList({ tripId, gaps, incomplete }: { tripId: string; gaps: Gap[]; incomplete: boolean }) {
  const words = incomplete ? t.notChecked : gaps.length ? null : t.nothingMissing;
  return (
    <>
      {words && (
        <section role={incomplete ? "status" : undefined} className="tile up mt-3 px-5 py-8 text-center">
          <p className="disp text-[1.15rem] font-bold">{words.title}</p>
          <p className="mx-auto mt-2 max-w-[42ch] text-[0.9rem] text-ink-2">{words.body}</p>
          {incomplete && (
            <Link href={`/trips/${tripId}/vault`} replace className="mt-4 inline-flex min-h-10 items-center rounded-full border border-rule bg-surface px-5 text-[0.88rem] font-medium">
              {copy.common.tryAgain}
            </Link>
          )}
        </section>
      )}
      {gaps.length > 0 && (
        <section aria-label={t.gapsLabel} className="mt-3 grid gap-3 sm:grid-cols-2">
          {gaps.map((g) => <GapCard key={g.key} tripId={tripId} gap={g} />)}
        </section>
      )}
    </>
  );
}

/** One bar per night, solid where covered and hatched where not, so the
 *  gap is visible before a word is read (§11). With no dates, a way to add
 *  them: the plan's edit panel, open there while a trip has none. A same-day
 *  trip (`sameDay`: dates set, same day) has dates and no nights: it says
 *  so, with nothing to add. An arrival date with no leaving date
 *  (`arrivalOnly`) says that is what's missing, with the same way to add it. */
export function CoverageRibbon({ tripId, nights, covered, sameDay, arrivalOnly = false }: { tripId: string; nights: NightCoverage[]; covered: number; sameDay: boolean; arrivalOnly?: boolean }) {
  if (!nights.length && sameDay) {
    return (
      <div className="box up px-5 py-6">
        <p className="text-[0.92rem] text-rice/80">{t.ribbon.sameDay}</p>
      </div>
    );
  }
  if (!nights.length) {
    return (
      <div className="box up px-5 py-6">
        <p className="text-[0.92rem] text-rice/80">{arrivalOnly ? t.ribbon.arrivalOnly : t.ribbon.noDates}</p>
        <Link href={`/trips/${tripId}#trip-edit`} className="mt-3 inline-flex min-h-10 items-center rounded-full border border-rice/40 px-4 text-[0.86rem] font-medium text-rice hover:bg-rice/10">
          {t.ribbon.addDates}
        </Link>
      </div>
    );
  }
  const first = nights[0].date;
  const last = nights[nights.length - 1].date;
  const fmt = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString(copy.locale, { day: "numeric", month: "short", timeZone: "UTC" });

  // One label per stretch of the same city, laid over the same grid.
  const runs: { cityName: string | null; span: number }[] = [];
  for (const n of nights) {
    const tail = runs[runs.length - 1];
    if (tail && tail.cityName === n.cityName) tail.span += 1;
    else runs.push({ cityName: n.cityName, span: 1 });
  }

  return (
    <div className="box up px-4 py-4 sm:px-5" style={{ animationDelay: ".1s" }}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="mono text-[0.62rem] uppercase tracking-[0.1em] text-rice/70">{t.ribbon.heading(fmt(first), fmt(last))}</span>
        <span className="mono text-[0.62rem] text-rice/70">{t.ribbon.covered(covered, nights.length)}</span>
      </div>

      <div className="mt-3 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${nights.length}, minmax(0, 1fr))` }}>
        {nights.map((n, i) =>
          n.covered ? (
            <span
              key={n.date}
              title={t.ribbon.night(fmt(n.date), n.bookingTitle ?? "")}
              className="grow h-11 rounded-xl bg-edamame"
              style={{ animationDelay: `${0.25 + i * 0.05}s` }}
            />
          ) : (
            <span
              key={n.date}
              title={t.ribbon.nothingBooked(fmt(n.date))}
              className="pop h-11 rounded-xl border-2 border-ume"
              style={{
                animationDelay: `${0.5 + i * 0.03}s`,
                backgroundImage: "repeating-linear-gradient(-45deg, var(--color-ume) 0 6px, transparent 6px 12px)",
              }}
            />
          ),
        )}
      </div>

      <div className="mt-2 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${nights.length}, minmax(0, 1fr))` }}>
        {nights.map((n) => (
          <span key={n.date} className={`mono text-center text-[0.62rem] ${n.covered ? "text-rice/60" : "font-medium text-ume-bright"}`}>
            {dayNum(n.date)}
          </span>
        ))}
      </div>

      <div className="mt-2.5 grid gap-1.5" style={{ gridTemplateColumns: runs.map((r) => `${r.span}fr`).join(" ") }}>
        {runs.map((r, i) => (
          <span key={`${r.cityName}-${i}`} className="mono border-t border-rice/25 pt-1.5 text-[0.62rem] text-rice/55">
            {r.cityName ?? t.ribbon.noCity}
          </span>
        ))}
      </div>
    </div>
  );
}

export function GapCard({ tripId, gap }: { tripId: string; gap: Gap }) {
  const s = SEVERITY[gap.severity];
  return (
    <div className={`tile up flex flex-col ${s.tile} p-5`}>
      <div className="flex items-baseline justify-between gap-2">
        <span className={`mono text-[0.6rem] uppercase tracking-[0.1em] ${s.label_cls}`}>{s.label}</span>
        {gap.daysLeft != null && (
          <span className="mono pop rounded-full bg-tamago-bright px-2.5 py-1 text-[0.64rem] font-medium text-lacquer">
            {gap.daysLeft === 0 ? t.today : t.daysLeft(gap.daysLeft)}
          </span>
        )}
      </div>
      <p className="disp mt-2 text-[1.15rem] font-bold leading-snug">{gap.title}</p>
      <p className="mt-2 flex-1 text-[0.88rem] leading-relaxed text-ink-2">{gap.detail}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {gap.actions.map((a) =>
          a.kind === "add_booking" ? (
            <a
              key={a.label}
              href={`/trips/${tripId}/vault?add=${encodeURIComponent(a.hint ?? "other")}${gap.date ? `&on=${gap.date}` : ""}${a.placeId ? `&place=${encodeURIComponent(a.placeId)}` : ""}${a.fromCityId ? `&from=${encodeURIComponent(a.fromCityId)}` : ""}${a.toCityId ? `&to=${encodeURIComponent(a.toCityId)}` : ""}#add-booking`}
              className="inline-flex min-h-10 items-center rounded-full bg-lacquer px-4 text-[0.84rem] font-medium text-rice"
            >
              {a.label}
            </a>
          ) : (
            <AskLink
              key={a.label}
              href={`/trips/${tripId}/vault?ask=${encodeURIComponent(gap.key)}#bento-man`}
              question={a.hint ?? a.label}
              className="inline-flex min-h-10 items-center rounded-full border border-rule bg-surface px-4 text-[0.84rem] font-medium hover:bg-sunk"
            >
              {a.label}
            </AskLink>
          ),
        )}
        <DismissForm tripId={tripId} gapKey={gap.key} />
      </div>
    </div>
  );
}

/** Quiet, and undoable from "you said were not a problem" below. `back`
 *  returns to the trip page, on the day it showed, instead of Bookings. */
export function DismissForm({ tripId, gapKey, back }: { tripId: string; gapKey: string; back?: { day: string | null } }) {
  return (
    <form action={dismissGap} className="-mr-2 ml-auto self-center">
      <input type="hidden" name="tripId" value={tripId} />
      <input type="hidden" name="gapKey" value={gapKey} />
      {back && <input type="hidden" name="from" value="trip" />}
      {back?.day && <input type="hidden" name="day" value={back.day} />}
      <SubmitButton pending={copy.common.saving} className="min-h-9 rounded-full px-3 text-[0.84rem] text-ink-2 hover:bg-sunk">{t.dismiss}</SubmitButton>
    </form>
  );
}

/** Everything set aside: gaps, luggage notes and busy seasons. */
export function DismissedGaps({ tripId, gaps }: { tripId: string; gaps: Pick<Gap, "key" | "title">[] }) {
  if (!gaps.length) return null;
  return (
    <details className="tile up mt-3 px-5 py-4">
      <summary className="cursor-pointer text-[0.86rem] text-ink-2">
        {t.dismissed(gaps.length)}
      </summary>
      <ul className="mt-3 flex flex-col gap-2">
        {gaps.map((g) => (
          <li key={`${g.key}:${g.title}`} className="flex flex-wrap items-baseline justify-between gap-2 text-[0.86rem] text-ink-2">
            <span>{g.title}</span>
            <form action={restoreGap}>
              <input type="hidden" name="tripId" value={tripId} />
              <input type="hidden" name="gapKey" value={g.key} />
              <SubmitButton pending={copy.common.saving} className="min-h-9 rounded-full px-3 text-[0.84rem] font-medium text-ink-2 underline underline-offset-2 hover:bg-sunk">{t.restore}</SubmitButton>
            </form>
          </li>
        ))}
      </ul>
    </details>
  );
}
