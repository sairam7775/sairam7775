/** Would a JR rail pass pay for itself on this plan? (Q7, docs
 *  `60-direction/rail-passes-and-cash.md`.) Pure: rides and dates in,
 *  verdicts with the arithmetic out. The verdict is the code's; Bento Man
 *  and the card only report it.
 *
 *  A ride is counted at the fare Bento charges it without a pass. Rides a
 *  band fare priced together (one `fareRun`) are one unit: covered only when
 *  every ride in it is covered, never split. Each route numbers its runs
 *  from 1, so the caller gives every route its own `journey` number: rides
 *  of one journey sharing a non-null `fareRun` are one run.
 *
 *  Windows: "pays" when the best window's low bound beats the price;
 *  "does-not-pay" only when no window's high bound reaches it and no window
 *  holds an unpriced ride; otherwise "check", reported on the window with the
 *  highest high bound among those that could beat the price, else among
 *  those holding an unpriced ride. */
import { copy } from "@/copy";
import { ESTIMATE_MARGIN, PASS_RECHECK_DAYS, RAIL_PASSES, type RailPass } from "@/lib/transit/passes";
import type { Ride } from "@/lib/transit/types";

export interface DatedRide extends Ride {
  /** "YYYY-MM-DD", the trip date it is ridden on. */
  date: string;
  /** The route this ride came from, unique within one call: `fareRun` ids
   *  repeat across routes, so runs are told apart by (journey, fareRun). */
  journey: number;
}

export type PassVerdict = "pays" | "does-not-pay" | "check";

export interface PassResult {
  pass: RailPass;
  window: { from: string; to: string };
  /** Fares of the covered rides and runs in the window, at face value. */
  coveredJpy: number;
  /** "exact" only when every covered ride had an exact fare. */
  fareKind: "exact" | "estimate";
  /** coveredJpy - priceJpy; may be negative. */
  saving: number;
  verdict: PassVerdict;
  /** Plain lines naming each ride or run in the window the check couldn't
   *  settle, then the pass's cap notes for covered rides in the window. */
  uncertain: string[];
  /** The price is past `PASS_RECHECK_DAYS`: the verdict is "check". */
  stale: boolean;
}

/** One fare: a ride priced alone, or a run of rides priced together. */
interface Unit {
  date: string;
  rides: DatedRide[];
}

type Cover = "covered" | "uncertain" | "none";

const DAY_MS = 86_400_000;

function dayNumber(date: string): number {
  return Math.floor(Date.parse(`${date}T00:00:00Z`) / DAY_MS);
}

function dateOf(day: number): string {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

function unitsOf(rides: DatedRide[]): Unit[] {
  const units: Unit[] = [];
  const runs = new Map<string, Unit>();
  for (const r of rides) {
    if (r.fareRun == null) {
      units.push({ date: r.date, rides: [r] });
      continue;
    }
    const key = `${r.journey}:${r.fareRun}`;
    const run = runs.get(key);
    if (run) run.rides.push(r);
    else {
      const unit = { date: r.date, rides: [r] };
      runs.set(key, unit);
      units.push(unit);
    }
  }
  return units;
}

function rideCover(r: Ride, pass: RailPass): Cover {
  const c = pass.coverage;
  if (c.excludeLines?.some((l) => r.line.includes(l))) return "none";
  // Before the operator and station checks: a rule not modelled may cover a
  // ride onto another operator's line (a JR train running through to Tobu).
  // Only a ride that starts or ends in the pass's area: one that passes
  // through it (Tokyo → Hakata past Kansai) can't be weighed against it.
  const touchesArea = !c.stations || c.stations.includes(r.fromStationId) || c.stations.includes(r.toStationId);
  if (touchesArea && c.uncertainLines?.some((l) => r.line.includes(l))) return "uncertain";
  if (r.operator == null || !c.operators.includes(r.operator)) return "none";
  if (c.stations && !(c.stations.includes(r.fromStationId) && c.stations.includes(r.toStationId))) return "none";
  return "covered";
}

interface Classified {
  unit: Unit;
  cover: Cover;
  /** Why it is uncertain, for the line naming it. */
  partRun: boolean;
  fareJpy: number;
  exact: boolean;
  unpriced: boolean;
  /** Cap notes for the covered rides in it. */
  notes: string[];
}

function capOf(r: Ride, pass: RailPass) {
  return pass.coverage.lineCaps?.find((c) => c.line === r.line);
}

/** The most the pass could save on this ride: its fare, or less where a cap
 *  says part of the fare is paid anyway, or where the ride leaves the
 *  pass's area (only the part inside can be saved). */
function cappedFare(r: Ride, pass: RailPass): number {
  const cap = capOf(r, pass);
  if (cap) return Math.min(r.fareJpy, cap.coveredJpy);
  const { stations, partFares } = pass.coverage;
  if (stations && partFares && rideCover(r, pass) === "uncertain") {
    const ends = [r.fromStationId, r.toStationId].filter((id) => stations.includes(id));
    const part = ends.length === 1 ? partFares[ends[0]] : undefined;
    if (part != null) return Math.min(r.fareJpy, part);
  }
  return r.fareJpy;
}

function classify(unit: Unit, pass: RailPass): Classified {
  const covers = unit.rides.map((r) => rideCover(r, pass));
  const all = (c: Cover) => covers.every((x) => x === c);
  const cover: Cover = all("covered") ? "covered" : all("none") ? "none" : "uncertain";
  return {
    unit,
    cover,
    partRun: cover === "uncertain" && unit.rides.length > 1 && !all("uncertain"),
    fareJpy: unit.rides.reduce((s, r) => s + cappedFare(r, pass), 0),
    notes: cover === "covered"
      ? [...new Set(unit.rides.flatMap((r) => {
          const cap = capOf(r, pass);
          return cap && r.fareJpy > cap.coveredJpy ? [cap.note] : [];
        }))]
      : [],
    exact: unit.rides.every((r) => r.fareExact && !r.unpriced),
    unpriced: unit.rides.some((r) => r.unpriced),
  };
}

function describe(c: Classified): string {
  const t = copy.plan.passes;
  const first = c.unit.rides[0];
  const last = c.unit.rides[c.unit.rides.length - 1];
  const lines = [...new Set(c.unit.rides.map((r) => r.line))].join(t.lineJoin);
  const ride = t.ride(first.fromName, last.toName, lines);
  if (c.cover === "covered") return t.unpriced(ride);
  return c.partRun ? t.partRun(ride) : t.notModelled(ride);
}

interface Tally {
  exact: number;
  estimated: number;
  uncertainExact: number;
  uncertainEstimated: number;
  unpriced: boolean;
  allExact: boolean;
  uncertain: string[];
}

function tally(units: Classified[]): Tally {
  const t: Tally = { exact: 0, estimated: 0, uncertainExact: 0, uncertainEstimated: 0, unpriced: false, allExact: true, uncertain: [] };
  for (const c of units) {
    if (c.cover === "none") continue;
    if (c.unpriced) t.unpriced = true;
    if (c.cover === "covered") {
      if (c.exact) t.exact += c.fareJpy;
      else {
        t.estimated += c.fareJpy;
        t.allExact = false;
      }
      if (c.unpriced) t.uncertain.push(describe(c));
      for (const n of c.notes) if (!t.uncertain.includes(n)) t.uncertain.push(n);
    } else {
      if (c.exact) t.uncertainExact += c.fareJpy;
      else t.uncertainEstimated += c.fareJpy;
      t.uncertain.push(describe(c));
    }
  }
  // A through fare over two trains (`Ride.twoTrainFare`): each ride above
  // counted its own fare, but without the pass the pair costs its saving
  // less. A pass covering some of the pair saves those fares less the
  // saving, never below nothing (the rest is bought on its own; with
  // nothing left to save, the through fare is bought anyway). The sure
  // part from the covered rides, the possible part from those it might
  // cover. Both rides are exact fares in no run, each a unit of its own.
  const pairs = new Map<string, { saving: number; covered: number; maybe: number }>();
  for (const c of units) {
    const r = c.unit.rides[0];
    if (c.cover === "none" || c.unit.rides.length !== 1 || !r.twoTrainFare) continue;
    const key = `${r.journey}:${r.twoTrainFare.id}`;
    const p = pairs.get(key) ?? { saving: r.twoTrainFare.savingJpy, covered: 0, maybe: 0 };
    if (c.cover === "covered") p.covered += c.fareJpy;
    else p.maybe += c.fareJpy;
    pairs.set(key, p);
  }
  for (const p of pairs.values()) {
    const sure = p.covered > 0 ? Math.max(0, p.covered - p.saving) : 0;
    const most = Math.max(0, p.covered + p.maybe - p.saving);
    t.exact -= p.covered - sure;
    t.uncertainExact -= p.maybe - (most - sure);
  }
  return t;
}

const low = (t: Tally) => t.exact + (1 - ESTIMATE_MARGIN) * t.estimated;

// Exact uncertain fares count at face value: the margin is only for
// estimates (controller ruling R1).
const high = (t: Tally) =>
  t.exact + (1 + ESTIMATE_MARGIN) * t.estimated + t.uncertainExact + (1 + ESTIMATE_MARGIN) * t.uncertainEstimated;

/** Candidate windows: each start date whose `days` fit in the trip, or the
 *  whole trip when it is shorter than the pass. */
function windowsOf(tripDates: string[], days: number): { from: string; to: string }[] {
  const sorted = [...new Set(tripDates)].sort();
  if (sorted.length === 0) return [];
  const end = dayNumber(sorted[sorted.length - 1]);
  const out = sorted
    .filter((d) => dayNumber(d) + days - 1 <= end)
    .map((d) => ({ from: d, to: dateOf(dayNumber(d) + days - 1) }));
  return out.length ? out : [{ from: sorted[0], to: sorted[sorted.length - 1] }];
}

const ORDER: Record<PassVerdict, number> = { pays: 0, check: 1, "does-not-pay": 2 };

export function checkPasses(rides: DatedRide[], tripDates: string[], today: string, passes: RailPass[] = RAIL_PASSES): PassResult[] {
  const trip = new Set(tripDates);
  const units = unitsOf(rides.filter((r) => trip.has(r.date)));
  const results: PassResult[] = [];

  for (const pass of passes) {
    const classified = units.map((u) => classify(u, pass));
    if (!classified.some((c) => c.cover !== "none")) continue;

    const windows = windowsOf(tripDates, pass.days).map((window) => ({
      window,
      t: tally(classified.filter((c) => c.unit.date >= window.from && c.unit.date <= window.to)),
    }));
    if (windows.length === 0) continue;

    // Best by the low bound, earliest on ties.
    const bestLow = windows.reduce((a, b) => (low(b.t) > low(a.t) ? b : a));
    const stale = dayNumber(today) - dayNumber(pass.checkedOn) > PASS_RECHECK_DAYS;
    // "Doesn't pay" must hold in every window the pass could start in, not
    // only the best-looking one: uncertainty elsewhere could still pay.
    const neverPays = windows.every((w) => high(w.t) <= pass.priceJpy && !w.t.unpriced);
    let verdict: PassVerdict;
    let chosen = bestLow;
    if (low(bestLow.t) > pass.priceJpy) verdict = "pays";
    else if (neverPays) verdict = "does-not-pay";
    else {
      // Report the window that could pay, with what makes it uncertain: the
      // highest high bound among windows whose figures could beat the price,
      // else among windows holding an unpriced ride (earliest on ties).
      verdict = "check";
      const over = windows.filter((w) => high(w.t) > pass.priceJpy);
      const pool = over.length ? over : windows.filter((w) => w.t.unpriced);
      chosen = pool.reduce((a, b) => (high(b.t) > high(a.t) ? b : a));
    }
    if (stale) verdict = "check";

    const { t, window } = chosen;
    const coveredJpy = t.exact + t.estimated;
    results.push({
      pass,
      window,
      coveredJpy,
      fareKind: t.allExact ? "exact" : "estimate",
      saving: coveredJpy - pass.priceJpy,
      verdict,
      uncertain: t.uncertain,
      stale,
    });
  }

  return results
    .map((r, i) => ({ r, i }))
    .sort((a, b) => ORDER[a.r.verdict] - ORDER[b.r.verdict] || a.i - b.i)
    .map(({ r }) => r);
}
