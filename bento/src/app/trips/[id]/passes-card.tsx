import { copy } from "@/copy";
import type { MoneyRow, PassesView } from "@/lib/trips/passes-view";

const p = copy.trip.passes;
const m = copy.trip.money;

const tone: Record<string, string> = {
  pays: "bg-edamame-soft",
  check: "bg-tamago-soft",
  "does-not-pay": "bg-sunk",
};

const label = "mono text-[0.62rem] uppercase tracking-[0.1em] text-ink-3";

/** "Passes and money" (docs `10-product/rail-passes.md`): whether each JR
 *  pass pays on this plan's own trains, with the arithmetic, then what Bento
 *  planned per day in entries and local fares. Travel Bento couldn't work
 *  out comes first, once, so no verdict is read without it. Presentational:
 *  every figure and verdict comes from `passesView` / `moneyRows`. */
export function PassesCard({ view, money }: { view: PassesView; money: MoneyRow[] }) {
  const passes = view.rows;
  const anyCheck = passes.some((r) => r.kind === "pass" && r.verdict === "check");
  const anyEstimate = passes.some((r) => r.kind === "pass" && r.arithmetic.includes("~")) || money.some((d) => d.line.includes("~"));
  return (
    <section aria-label={p.label} className="tile up mt-4 px-5 py-4">
      <p className={label}>{p.label}</p>
      {view.notChecked && (
        <div className="mt-2 rounded-xl bg-tamago-soft px-3 py-2 text-[0.84rem] leading-snug text-ink">
          <p className="font-medium">{view.notChecked.lead}</p>
          <ul className="mt-1 flex list-disc flex-col gap-0.5 pl-5 text-ink-2">
            {view.notChecked.lines.map((line) => <li key={line}>{line}</li>)}
          </ul>
          {view.notChecked.whereToCheck && <p className="mt-1.5 font-medium">{view.notChecked.whereToCheck}</p>}
        </div>
      )}
      {passes.length === 0 ? null : passes.length === 1 && passes[0].kind === "none" ? (
        <p className="mt-2 text-[0.92rem] leading-snug text-ink-2">{passes[0].line}</p>
      ) : (
        <>
          <p className="mt-2 text-[0.86rem] leading-snug text-ink-2">{p.intro}</p>
          <ul className="mt-3 flex flex-col gap-4">
            {passes.map((r) =>
              r.kind === "none" ? null : (
                <li key={r.id} className="min-w-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <p className="text-[0.95rem] font-medium leading-snug">{r.name}</p>
                    <span className={`rounded-xl px-2.5 py-0.5 text-[0.82rem] font-medium leading-snug text-ink ${tone[r.verdict]}`}>{r.verdictLine}</span>
                  </div>
                  <p className="mono mt-1 text-[0.76rem] leading-snug text-ink-2 [overflow-wrap:anywhere]">{r.arithmetic}</p>
                  <p className="mt-0.5 text-[0.78rem] leading-snug text-ink-3">{p.window(r.windowLabel)}</p>
                  {r.stale && <p className="mt-1 text-[0.84rem] font-medium leading-snug text-ink">{r.stale}</p>}
                  {r.notChecked.length > 0 && (
                    <div className="mt-1.5 text-[0.82rem] leading-snug text-ink-2">
                      <p>{p.notChecked}</p>
                      <ul className="mt-0.5 flex list-disc flex-col gap-0.5 pl-5">
                        {r.notChecked.map((line) => <li key={line}>{line}</li>)}
                      </ul>
                    </div>
                  )}
                  {r.whereToCheck && <p className="mt-1.5 text-[0.82rem] font-medium leading-snug text-ink">{r.whereToCheck}</p>}
                  <p className="mt-1.5 text-[0.78rem] leading-snug text-ink-3">{p.askFor(r.nameJa)}</p>
                  <p className="mt-0.5 text-[0.78rem] leading-snug text-ink-3">{p.who(r.eligibility)}</p>
                  <p className="mt-0.5 text-[0.78rem] leading-snug text-ink-3">
                    {p.checked(r.checkedLabel)}{" "}
                    <a
                      href={r.source}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={p.sourceLabel(r.name)}
                      className="inline-flex min-h-6 items-center font-medium text-accent-ink hover:underline"
                    >
                      {p.source}
                    </a>
                  </p>
                </li>
              ),
            )}
          </ul>
          {!anyCheck && <p className="mt-3 text-[0.82rem] leading-snug text-ink-2">{p.whereToCheck}</p>}
        </>
      )}

      {money.length > 0 && (
        <div className="mt-4 border-t border-rule pt-3">
          <p className={label}>{m.label}</p>
          <ul className="mt-2 flex flex-col gap-1">
            {money.map((d) => (
              <li key={d.date} className="flex flex-wrap gap-x-3 text-[0.86rem] leading-snug">
                <span className="mono w-[5.5rem] shrink-0 text-[0.76rem] leading-[1.35rem] text-ink-3">{d.day}</span>
                <span className="min-w-0 flex-1 text-ink-2">{d.line}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[0.82rem] leading-snug text-ink-2">{m.notBudget}</p>
          <p className="mt-1 text-[0.82rem] leading-snug text-ink-2">{m.cash}</p>
          <p className="mt-1 text-[0.82rem] leading-snug text-ink-2">{m.cards}</p>
        </div>
      )}
      {anyEstimate && <p className="mt-3 text-[0.78rem] text-ink-3">{p.estimate}</p>}
    </section>
  );
}
