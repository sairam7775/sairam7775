import { describe, expect, it } from "vitest";
import { checkPasses, type DatedRide } from "@/lib/engine/passes";
import { ESTIMATE_MARGIN, PASS_RECHECK_DAYS, RAIL_PASSES, type RailPass } from "@/lib/transit/passes";
import { buildGraph, ridesOf, route } from "@/lib/transit/graph";
import { edges, stations } from "@/lib/transit/seed";

/** A ride as the engine hands it over, with only what a test needs to say. */
function ride(date: string, over: Partial<DatedRide>): DatedRide {
  return {
    date,
    journey: 0,
    operator: "jr-west",
    line: "JR Kyoto Line · Special Rapid",
    fromStationId: "kyoto",
    toStationId: "osaka",
    fromName: "Kyoto",
    toName: "Osaka",
    fareJpy: 0,
    fareExact: true,
    fareRun: null,
    unpriced: false,
    ...over,
  };
}

function pass(over: Partial<RailPass>): RailPass {
  return {
    id: "test-area",
    family: "test-area",
    name: "Test Area Pass",
    nameJa: "テストエリアパス",
    days: 5,
    priceJpy: 17_000,
    coverage: { operators: ["jr-west"] },
    checkedOn: "2026-12-05",
    source: "https://example.com/pass",
    eligibility: "Visitors on a foreign passport.",
    rulesNotModelled: [],
    ...over,
  };
}

/** `n` consecutive dates from 1 March 2027. */
function days(n: number): string[] {
  return Array.from({ length: n }, (_, i) => `2027-03-${String(i + 1).padStart(2, "0")}`);
}

const TODAY = "2026-12-05";

describe("checkPasses", () => {
  it("says a pass pays when its covered fares beat its price, with the window", () => {
    const trip = days(5);
    const rides = [
      ride(trip[0], { fareJpy: 3640, line: "JR Haruka", fromStationId: "kansai-airport", fromName: "Kansai Airport", toStationId: "kyoto", toName: "Kyoto" }),
      ride(trip[1], { fareJpy: 10_420, line: "Sanyo Shinkansen · Nozomi", fromStationId: "shin-osaka", fromName: "Shin-Osaka", toStationId: "hiroshima", toName: "Hiroshima" }),
      ride(trip[4], { fareJpy: 7240, line: "Sanyo Shinkansen · Nozomi", fromStationId: "hiroshima", fromName: "Hiroshima", toStationId: "himeji", toName: "Himeji" }),
    ];
    const [r] = checkPasses(rides, trip, TODAY, [pass({})]);
    expect(r.coveredJpy).toBe(21_300);
    expect(r.fareKind).toBe("exact");
    expect(r.saving).toBe(4300);
    expect(r.verdict).toBe("pays");
    expect(r.window).toEqual({ from: trip[0], to: trip[4] });
    expect(r.uncertain).toEqual([]);
    expect(r.stale).toBe(false);
  });

  it("leaves the Nozomi out of the national pass, so it doesn't pay", () => {
    const national = pass({
      id: "jr-pass-7", family: "jr-pass", days: 7, priceJpy: 50_000,
      coverage: { operators: ["jr-east", "jr-central", "jr-west"], excludeLines: ["Nozomi", "Mizuho"] },
    });
    const trip = days(7);
    const rides = [
      ride(trip[0], { operator: "jr-central", line: "Tokaido Shinkansen · Nozomi", fareJpy: 13_320, fromStationId: "tokyo", fromName: "Tokyo", toStationId: "kyoto", toName: "Kyoto" }),
      ride(trip[2], { line: "Tokaido–Sanyo Shinkansen · Hikari", fareJpy: 4740, fromStationId: "kyoto", fromName: "Kyoto", toStationId: "himeji", toName: "Himeji" }),
    ];
    const [r] = checkPasses(rides, trip, TODAY, [national]);
    expect(r.coveredJpy).toBe(4740);
    expect(r.verdict).toBe("does-not-pay");
    expect(r.uncertain).toEqual([]);
    expect(r.saving).toBe(4740 - 50_000);
  });

  it("says check when estimated fares could land either side of the price", () => {
    const trip = days(5);
    const rides = [
      ride(trip[0], { fareJpy: 9000, fareExact: false, fareRun: 1 }),
      ride(trip[1], { fareJpy: 8500, fareExact: false, fareRun: 1 }),
    ];
    const [r] = checkPasses(rides, trip, TODAY, [pass({})]);
    expect(r.coveredJpy).toBe(17_500);
    expect(r.fareKind).toBe("estimate");
    // 17,500 × 0.9 = 15,750 ≤ 17,000 < 17,500 × 1.1 = 19,250
    expect(r.verdict).toBe("check");
  });

  it("never counts a fare run the pass covers only part of, and names it", () => {
    const trip = days(5);
    const rides = [
      ride(trip[0], { fareJpy: 1520, fareExact: false, fareRun: 1, line: "JR Kyoto Line", fromStationId: "kyoto", fromName: "Kyoto", toStationId: "osaka", toName: "Osaka" }),
      ride(trip[0], { fareJpy: 0, fareExact: false, fareRun: 1, line: "JR Kobe Line", fromStationId: "osaka", fromName: "Osaka", toStationId: "kobe", toName: "Kobe" }),
    ];
    const [r] = checkPasses(rides, trip, TODAY, [pass({ coverage: { operators: ["jr-west"], stations: ["kyoto", "osaka"] } })]);
    expect(r.coveredJpy).toBe(0);
    expect(r.uncertain).toHaveLength(1);
    expect(r.uncertain[0]).toContain("Kyoto");
    expect(r.uncertain[0]).toContain("Kobe");
    // Even counted in full, ~¥1,520 can't reach ¥17,000.
    expect(r.verdict).toBe("does-not-pay");
  });

  it("never says doesn't pay while a covered ride in the window has no fare", () => {
    const trip = days(5);
    const rides = [
      ride(trip[0], { fareJpy: 2000, line: "JR Nara Line" }),
      ride(trip[1], { fareJpy: 0, fareExact: false, fareRun: 1, unpriced: true, line: "JR Sanyo Line", fromStationId: "hiroshima", fromName: "Hiroshima", toStationId: "miyajimaguchi", toName: "Miyajimaguchi" }),
    ];
    const [r] = checkPasses(rides, trip, TODAY, [pass({})]);
    expect(r.coveredJpy * (1 - ESTIMATE_MARGIN)).toBeLessThanOrEqual(17_000);
    expect(r.verdict).toBe("check");
    expect(r.uncertain).toHaveLength(1);
    expect(r.uncertain[0]).toContain("Miyajimaguchi");
  });

  it("lists a ride under a rule Bento doesn't model as uncertain, not covered", () => {
    const trip = days(5);
    const rides = [
      ride(trip[0], { fareJpy: 10_770, line: "Tokaido–Sanyo Shinkansen · Nozomi", fromStationId: "kyoto", fromName: "Kyoto", toStationId: "hiroshima", toName: "Hiroshima" }),
      ride(trip[1], { fareJpy: 580 }),
    ];
    const [r] = checkPasses(rides, trip, TODAY, [pass({ coverage: { operators: ["jr-west"], uncertainLines: ["Tokaido–Sanyo"] } })]);
    expect(r.coveredJpy).toBe(580);
    expect(r.uncertain).toHaveLength(1);
    expect(r.uncertain[0]).toContain("Hiroshima");
    // 580 + 10,770 (exact, at face value) still under 17,000, but it's a rule Bento hasn't checked:
    // the verdict rests on the arithmetic, which says it can't pay.
    expect(r.verdict).toBe("does-not-pay");
  });

  it("keeps a rule not modelled to rides that start or end in the pass's area", () => {
    // Tokyo → Hakata runs through the Kansai–Hiroshima area but starts and
    // ends outside it: not a ride the area pass can be weighed against.
    const trip = days(5);
    const rides = [ride(trip[0], { fareJpy: 22_220, operator: "jr-central", line: "Tokaido–Sanyo Shinkansen · Nozomi", fromStationId: "tokyo", fromName: "Tokyo", toStationId: "hakata", toName: "Hakata" })];
    const area = pass({ coverage: { operators: ["jr-west"], stations: ["kyoto", "hiroshima"], uncertainLines: ["Tokaido–Sanyo"] } });
    // Nothing it covers, nothing uncertain: the pass isn't listed at all.
    expect(checkPasses(rides, trip, TODAY, [area])).toEqual([]);
    // From inside the area, it still is uncertain.
    const [inside] = checkPasses([ride(trip[0], { fareJpy: 10_770, line: "Tokaido–Sanyo Shinkansen · Nozomi", fromStationId: "kyoto", fromName: "Kyoto", toStationId: "hakata", toName: "Hakata" })], trip, TODAY, [area]);
    expect(inside.uncertain).toHaveLength(1);
  });

  it("counts a ride that leaves the pass's area for no more than the part inside it", () => {
    // The Kansai–Hiroshima pass pays for Tokyo → Hiroshima only from
    // Shin-Osaka (¥9,890), not the whole ¥18,380: on its own it can't pay
    // for a ¥17,000 pass.
    const g = buildGraph(stations, edges);
    const trip = days(5);
    const area = RAIL_PASSES.filter((p) => p.id === "kansai-hiroshima-5");
    const ridden = (from: string, to: string, day: number) =>
      ridesOf(route(g, from, to)!).map((r) => ({ ...r, date: trip[day], journey: day }));
    for (const [from, to] of [["tokyo", "hiroshima"], ["hiroshima", "tokyo"], ["shinagawa", "hiroshima"]]) {
      const [r] = checkPasses(ridden(from, to, 0), trip, TODAY, area);
      expect([from, to, r.verdict, r.uncertain.length]).toEqual([from, to, "does-not-pay", 1]);
    }
    // There and back it could: ¥19,780 at the most.
    expect(checkPasses([...ridden("tokyo", "hiroshima", 0), ...ridden("hiroshima", "tokyo", 3)], trip, TODAY, area)[0].verdict).toBe("check");
    // Inside the area the whole fare counts: from Kyoto the pass covers the
    // local train to Shin-Osaka too.
    expect(checkPasses([...ridden("kyoto", "hiroshima", 0), ...ridden("hiroshima", "kyoto", 3)], trip, TODAY, area)[0].verdict).toBe("check");
  });

  it("caps every seeded ride that leaves the Kansai–Hiroshima area, at the seeded fare of the part inside", () => {
    const { uncertainLines, stations: inside, partFares } = RAIL_PASSES.find((p) => p.id === "kansai-hiroshima-5")!.coverage;
    const leaving = edges.filter((e) => uncertainLines!.some((l) => e.line.includes(l)) && inside!.includes(e.to) && !inside!.includes(e.from));
    expect(leaving.length).toBeGreaterThan(0);
    for (const e of leaving) expect([e.from, e.to, partFares?.[e.to] != null]).toEqual([e.from, e.to, true]);
    // From the east the part inside starts at Shin-Osaka; from the west
    // (Hakata) it ends at Hiroshima.
    const fare = (a: string, b: string) => edges.find((e) => e.from === a && e.to === b && e.line.includes("Nozomi"))!.fareJpy;
    for (const [id, yen] of Object.entries(partFares ?? {})) {
      expect([id, yen]).toEqual([id, id === "kyoto" ? fare("kyoto", "hiroshima") : fare("shin-osaka", id)]);
    }
  });

  it("counts the Nagasaki trains under the Japan Rail Pass: it covers JR Kyushu", () => {
    const g = buildGraph(stations, edges);
    const trip = days(7);
    const rides = ridesOf(route(g, "hakata", "nagasaki")!).map((r) => ({ ...r, date: trip[0], journey: 0 }));
    expect(rides.map((r) => r.operator)).toEqual(["jr-kyushu", "jr-kyushu"]);
    const [r] = checkPasses(rides, trip, TODAY, RAIL_PASSES.filter((p) => p.id === "jr-pass-7"));
    expect(r.coveredJpy).toBe(5960);
    expect(r.uncertain).toEqual([]);
  });

  it("picks the best window of the pass's days, earliest on a tie", () => {
    const trip = days(10);
    const rides = [
      ride(trip[0], { fareJpy: 3000 }),
      ride(trip[5], { fareJpy: 4000 }),
      ride(trip[6], { fareJpy: 4000 }),
      ride(trip[7], { fareJpy: 4000 }),
    ];
    const [r] = checkPasses(rides, trip, TODAY, [pass({ days: 3, priceJpy: 10_000 })]);
    expect(r.window).toEqual({ from: trip[5], to: trip[7] });
    expect(r.coveredJpy).toBe(12_000);
    expect(r.verdict).toBe("pays");

    const tie = checkPasses([ride(trip[1], { fareJpy: 500 }), ride(trip[8], { fareJpy: 500 })], trip, TODAY, [pass({ days: 3 })]);
    expect(tie[0].window).toEqual({ from: trip[0], to: trip[2] });
  });

  it("returns nothing without rides", () => {
    expect(checkPasses([], days(5), TODAY, [pass({})])).toEqual([]);
  });

  it("returns nothing for a pass that covers none of the rides", () => {
    const trip = days(3);
    const rides = [ride(trip[0], { operator: "tokyo-metro", line: "Ginza Line", fareJpy: 210 })];
    expect(checkPasses(rides, trip, TODAY, [pass({})])).toEqual([]);
  });

  it("takes the whole trip as the window when the trip is shorter than the pass", () => {
    const trip = days(3);
    const national = pass({ days: 7, priceJpy: 50_000, coverage: { operators: ["jr-west"] } });
    const [r] = checkPasses([ride(trip[1], { fareJpy: 4740 })], trip, TODAY, [national]);
    expect(r.window).toEqual({ from: trip[0], to: trip[2] });
    expect(r.coveredJpy).toBe(4740);
    expect(r.verdict).toBe("does-not-pay");
  });

  it("turns any verdict into check once the price is past its re-check age", () => {
    const trip = days(5);
    const rides = [ride(trip[0], { fareJpy: 30_000 })];
    const checked = "2025-12-04";
    const fresh = checkPasses(rides, trip, "2026-12-04", [pass({ checkedOn: checked })]);
    expect(fresh[0].stale).toBe(false);
    expect(fresh[0].verdict).toBe("pays");
    const old = checkPasses(rides, trip, "2026-12-05", [pass({ checkedOn: checked })]);
    expect(old[0].stale).toBe(true);
    expect(old[0].verdict).toBe("check");
    expect(PASS_RECHECK_DAYS).toBe(365);
  });

  it("keeps two routes' runs apart even when their run ids repeat", () => {
    // Each route numbers its runs from 1, so two legs on one day can both be run 1.
    const trip = days(5);
    const rides = [
      ride(trip[0], { journey: 1, fareJpy: 9000, fareExact: false, fareRun: 1, fromStationId: "kyoto", toStationId: "osaka" }),
      ride(trip[0], { journey: 2, fareJpy: 9000, fareExact: false, fareRun: 1, fromStationId: "osaka", fromName: "Osaka", toStationId: "kobe", toName: "Kobe" }),
    ];
    const [r] = checkPasses(rides, trip, TODAY, [pass({ coverage: { operators: ["jr-west"], stations: ["kyoto", "osaka"] } })]);
    expect(r.coveredJpy).toBe(9000);
    expect(r.uncertain).toEqual([]);
  });

  it("never lets an unpriced route absorb the priced route before it", () => {
    // Codex F2: both routes number their run 1; the second is unpriced (¥0) and not covered.
    const trip = days(5);
    const rides = [
      ride(trip[0], { journey: 1, fareJpy: 9000, fareExact: false, fareRun: 1 }),
      ride(trip[0], { journey: 2, fareJpy: 0, fareExact: false, fareRun: 1, unpriced: true, operator: "jr-west", fromStationId: "osaka", fromName: "Osaka", toStationId: "kobe", toName: "Kobe" }),
    ];
    const [r] = checkPasses(rides, trip, TODAY, [pass({ priceJpy: 5000, coverage: { operators: ["jr-west"], stations: ["kyoto", "osaka"] } })]);
    expect(r.coveredJpy).toBe(9000);
    expect(r.uncertain).toEqual([]);
    expect(r.verdict).toBe("pays");
  });

  it("keeps two rides of one run in one journey together, wherever they sit", () => {
    const trip = days(5);
    const rides = [
      ride(trip[0], { journey: 3, fareJpy: 1520, fareExact: false, fareRun: 2, line: "JR Kyoto Line", fromStationId: "kyoto", fromName: "Kyoto", toStationId: "osaka", toName: "Osaka" }),
      // Another journey's ride, also numbered run 2, sits between the two.
      ride(trip[0], { journey: 4, fareJpy: 580, fareExact: false, fareRun: 2, line: "JR Kyoto Line", fromStationId: "osaka", fromName: "Osaka", toStationId: "kyoto", toName: "Kyoto" }),
      ride(trip[0], { journey: 3, fareJpy: 0, fareExact: false, fareRun: 2, line: "JR Kobe Line", fromStationId: "osaka", fromName: "Osaka", toStationId: "kobe", toName: "Kobe" }),
    ];
    const [r] = checkPasses(rides, trip, TODAY, [pass({ coverage: { operators: ["jr-west"], stations: ["kyoto", "osaka"] } })]);
    expect(r.coveredJpy).toBe(580);
    expect(r.fareKind).toBe("estimate");
    expect(r.uncertain).toHaveLength(1);
    expect(r.uncertain[0]).toContain("Kyoto → Kobe");
  });

  it("orders results pays, then check, then doesn't pay", () => {
    const trip = days(5);
    const rides = [ride(trip[0], { fareJpy: 18_000, fareExact: false, fareRun: 1 })];
    const results = checkPasses(rides, trip, TODAY, [
      pass({ id: "dear", priceJpy: 50_000 }),
      pass({ id: "near", priceJpy: 18_500 }),
      pass({ id: "cheap", priceJpy: 5000 }),
    ]);
    expect(results.map((r) => [r.pass.id, r.verdict])).toEqual([
      ["cheap", "pays"],
      ["near", "check"],
      ["dear", "does-not-pay"],
    ]);
  });
});

describe("RAIL_PASSES", () => {
  const stationIds = new Set(stations.map((s) => s.id));

  it("gives every pass an official source, a date, a price and who may buy it", () => {
    expect(RAIL_PASSES.length).toBeGreaterThan(0);
    for (const p of RAIL_PASSES) {
      expect(p.source, p.id).toMatch(/^https:\/\//);
      expect(p.checkedOn, p.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(Number.isNaN(Date.parse(`${p.checkedOn}T00:00:00Z`)), p.id).toBe(false);
      expect(p.priceJpy, p.id).toBeGreaterThan(0);
      expect(p.days, p.id).toBeGreaterThan(0);
      expect(p.eligibility.trim(), p.id).not.toBe("");
      expect(p.coverage.operators.length, p.id).toBeGreaterThan(0);
    }
  });

  it("uses unique ids and only station ids the transit seed has", () => {
    expect(new Set(RAIL_PASSES.map((p) => p.id)).size).toBe(RAIL_PASSES.length);
    for (const p of RAIL_PASSES) for (const s of p.coverage.stations ?? []) expect(stationIds.has(s), `${p.id}: ${s}`).toBe(true);
  });

  it("never says doesn't pay when another window holds uncertain rides (real seed routes)", () => {
    // Codex whole-branch F1: Kyoto → Osaka on 1 March, Kyoto ⇄ Hiroshima on 9–10 March.
    const g = buildGraph(stations, edges);
    const trip = days(10);
    const legs: [string, string, string][] = [["kyoto", "osaka", trip[0]], ["kyoto", "hiroshima", trip[8]], ["hiroshima", "kyoto", trip[9]]];
    const rides: DatedRide[] = legs.flatMap(([a, b, date], journey) => ridesOf(route(g, a, b)!).map((x) => ({ ...x, date, journey })));
    const kh = RAIL_PASSES.filter((p) => p.id === "kansai-hiroshima-5");
    const [r] = checkPasses(rides, trip, TODAY, kh);
    expect(r.verdict).toBe("check");
    expect(r.window).toEqual({ from: trip[5], to: trip[9] });
    expect(r.uncertain).toHaveLength(2);
    for (const line of r.uncertain) expect(line).toContain("Hiroshima");
  });

  it("reports a window that holds the unpriced ride when no window's figures reach the price", () => {
    const trip = days(10);
    const rides = [
      ride(trip[0], { journey: 1, fareJpy: 580 }),
      ride(trip[9], { journey: 2, fareJpy: 0, fareExact: false, fareRun: 1, unpriced: true, line: "JR Sanyo Line", fromStationId: "hiroshima", fromName: "Hiroshima", toStationId: "miyajimaguchi", toName: "Miyajimaguchi" }),
    ];
    const [r] = checkPasses(rides, trip, TODAY, [pass({ days: 5 })]);
    expect(r.verdict).toBe("check");
    expect(r.window).toEqual({ from: trip[5], to: trip[9] });
    expect(r.uncertain).toHaveLength(1);
    expect(r.uncertain[0]).toContain("Miyajimaguchi");
  });

  it("counts the JR Miyajima ferry for both JR passes that cover it", () => {
    const g = buildGraph(stations, edges);
    const r = route(g, "hiroshima", "miyajima-pier");
    expect(r).not.toBeNull();
    const trip = days(5);
    const rides: DatedRide[] = ridesOf(r!).map((x) => ({ ...x, date: trip[0], journey: 1 }));
    const ferry = rides.find((x) => x.line === "JR Miyajima Ferry");
    expect(ferry?.operator).toBe("jr-west");
    const wanted = RAIL_PASSES.filter((p) => p.id === "kansai-hiroshima-5" || p.id === "jr-pass-7");
    const results = checkPasses(rides, trip, TODAY, wanted);
    expect(results.map((x) => x.pass.id).sort()).toEqual(["jr-pass-7", "kansai-hiroshima-5"]);
    // The ferry's ¥300 includes the ¥100 Miyajima visitor tax, paid even with a pass.
    for (const x of results) expect(x.coveredJpy, x.pass.id).toBe(rides.reduce((s, y) => s + y.fareJpy, 0) - 100);
  });

  it("counts only the ¥200 passage of the ferry's ¥300, and says why", () => {
    const trip = days(5);
    const ferry = ride(trip[0], {
      journey: 1, operator: "jr-west", line: "JR Miyajima Ferry", fareJpy: 300,
      fromStationId: "miyajimaguchi", fromName: "Miyajimaguchi", toStationId: "miyajima-pier", toName: "Miyajima Pier",
    });
    const wanted = RAIL_PASSES.filter((p) => p.id === "kansai-hiroshima-5" || p.id === "jr-pass-7");
    const results = checkPasses([ferry], trip, TODAY, wanted);
    expect(results).toHaveLength(2);
    for (const x of results) {
      expect(x.coveredJpy, x.pass.id).toBe(200);
      expect(x.uncertain, x.pass.id).toEqual([expect.stringContaining("visitor tax")]);
    }
    // No ferry in the window, no tax line.
    const none = checkPasses([ride(trip[0], { fareJpy: 580 })], trip, TODAY, wanted);
    for (const x of none) expect(x.uncertain, x.pass.id).toEqual([]);
  });

  it("charges the visitor tax only on the ferry to the island", () => {
    // jr-miyajimaferry.co.jp/fare/: ¥200 one way; the ¥100 宮島訪問税 is paid on entering the island.
    const fare = (from: string, to: string) =>
      edges.filter((e) => e.from === from && e.to === to && e.line === "JR Miyajima Ferry").map((e) => e.fareJpy);
    expect(fare("miyajimaguchi", "miyajima-pier")).toEqual([300]);
    expect(fare("miyajima-pier", "miyajimaguchi")).toEqual([200]);
  });

  it("gives the whole ¥200 back-ferry to the pass, with no tax line", () => {
    const trip = days(5);
    const back = ride(trip[0], {
      journey: 1, operator: "jr-west", line: "JR Miyajima Ferry", fareJpy: 200,
      fromStationId: "miyajima-pier", fromName: "Miyajima Pier", toStationId: "miyajimaguchi", toName: "Miyajimaguchi",
    });
    const wanted = RAIL_PASSES.filter((p) => p.id === "kansai-hiroshima-5" || p.id === "jr-pass-7");
    const results = checkPasses([back], trip, TODAY, wanted);
    expect(results).toHaveLength(2);
    for (const x of results) {
      expect(x.coveredJpy, x.pass.id).toBe(200);
      expect(x.uncertain, x.pass.id).toEqual([]);
    }
  });

  it("caps the ferry by the seed edge's exact line name", () => {
    // A rename of the edge must break this test, not silently drop the cap.
    const ferry = edges.filter((e) => e.from === "miyajimaguchi" && e.to === "miyajima-pier");
    expect(ferry.map((e) => e.line)).toEqual(["JR Miyajima Ferry"]);
    for (const p of RAIL_PASSES.filter((x) => x.id === "kansai-hiroshima-5" || x.family === "jr-pass")) {
      expect(p.coverage.lineCaps?.map((c) => c.line), p.id).toEqual(["JR Miyajima Ferry"]);
    }
  });

  it("never counts the Nozomi for the national pass", () => {
    const trip = days(7);
    const national = RAIL_PASSES.filter((p) => p.family === "jr-pass");
    expect(national.map((p) => p.days).sort((a, b) => a - b)).toEqual([7, 14, 21]);
    const rides = [ride(trip[0], { operator: "jr-central", line: "Tokaido Shinkansen · Nozomi", fareJpy: 13_320, fromStationId: "tokyo", toStationId: "kyoto" })];
    expect(checkPasses(rides, trip, TODAY, national)).toEqual([]);
  });
});

describe("a through fare over two trains", () => {
  // Tokyo → Sapporo: ¥24,200 + ¥9,770 on their own, ¥30,120 through, so the
  // pair carries ¥3,850. A pass covering some of it saves its covered fares
  // less that, never below nothing: the rest is bought on its own.
  const pair = (date: string, journey = 1): DatedRide[] => [
    ride(date, { journey, operator: "jr-east", line: "HAY", fromStationId: "t", toStationId: "s", fromName: "Tokyo", toName: "SHH", fareJpy: 24_200, twoTrainFare: { id: 1, savingJpy: 3_850 } }),
    ride(date, { journey, operator: "jr-hokkaido", line: "HOK", fromStationId: "s", toStationId: "p", fromName: "SHH", toName: "Sapporo", fareJpy: 9_770, twoTrainFare: { id: 1, savingJpy: 3_850 } }),
  ];
  const covered = (operators: string[], more: Partial<RailPass["coverage"]> = {}) =>
    checkPasses(pair("2027-03-01"), days(5), "2027-01-01", [pass({ priceJpy: 22_000, coverage: { operators, ...more } })]);

  it("saves the through fare when the pass covers both trains", () => {
    expect(covered(["jr-east", "jr-hokkaido"])[0].coveredJpy).toBe(30_120);
  });

  it("saves the covered train's fare less the through saving when it covers one", () => {
    expect(covered(["jr-east"])[0].coveredJpy).toBe(20_350);
    expect(covered(["jr-hokkaido"])[0].coveredJpy).toBe(5_920);
  });

  it("has nothing to say when it covers neither", () => {
    expect(covered(["jr-west"])).toEqual([]);
  });

  it("doesn't call a pass worth it on a train it only might cover", () => {
    // Covered: the Hayabusa, ¥20,350 for sure. The Hokuto only might be,
    // up to ¥30,120. A ¥22,000 pass sits between: check, never "pays".
    const [r] = covered(["jr-east"], { uncertainLines: ["HOK"] });
    expect([r.coveredJpy, r.verdict]).toEqual([20_350, "check"]);
  });

  it("counts the saving once per journey, and only for a journey in the window", () => {
    const rides = [...pair("2027-03-01", 1), ...pair("2027-03-09", 2)];
    const [r] = checkPasses(rides, days(10), "2027-01-01", [pass({ days: 5, priceJpy: 22_000, coverage: { operators: ["jr-east", "jr-hokkaido"] } })]);
    expect(r.coveredJpy).toBe(30_120);
    const [whole] = checkPasses(rides, days(10), "2027-01-01", [pass({ days: 10, priceJpy: 22_000, coverage: { operators: ["jr-east", "jr-hokkaido"] } })]);
    expect(whole.coveredJpy).toBe(60_240);
  });
});
