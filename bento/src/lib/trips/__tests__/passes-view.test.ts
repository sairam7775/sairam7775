/** The "Passes and money" card's rows: the check's results and the day
 *  totals, put in words. */
import { describe, expect, it } from "vitest";
import type { PassResult, PassVerdict } from "@/lib/engine/passes";
import { RAIL_PASSES } from "@/lib/transit/passes";
import { copy } from "@/copy";
import { moneyRows, passRows } from "../passes-view";

const pass = (id: string) => RAIL_PASSES.find((p) => p.id === id)!;

function result(id: string, verdict: PassVerdict, coveredJpy: number, patch: Partial<PassResult> = {}): PassResult {
  const p = pass(id);
  return {
    pass: p,
    window: { from: "2026-03-09", to: "2026-03-13" },
    coveredJpy,
    fareKind: "exact",
    saving: coveredJpy - p.priceJpy,
    verdict,
    uncertain: [],
    stale: false,
    ...patch,
  };
}

describe("passRows", () => {
  it("shows one row per pass family: the variant that saves most", () => {
    const rows = passRows([
      result("jr-pass-7", "does-not-pay", 31_400),
      result("jr-pass-14", "does-not-pay", 33_000),
      result("jr-pass-21", "does-not-pay", 33_000),
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ kind: "pass", id: "jr-pass-7", days: 7 });
  });

  it("takes the shorter pass when two save the same", () => {
    const rows = passRows([
      result("jr-pass-14", "does-not-pay", 30_000, { saving: -20_000 }),
      result("jr-pass-7", "does-not-pay", 30_000, { saving: -20_000 }),
    ]);
    expect(rows[0]).toMatchObject({ kind: "pass", id: "jr-pass-7" });
  });

  it("orders passes that pay, then ones to check, then ones that don't", () => {
    const rows = passRows([
      result("jr-pass-7", "does-not-pay", 31_400),
      result("tokyo-wide-3", "check", 15_500),
      result("kansai-hiroshima-5", "pays", 21_300),
    ]);
    expect(rows.map((r) => (r.kind === "pass" ? r.id : r.kind))).toEqual(["kansai-hiroshima-5", "tokyo-wide-3", "jr-pass-7"]);
  });

  it("puts the arithmetic in words, with ~ only on estimates", () => {
    const [pays] = passRows([result("kansai-hiroshima-5", "pays", 21_300, { fareKind: "estimate" })]);
    const [doesNot] = passRows([result("jr-pass-7", "does-not-pay", 31_400)]);
    if (pays.kind !== "pass" || doesNot.kind !== "pass") throw new Error("expected pass rows");
    expect(pays.arithmetic).toBe(copy.trip.passes.arithmetic("~¥21,300", "¥17,000", copy.trip.passes.saves("~¥4,300")));
    expect(doesNot.arithmetic).toBe(copy.trip.passes.arithmetic("¥31,400", "¥50,000", copy.trip.passes.more("¥18,600")));
    expect(doesNot.arithmetic).not.toContain("~");
    expect(pays.verdictLine).toBe(copy.trip.passes.verdict.pays("9–13 Mar"));
    expect(doesNot.verdictLine).toBe(copy.trip.passes.verdict["does-not-pay"]);
  });

  it("sends a pass Bento can't settle to the ticket office, naming what it couldn't check", () => {
    const [row] = passRows([result("kansai-hiroshima-5", "check", 16_000, { uncertain: ["Kyoto → Hiroshima: one fare, and the pass covers only part of it."] })]);
    if (row.kind !== "pass") throw new Error("expected a pass row");
    expect(row.verdict).toBe("check");
    expect(row.whereToCheck).toBe(copy.trip.passes.whereToCheck);
    expect(row.notChecked).toContain("Kyoto → Hiroshima: one fare, and the pass covers only part of it.");
    expect(row.notChecked).toEqual(expect.arrayContaining(pass("kansai-hiroshima-5").rulesNotModelled));
  });

  it("says a price past its re-check age is to be confirmed on the official page", () => {
    const [row] = passRows([result("kansai-hiroshima-5", "check", 21_300, { stale: true })]);
    if (row.kind !== "pass") throw new Error("expected a pass row");
    expect(row.stale).toBe(copy.trip.passes.stale("5 Dec 2026"));
    expect(row.source).toBe(pass("kansai-hiroshima-5").source);
  });

  it("carries the source, checked date and who can buy it", () => {
    const [row] = passRows([result("jr-pass-7", "does-not-pay", 31_400)]);
    if (row.kind !== "pass") throw new Error("expected a pass row");
    expect(row).toMatchObject({ source: pass("jr-pass-7").source, checkedOn: "2026-12-05", checkedLabel: "5 Dec 2026", eligibility: pass("jr-pass-7").eligibility, whereToCheck: null, stale: null });
  });

  it("says no JR pass covers the plan when there are no results", () => {
    expect(passRows([])).toEqual([{ kind: "none", line: copy.trip.passes.none }]);
  });
});

describe("moneyRows", () => {
  it("gives each day its entries and local fares, ~ on estimates, and the stops with no price", () => {
    const rows = moneyRows([
      { date: "2026-03-09", entriesJpy: 2_400, entriesUnknown: 0, localFaresJpy: 900, localFareKind: "estimate" },
      { date: "2026-03-10", entriesJpy: 1_000, entriesUnknown: 2, localFaresJpy: 620, localFareKind: "exact" },
    ]);
    expect(rows).toEqual([
      { date: "2026-03-09", day: "Mon 9 Mar", line: copy.trip.money.day("¥2,400", "~¥900") },
      { date: "2026-03-10", day: "Tue 10 Mar", line: `${copy.trip.money.day("¥1,000", "¥620")}${copy.trip.money.unknown(2)}` },
    ]);
  });
});
