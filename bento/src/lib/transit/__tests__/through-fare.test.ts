/** Where a published through fare (fares.ts) can join rides into one
 *  ticket, and where it can't: only consecutive rides on one operator,
 *  joined at most by a walk on that operator, all priced, whose two ends
 *  are a listed pair. A small made-up network between two real ids from
 *  the list, Osaka and Motomachi (¥420 on JR West). */
import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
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
