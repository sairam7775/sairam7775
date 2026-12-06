/** The "Passes and money" card's rows (docs `10-product/rail-passes.md`):
 *  the rail-pass check's results and a trip's day totals, put in words.
 *  Pure: every figure comes from the check (`checkPasses`) or the
 *  collector (`tripRides`); this only picks, orders and formats. */
import { copy } from "@/copy";
import type { PassResult, PassVerdict } from "@/lib/engine/passes";
import type { DayMoney } from "@/lib/trips/trip-rides";

const p = copy.trip.passes;

export interface PassRowOf {
  kind: "pass";
  id: string;
  family: string;
  name: string;
  /** What to ask for at a ticket office. */
  nameJa: string;
  days: number;
  verdict: PassVerdict;
  /** "Pays for itself on 9–13 Mar", "Doesn't pay on this plan", … */
  verdictLine: string;
  /** "~¥21,300 of JR fares it would cover · pass ¥17,000 · saves ~¥4,300" */
  arithmetic: string;
  window: { from: string; to: string };
  /** "9–13 Mar" */
  windowLabel: string;
  /** What the verdict leaves out: the rides the check couldn't settle, then the pass's rules Bento doesn't model. */
  notChecked: string[];
  /** On a "check" row: where to confirm it. */
  whereToCheck: string | null;
  /** The price is past its re-check age: confirm it on the pass page. */
  stale: string | null;
  source: string;
  checkedOn: string;
  /** "5 Dec 2026" */
  checkedLabel: string;
  eligibility: string;
}

export type PassRow = PassRowOf | { kind: "none"; line: string };

export interface MoneyRow {
  date: string;
  /** "Mon 9 Mar" */
  day: string;
  /** "entries ~¥2,400 · local fares ~¥900" (plus the stops with no price on record) */
  line: string;
}

const ORDER: Record<PassVerdict, number> = { pays: 0, check: 1, "does-not-pay": 2 };

const date = (d: string, opts: Intl.DateTimeFormatOptions) => new Date(`${d}T00:00:00Z`).toLocaleDateString(copy.locale, { ...opts, timeZone: "UTC" });

/** "9–13 Mar", "30 Mar – 2 Apr", "9 Mar". */
function span(from: string, to: string): string {
  const short = (d: string) => date(d, { day: "numeric", month: "short" });
  if (from === to) return short(from);
  if (from.slice(0, 7) === to.slice(0, 7)) return p.spanSameMonth(String(Number(from.slice(8))), short(to));
  return p.span(short(from), short(to));
}

const yen = (n: number, estimate: boolean) => p.yen(Math.abs(n).toLocaleString(copy.locale), estimate);

/** One row per pass family (the variant with the highest saving; the
 *  shorter on ties), ordered: pays, check, doesn't pay. No results: one
 *  "no JR pass covers this plan" row. */
export function passRows(results: PassResult[]): PassRow[] {
  const best = new Map<string, { r: PassResult; i: number }>();
  results.forEach((r, i) => {
    const had = best.get(r.pass.family);
    if (!had || r.saving > had.r.saving || (r.saving === had.r.saving && r.pass.days < had.r.pass.days)) best.set(r.pass.family, { r, i: had ? Math.min(had.i, i) : i });
  });
  const picked = [...best.values()].sort((a, b) => ORDER[a.r.verdict] - ORDER[b.r.verdict] || a.i - b.i).map(({ r }) => r);
  if (picked.length === 0) return [{ kind: "none", line: p.none }];

  return picked.map((r): PassRowOf => {
    const estimate = r.fareKind === "estimate";
    const windowLabel = span(r.window.from, r.window.to);
    const difference = r.saving > 0 ? p.saves(yen(r.saving, estimate)) : r.saving < 0 ? p.more(yen(r.saving, estimate)) : p.even;
    const verdictLine = r.verdict === "does-not-pay" ? p.verdict["does-not-pay"] : p.verdict[r.verdict](windowLabel);
    const checkedLabel = date(r.pass.checkedOn, { day: "numeric", month: "short", year: "numeric" });
    return {
      kind: "pass",
      id: r.pass.id,
      family: r.pass.family,
      name: r.pass.name,
      nameJa: r.pass.nameJa,
      days: r.pass.days,
      verdict: r.verdict,
      verdictLine,
      arithmetic: p.arithmetic(yen(r.coveredJpy, estimate), yen(r.pass.priceJpy, false), difference),
      window: r.window,
      windowLabel,
      notChecked: [...r.uncertain, ...r.pass.rulesNotModelled.filter((line) => !r.uncertain.includes(line))],
      whereToCheck: r.verdict === "check" ? p.whereToCheck : null,
      stale: r.stale ? p.stale(checkedLabel) : null,
      source: r.pass.source,
      checkedOn: r.pass.checkedOn,
      checkedLabel,
      eligibility: r.pass.eligibility,
    };
  });
}

export interface PassesView {
  /** Travel Bento couldn't work out (the collector's `uncertain`), named
   *  once for the whole trip and shown first: every verdict leaves it out. */
  notChecked: { lead: string; lines: string[]; whereToCheck: string | null } | null;
  rows: PassRow[];
}

/** The card's pass part: the rows, and the trip's unchecked travel once.
 *  With no pass results but unchecked travel, there are no rows: the card
 *  says Bento couldn't work out some trains, never that no pass covers them. */
export function passesView(results: PassResult[], uncertain: string[]): PassesView {
  const lines = [...new Set(uncertain)];
  if (lines.length === 0) return { notChecked: null, rows: passRows(results) };
  if (results.length === 0) return { notChecked: { lead: p.noneUnchecked, lines, whereToCheck: p.whereToCheck }, rows: [] };
  const rows = passRows(results).map((r) => (r.kind === "pass" ? { ...r, notChecked: r.notChecked.filter((line) => !lines.includes(line)) } : r));
  return { notChecked: { lead: p.tripNotChecked, lines, whereToCheck: null }, rows };
}

export interface MoneyFigures {
  date: string;
  /** "Mon 9 Mar" */
  day: string;
  /** "~¥2,400", or "¥0" */
  entries: string;
  /** "~¥900" when estimated */
  localFares: string;
  /** Entries plus local fares, "~¥3,300": "~" when either part is an estimate. */
  plannedTotal: string;
  /** Stops with no price on record. */
  unknown: number;
}

/** Each saved day's entry fees and local fares, formatted, with the stops
 *  that have no price on record. "~" on estimates: local fares when
 *  estimated, and any entry total above ¥0, since stored entry costs are kept
 *  only to the band (`engine/cost-band.ts`). */
export function moneyFigures(days: DayMoney[]): MoneyFigures[] {
  return days.map((d) => {
    const entriesEstimate = d.entriesJpy > 0;
    const faresEstimate = d.localFareKind === "estimate";
    return {
      date: d.date,
      day: date(d.date, { weekday: "short", day: "numeric", month: "short" }),
      entries: yen(d.entriesJpy, entriesEstimate),
      localFares: yen(d.localFaresJpy, faresEstimate),
      plannedTotal: yen(d.entriesJpy + d.localFaresJpy, entriesEstimate || faresEstimate),
      unknown: d.entriesUnknown,
    };
  });
}

/** The card's money rows: `moneyFigures` in one line a day. */
export function moneyRows(days: DayMoney[]): MoneyRow[] {
  const m = copy.trip.money;
  return moneyFigures(days).map((d) => ({
    date: d.date,
    day: d.day,
    line: `${m.day(d.entries, d.localFares)}${d.unknown > 0 ? m.unknown(d.unknown) : ""}`,
  }));
}
