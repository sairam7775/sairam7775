/** Where a published through fare (fares.ts) can join rides into one
 *  ticket, and where it can't: only consecutive rides on one operator,
 *  joined at most by a walk on that operator, all priced, whose two ends
 *  are a listed pair. A small made-up network between two real ids from
 *  the list, Osaka and Motomachi (¥420 on JR West). */
import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges } from "../seed";
import type { Edge, Station } from "../types";

const st = (id: string): Station => ({ id, name: id, lines: [] });
const ride = (from: string, to: string, more: Partial<Edge> = {}): Edge =>
  ({ from, to, line: `${from}-${to}`, mode: "rail", operator: "jr-west", km: 1, minutes: 5, ...more });
const fareOf = (edges: Edge[]) => {
  const stations = [...new Set(edges.flatMap((e) => [e.from, e.to]))].map(st);
  const r = route(buildGraph(stations, edges), "osaka", "motomachi")!;
  return { fare: r.fareJpy, kind: r.fareKind, runs: new Set(r.legs.flatMap((l) => l.rides.map((x) => x.fareRun))).size };
};

describe("a through fare", () => {
  it("joins an exact fare and the band ride on from it", () => {
    expect(fareOf([ride("osaka", "mid", { fareJpy: 400 }), ride("mid", "motomachi")])).toEqual({ fare: 420, kind: "exact", runs: 1 });
  });

  it("replaces two exact fares on one line, which make one ride", () => {
    const line = { line: "through" };
    const r = fareOf([ride("osaka", "mid", { fareJpy: 300, ...line }), ride("mid", "motomachi", { fareJpy: 300, ...line })]);
    expect(r).toEqual({ fare: 420, kind: "exact", runs: 1 });
  });

  it("leaves a single edge's own fare alone", () => {
    expect(fareOf([ride("osaka", "motomachi", { fareJpy: 500 })]).fare).toBe(500);
  });

  it("joins them across a walk on the same operator, a change within its stations", () => {
    const edges = [ride("osaka", "mid", { fareJpy: 400 }), ride("mid", "mid2", { mode: "walk", km: null }), ride("mid2", "motomachi")];
    expect(fareOf(edges)).toEqual({ fare: 420, kind: "exact", runs: 1 });
  });

  it("doesn't join them across a walk outside the gates", () => {
    const edges = [ride("osaka", "mid", { fareJpy: 400 }), ride("mid", "mid2", { mode: "walk", operator: null, km: null }), ride("mid2", "motomachi")];
    expect(fareOf(edges).fare).toBe(400 + 150);
  });

  it("doesn't join them across another operator's ride", () => {
    const edges = [ride("osaka", "a", { fareJpy: 400 }), ride("a", "b", { operator: "kobe-subway", fareJpy: 210 }), ride("b", "motomachi")];
    expect(fareOf(edges).fare).toBe(400 + 210 + 150);
  });

  it("doesn't join them across a ride with no operator", () => {
    const edges = [ride("osaka", "a", { fareJpy: 400 }), ride("a", "b", { operator: null, fareJpy: 100 }), ride("b", "motomachi")];
    expect(fareOf(edges).fare).toBe(400 + 100 + 150);
  });

  it("never prices a ride Bento can't price", () => {
    const r = fareOf([ride("osaka", "mid", { fareJpy: 400 }), ride("mid", "motomachi", { km: null })]);
    expect(r).toMatchObject({ fare: 400, kind: "estimate" });
  });

  it("needs both ends to be a listed pair", () => {
    const edges = [ride("osaka", "mid", { fareJpy: 400 }), ride("mid", "motomachi"), ride("motomachi", "beyond")];
    const g = buildGraph([...new Set(edges.flatMap((e) => [e.from, e.to]))].map(st), edges);
    expect(route(g, "osaka", "beyond")!.fareJpy).toBe(400 + 150);
  });
});

describe("the listed through fares", () => {
  // Fixed values, not worked out by the engine, so a change to graph.ts
  // can't move its own baseline. One fare run each, so a rail pass covers
  // the whole ticket or none of it.
  it.each([
    ["osaka", "motomachi", 420], ["osaka", "kobe", 460], ["kyoto", "motomachi", 1110], ["kyoto", "kobe", 1110],
    ["shin-osaka", "motomachi", 660], ["shin-osaka", "kobe", 660], ["odawara", "gora", 770], ["beppu", "yufuin", 1100],
  ] as const)("%s ↔ %s: ¥%i both ways, one exact ticket", async (a, b, yen) => {
    const { edges, stations } = await import("../seed");
    const g = buildGraph(stations, edges);
    for (const [x, y] of [[a, b], [b, a]]) {
      const r = route(g, x, y)!;
      const runs = new Set(r.legs.flatMap((l) => l.rides.map((q) => q.fareRun)));
      expect([r.fareJpy, r.fareKind, runs.size], `${x} → ${y}`).toEqual([yen, "exact", 1]);
    }
  });

  it("never join a Shinkansen to another train, so a rail pass covers each all or nothing", async () => {
    const { throughFarePairs } = await import("../fares");
    const { edges, stations } = await import("../seed");
    const g = buildGraph(stations, edges);
    for (const [, a, b] of throughFarePairs()) {
      const r = route(g, a, b)!;
      expect(r, `${a} → ${b}`).not.toBeNull();
      expect(r.legs.some((l) => /Shinkansen/.test(l.line)), `${a} → ${b}`).toBe(false);
    }
  });
});

// SmartEX's table of unreserved fares, the station's own prices
// (smart-ex.jp, service_fares_non_reserved.pdf), and Yahoo's route search,
// both read 18 December 2026.
describe("the Sanyo Shinkansen's unreserved fares", () => {
  it.each([["kyoto", "hiroshima", 10770], ["shin-osaka", "hiroshima", 9890], ["himeji", "hiroshima", 7910], ["shin-osaka", "himeji", 3220]])("%s to %s is ¥%i, both ways", (a, b, fare) => {
    for (const [from, to] of [[a, b], [b, a]]) {
      expect(edges.filter((e) => e.from === from && e.to === to && e.line.includes("Nozomi")).map((e) => e.fareJpy), `${from} → ${to}`).toEqual([fare]);
    }
  });
});

describe("Keikyu to Haneda", () => {
  // Keikyu's IC fares between the four seeded stations (Ekitan, read 18
  // December 2026): the airport line's surcharge makes them station pairs,
  // not a distance band.
  it("prices every ride between Sengakuji, Shinagawa and the two Haneda stations as one exact ticket", async () => {
    const { stations, edges } = await import("../seed");
    const g = buildGraph(stations, edges);
    for (const [a, b, fare] of [
      ["sengakuji", "shinagawa", 150],
      ["shinagawa", "haneda-t3", 327],
      ["haneda-t3", "haneda-t1-t2", 150],
      ["shinagawa", "haneda-t1-t2", 327],
      ["sengakuji", "haneda-t3", 327],
      ["sengakuji", "haneda-t1-t2", 363],
    ] as const) {
      for (const [x, y] of [[a, b], [b, a]]) {
        const r = route(g, x, y)!;
        const keikyu = r.legs.flatMap((l) => l.rides).filter((ride) => ride.operator === "keikyu");
        expect([keikyu.reduce((s, ride) => s + ride.fareJpy, 0), keikyu.every((ride) => ride.fareExact && !ride.unpriced), new Set(keikyu.map((ride) => ride.fareRun)).size], `${x} → ${y}`).toEqual([fare, true, 1]);
      }
    }
  });
});

describe("Keikyu's connecting discounts", () => {
  // Keikyu IC fare rules, article 6-4 (keikyu.co.jp ic_card_rule.pdf, read 18
  // December 2026): ¥10 off each side between Keikyu's Shinagawa and the
  // listed Toei stations, changing at Sengakuji; ¥10 off Keikyu's side
  // between Sengakuji and the listed JR East stations, changing at Shinagawa.
  const load = async (drop?: string) => {
    const { stations, edges } = await import("../seed");
    return buildGraph(stations, drop ? edges.filter((e) => e.operator !== drop) : edges);
  };

  it("takes ¥10 off each side between Toei and Keikyu at Sengakuji", async () => {
    const g = await load();
    // (Shinagawa → Daimon isn't here: the router, which doesn't weigh
    // fares, takes the JR Tokaido Line and Toei from Shimbashi that way.)
    for (const [a, b] of [["mita", "shinagawa"], ["shinagawa", "mita"], ["daimon", "shinagawa"]] as const) {
      const r = route(g, a, b)!;
      expect(r.legs.flatMap((l) => l.rides).map((x) => x.operator).sort(), `${a} → ${b}`).toEqual(["keikyu", "toei-subway"]);
      expect(r.fareJpy, `${a} → ${b}`).toBe(308);
    }
  });

  it("takes ¥10 off Keikyu's side between Keikyu and JR East at Shinagawa", async () => {
    const g = await load();
    for (const [a, b] of [["sengakuji", "osaki"], ["osaki", "sengakuji"]] as const) {
      expect(route(g, a, b)!.fareJpy, `${a} → ${b}`).toBe(295);
    }
  });

  it("leaves a ride to Haneda alone: the airport isn't in the discount's list", async () => {
    const g = await load("tokyo-monorail");
    const r = route(g, "mita", "haneda-t1-t2")!;
    const byOperator: Record<string, number> = {};
    for (const x of r.legs.flatMap((l) => l.rides)) byOperator[x.operator!] = (byOperator[x.operator!] ?? 0) + x.fareJpy;
    expect(byOperator).toEqual({ "toei-subway": 178, keikyu: 363 });
    expect(r.fareJpy).toBe(541);
  });
});

describe("overlapping connecting discounts", () => {
  // Keikyu IC fare rules, article 15(5): where two of its discounts would
  // apply to one ride, only the one giving the lower fare does (the first,
  // if they are equal). Mita → Sengakuji → Shinagawa → Ōsaki: ¥20 off at
  // Sengakuji beats ¥10 at Shinagawa, so ¥168 + ¥140 + ¥155 = ¥463
  // (NAVITIME's fare for that itinerary).
  it("takes only the larger discount when two would share a ride", () => {
    const edges: Edge[] = [
      { from: "mita", to: "sengakuji", line: "Toei Asakusa Line", mode: "rail", operator: "toei-subway", km: 1.7, minutes: 4 },
      { from: "sengakuji", to: "shinagawa", line: "Keikyu Main Line", mode: "rail", operator: "keikyu", km: 1.2, minutes: 2, fareJpy: 150 },
      { from: "shinagawa", to: "osaki", line: "JR Yamanote Line", mode: "rail", operator: "jr-east", km: 2.0, minutes: 4 },
    ];
    const r = route(buildGraph(["mita", "sengakuji", "shinagawa", "osaki"].map(st), edges), "mita", "osaki")!;
    expect(r.legs.flatMap((l) => l.rides).map((x) => x.fareJpy)).toEqual([168, 140, 155]);
    expect(r.fareJpy).toBe(463);
  });
});

describe("the through fares over two trains", () => {
  it("name real edges: each line between its two stations, in the seeds", async () => {
    const { twoTrainFareRows } = await import("../fares");
    const { edges } = await import("../seed");
    const has = (line: string, a: string, b: string) => edges.some((x) => x.line === line && x.from === a && x.to === b);
    for (const [la, from, at, lb, to] of twoTrainFareRows()) {
      expect(has(la, from, at) && has(la, at, from), `${la} ${from}–${at}`).toBe(true);
      expect(has(lb, at, to) && has(lb, to, at), `${lb} ${at}–${to}`).toBe(true);
    }
  });
});
