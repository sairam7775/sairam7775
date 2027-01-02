/** A through fare over three trains (fares.ts `threeTrainFare`): JR prices
 *  the Hikari to Mishima, the local back to Atami and the Ito Line on as one
 *  ticket. Each ride keeps its own fare; the three carry one id and the
 *  saving, and the route's total is the sum less it. Taken before the
 *  two-train fares, and a ride in one never joins a pair.
 *
 *  The tables are swapped for made-up ones here. */
import { describe, expect, it, vi } from "vitest";

const THREE: [string, string, string, string, string, string, string, number, "exact" | "estimate"][] = [
  ["S", "a", "b", "L", "c", "M", "d", 1_000, "exact"],
  ["S2", "a", "b", "L", "c", "M", "d", 1_000, "estimate"],
  ["S3", "a", "b", "L", "c", "M", "d", 9_999, "exact"],
];
const TWO: [string, string, string, string, string, number][] = [["L", "b", "c", "M", "d", 500]];

vi.mock("../fares", async (importOriginal) => {
  const real = await importOriginal<typeof import("../fares")>();
  return {
    ...real,
    threeTrainFare: (...args: [string, string, string, string, string, string, string]) => real.matchThreeTrainFare(THREE, ...args),
    twoTrainFare: (...args: [string, string, string, string, string]) => real.matchTwoTrainFare(TWO, ...args),
  };
});

import { buildGraph, route } from "../graph";
import type { Edge, Station } from "../types";

const st = (id: string): Station => ({ id, name: id.toUpperCase(), lines: [] });
const e = (from: string, to: string, line: string, fareJpy: number, operator = "jr-x"): Edge =>
  ({ from, to, line, mode: "rail", operator, km: 1, minutes: 30, fareJpy });
const both = (x: Edge): Edge[] => [x, { ...x, from: x.to, to: x.from }];
const graphOf = (edges: Edge[]) => buildGraph([...new Set(edges.flatMap((x) => [x.from, x.to]))].map(st), edges.flatMap(both));
const rest = [e("b", "c", "L", 400, "jr-c"), e("c", "d", "M", 300, "jr-e")];

describe("through fares over three trains", () => {
  it("prices three trains in a row as one ticket, either way round, each ride keeping its fare", () => {
    const g = graphOf([e("a", "b", "S", 800, "jr-c"), ...rest]);
    for (const [from, to] of [["a", "d"], ["d", "a"]]) {
      const r = route(g, from, to)!;
      expect([r.fareJpy, r.fareKind], `${from} → ${to}`).toEqual([1_000, "exact"]);
      const rides = r.legs.flatMap((l) => l.rides);
      expect(rides.map((x) => [x.fareJpy, x.twoTrainFare])).toEqual(rides.map((x) => [x.fareJpy, { id: 1, savingJpy: 500 }]));
      expect(r.twoTrainFares).toEqual([{ fromName: from.toUpperCase(), toName: to.toUpperCase(), totalJpy: 1_000, savingJpy: 500 }]);
    }
  });

  it("keeps its rides out of a two-train fare that shares them", () => {
    const g = graphOf([e("a", "b", "S", 800, "jr-c"), ...rest]);
    // L then M alone would be ¥500 on the pair; inside the three-train ticket it isn't counted twice.
    expect(route(g, "b", "d")!.fareJpy).toBe(500);
    expect(route(g, "a", "d")!.twoTrainFares).toHaveLength(1);
  });

  it("makes the route an estimate when the total is one, the rides still exact", () => {
    const g = graphOf([e("a", "b", "S2", 800, "jr-c"), ...rest]);
    const r = route(g, "a", "d")!;
    expect([r.fareJpy, r.fareKind]).toEqual([1_000, "estimate"]);
    expect(r.legs.flatMap((l) => l.rides).every((x) => x.fareExact)).toBe(true);
  });

  it("ignores a listed total above the three fares", () => {
    const g = graphOf([e("a", "b", "S3", 800, "jr-c"), ...rest]);
    const r = route(g, "a", "d")!;
    // No three-train saving: the pair L – M still applies.
    expect([r.fareJpy, r.twoTrainFares?.map((f) => f.totalJpy)]).toEqual([800 + 500, [500]]);
  });
});
