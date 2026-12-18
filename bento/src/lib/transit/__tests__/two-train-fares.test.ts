/** A through fare over two trains (fares.ts `twoTrainFare`): JR sells one
 *  base fare over a Shinkansen and the train on from it, cheaper than the
 *  two fares on their own. Each ride keeps its own fare; the pair carries
 *  the saving, and the route's total is the sum less it. Only two
 *  independently priced rides on consecutive legs meeting at one station.
 *
 *  The table is swapped for a made-up one here, so the real one can stay
 *  empty until a network that needs it is seeded. */
import { describe, expect, it, vi } from "vitest";

const TABLE: [string, string, string, string, string, number][] = [
  ["HAY", "t", "s", "HOK", "p", 30_120],
  ["HAY", "t", "s", "BAD", "h", 99_999],
  ["L1", "a", "b", "L2", "c", 1_400],
  ["L2", "b", "c", "L3", "d", 1_000],
  ["L3", "c", "d", "L4", "e", 1_400],
  ["osaka-mid", "osaka", "mid", "mid-motomachi", "motomachi", 100],
  ["Toei Asakusa Line", "mita", "sengakuji", "Keikyu Main Line", "shinagawa", 200],
];

vi.mock("../fares", async (importOriginal) => {
  const real = await importOriginal<typeof import("../fares")>();
  return { ...real, twoTrainFare: (...args: [string, string, string, string, string]) => real.matchTwoTrainFare(TABLE, ...args) };
});

import { buildGraph, route } from "../graph";
import { describeRoute } from "../describe";
import { matchTwoTrainFare, twoTrainFareRows, twoTrainFaresChainFree } from "../fares";
import { travelFromGraph } from "@/lib/engine/travel";
import type { PlaceInput } from "@/lib/engine/types";
import type { Edge, Station } from "../types";

const st = (id: string): Station => ({ id, name: id.toUpperCase(), lines: [] });
const e = (from: string, to: string, line: string, more: Partial<Edge> = {}): Edge =>
  ({ from, to, line, mode: "rail", operator: "jr-x", km: 1, minutes: 30, ...more });
const both = (x: Edge): Edge[] => [x, { ...x, from: x.to, to: x.from }];
const graphOf = (edges: Edge[]) => buildGraph([...new Set(edges.flatMap((x) => [x.from, x.to]))].map(st), edges.flatMap(both));

const HAY = e("t", "s", "HAY", { operator: "jr-east", fareJpy: 24_200 });
const HOK = e("s", "p", "HOK", { operator: "jr-hokkaido", fareJpy: 9_770 });
const SUB = e("p", "o", "SUB", { operator: "x-subway", fareJpy: 250 });

describe("a through fare over two trains", () => {
  it("takes the published total off the two fares, each ride keeping its own", () => {
    const r = route(graphOf([HAY, HOK]), "t", "p")!;
    const rides = r.legs.flatMap((l) => l.rides);
    expect(r.fareJpy).toBe(30_120);
    expect(r.fareKind).toBe("exact");
    expect(rides.map((x) => x.fareJpy)).toEqual([24_200, 9_770]);
    expect(r.legs.map((l) => l.fareJpy)).toEqual([24_200, 9_770]);
    expect(rides[0].twoTrainFare).toEqual({ id: 1, savingJpy: 3_850 });
    expect(rides[1].twoTrainFare).toEqual({ id: 1, savingJpy: 3_850 });
    expect(r.twoTrainFares).toEqual([{ fromName: "T", toName: "P", totalJpy: 30_120, savingJpy: 3_850 }]);
  });

  it("works the other way too", () => {
    const r = route(graphOf([HAY, HOK]), "p", "t")!;
    expect(r.fareJpy).toBe(30_120);
    expect(r.twoTrainFares).toEqual([{ fromName: "P", toName: "T", totalJpy: 30_120, savingJpy: 3_850 }]);
  });

  it("keeps the fare of a ride on past the pair", () => {
    expect(route(graphOf([HAY, HOK, SUB]), "t", "o")!.fareJpy).toBe(30_120 + 250);
  });

  it("needs the listed lines, not only the stations", () => {
    const r = route(graphOf([HAY, { ...HOK, line: "HOK-2" }]), "t", "p")!;
    expect([r.fareJpy, r.twoTrainFares]).toEqual([33_970, undefined]);
    expect(r.legs.flatMap((l) => l.rides).every((x) => x.twoTrainFare === undefined)).toBe(true);
  });

  it("never raises a fare: a listed total above the two fares is ignored", () => {
    const r = route(graphOf([HAY, e("s", "h", "BAD", { operator: "jr-hokkaido", fareJpy: 470 })]), "t", "h")!;
    expect([r.fareJpy, r.twoTrainFares]).toEqual([24_670, undefined]);
  });

  it("leaves a band-priced ride alone", () => {
    const r = route(graphOf([{ ...HAY, fareJpy: undefined }, HOK]), "t", "p")!;
    expect(r.twoTrainFares).toBeUndefined();
  });

  it("leaves the rides of a published one-operator through fare alone", () => {
    // Osaka → Motomachi is one JR West through fare (¥420) over these two lines.
    const r = route(graphOf([
      e("osaka", "mid", "osaka-mid", { operator: "jr-west", fareJpy: 400 }),
      e("mid", "motomachi", "mid-motomachi", { operator: "jr-west" }),
    ]), "osaka", "motomachi")!;
    expect([r.fareJpy, r.twoTrainFares]).toEqual([420, undefined]);
  });

  it("leaves rides a connecting discount already reduced", () => {
    // Toei to Keikyu at Sengakuji: ¥10 off each side (Keikyu's IC rules, 6-4).
    const r = route(graphOf([
      e("mita", "sengakuji", "Toei Asakusa Line", { operator: "toei-subway", fareJpy: 180 }),
      e("sengakuji", "shinagawa", "Keikyu Main Line", { operator: "keikyu", fareJpy: 150 }),
    ]), "mita", "shinagawa")!;
    expect([r.fareJpy, r.twoTrainFares]).toEqual([310, undefined]);
  });

  it("needs the two trains to meet at one station, not across a walk", () => {
    const r = route(graphOf([HAY, e("s", "s2", "walk", { mode: "walk", operator: undefined, minutes: 3 }), { ...HOK, from: "s2" }]), "t", "p")!;
    expect(r.twoTrainFares).toBeUndefined();
  });

  it("takes no pair whose ride another pair would share", () => {
    // Savings: L1+L2 600, L2+L3 1,000, L3+L4 600, each sharing a ride with
    // the next. None is taken: a pass covering one ride could otherwise be
    // weighed against pairings the traveller needn't buy.
    const r = route(graphOf([
      e("a", "b", "L1", { fareJpy: 1_000 }),
      e("b", "c", "L2", { fareJpy: 1_000 }),
      e("c", "d", "L3", { fareJpy: 1_000 }),
      e("d", "e", "L4", { fareJpy: 1_000 }),
    ]), "a", "e")!;
    expect([r.fareJpy, r.twoTrainFares]).toEqual([4_000, undefined]);
    expect(r.legs.flatMap((l) => l.rides).every((x) => x.twoTrainFare === undefined)).toBe(true);
  });

  it("still takes a pair that shares no ride, on a route where others overlap", () => {
    // The L1–L4 chain (every pair overlapping), a ride on, then HAY+HOK.
    const r = route(graphOf([
      e("a", "b", "L1", { fareJpy: 1_000 }),
      e("b", "c", "L2", { fareJpy: 1_000 }),
      e("c", "d", "L3", { fareJpy: 1_000 }),
      e("d", "e", "L4", { fareJpy: 1_000 }),
      e("e", "t", "X", { fareJpy: 100 }),
      HAY, HOK,
    ]), "a", "p")!;
    expect(r.fareJpy).toBe(4_000 + 100 + 30_120);
    expect(r.legs.flatMap((l) => l.rides).map((x) => x.twoTrainFare?.id)).toEqual([undefined, undefined, undefined, undefined, undefined, 1, 1]);
  });

  it("says the through fare, and marks the two legs' fares as their own", () => {
    const { summary, lines } = describeRoute(route(graphOf([HAY, HOK]), "t", "p")!);
    expect(summary).toContain("¥30,120");
    expect(lines).toHaveLength(3);
    expect(lines[0]).toContain("¥24,200 on its own");
    expect(lines[1]).toContain("¥9,770 on its own");
    expect(lines[2]).toBe("Through fare T → P: ¥30,120, ¥3,850 less than the two on their own");
  });

  it("says the same in a day's journey between two places", () => {
    const at = (id: string, station: string) => ({ id, nearestStation: station, stationWalkMin: 5 }) as unknown as PlaceInput;
    const leg = travelFromGraph(graphOf([HAY, HOK]))(at("x", "t"), at("y", "p"))!;
    expect(leg.fareJpy).toBe(30_120);
    expect(leg.lines.at(-1)).toBe("Through fare T → P: ¥30,120, ¥3,850 less than the two on their own");
  });

  it("adds no line where no through fare applies", () => {
    const { lines } = describeRoute(route(graphOf([HAY, { ...HOK, line: "HOK-2" }]), "t", "p")!);
    expect(lines).toHaveLength(2);
    expect(lines.join(" ")).not.toContain("on its own");
  });
});

describe("the through-fare table's lookup", () => {
  const rows: [string, string, string, string, string, number][] = [["HAY", "t", "s", "HOK", "p", 30_120]];
  it("finds a listed pair either way round", () => {
    expect(matchTwoTrainFare(rows, "HAY", "t", "s", "HOK", "p")).toBe(30_120);
    expect(matchTwoTrainFare(rows, "HOK", "p", "s", "HAY", "t")).toBe(30_120);
  });
  it("needs every line and station to match", () => {
    expect(matchTwoTrainFare(rows, "HAY", "t", "s", "HOK-2", "p")).toBeNull();
    expect(matchTwoTrainFare(rows, "HAY", "t", "x", "HOK", "p")).toBeNull();
    expect(matchTwoTrainFare(rows, "HAY", "t", "s", "HOK", "q")).toBeNull();
    expect(matchTwoTrainFare(rows, "HOK", "t", "s", "HAY", "p")).toBeNull();
  });
});

describe("the through-fare table", () => {
  it("never lets one ride join two through fares", () => {
    expect(twoTrainFaresChainFree(twoTrainFareRows())).toBe(true);
  });
  it("is caught when a line changes trains at two stations", () => {
    // L2 changes at b with L1 and at c with L3: a ride on it could join both.
    expect(twoTrainFaresChainFree([["L1", "a", "b", "L2", "c", 1], ["L2", "b", "c", "L3", "d", 1]])).toBe(false);
    // Tokyo's and Sendai's Hayabusa both change at Shin-Hakodate-Hokuto: fine.
    expect(twoTrainFaresChainFree([["HAY-T", "tokyo", "shh", "HOK", "sapporo", 1], ["HAY-S", "sendai", "shh", "HOK", "sapporo", 1], ["HAY-T", "tokyo", "shh", "LIN", "hakodate", 1]])).toBe(true);
  });
});
