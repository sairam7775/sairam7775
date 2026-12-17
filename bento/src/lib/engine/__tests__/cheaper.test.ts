/** The cheaper way between two cities, offered beside the fastest. */
import { describe, expect, it } from "vitest";
import { bothWays, buildGraph, route, type Graph } from "@/lib/transit/graph";
import { edges as allEdges, stations as allStations } from "@/lib/transit/seed";
import type { Edge, Station } from "@/lib/transit/types";
import { cheaperRoute, nearlyAsFast } from "../cheaper";
import { cityLeg, routeBetweenCities, type CityFacts } from "../route";
import { cityTrainMinutes } from "../travel-day";

const st = (id: string, cityId: string | null): Station => ({ id, name: id.toUpperCase(), nameJa: id, cityId, lat: 35, lon: 139, lines: [] });
const ride = (from: string, to: string, line: string, minutes: number, fareJpy?: number): Edge[] =>
  bothWays({ from, to, line, mode: "rail", operator: "jr-east", minutes, stops: 1, ...(fareJpy == null ? {} : { fareJpy }) });
const stations = [st("a", "here"), st("b", "there"), st("x", null), st("y", null)];
/** The fast way, 100 minutes and ¥10,000, with other ways beside it. */
const graph = (...others: Edge[][]): Graph => buildGraph(stations, [...ride("a", "b", "Fast", 100, 10000), ...others.flat()]);
const cheaper = (g: Graph) => {
  const r = cheaperRoute(g, route(g, "a", "b"));
  return r && [r.minutes, r.fareJpy];
};

describe("route, within a number of minutes", () => {
  const g = graph(ride("a", "x", "Local 1", 60, 100), ride("x", "b", "Local 2", 70, 100));
  const within = (withinMin: number, avoidLines?: Set<string>) => route(g, "a", "b", { withinMin, avoidLines })?.minutes ?? null;

  it("is the usual answer when that fits, change penalty and all, else none", () => {
    expect([within(100), within(99)]).toEqual([100, null]);
    const slow = new Set(["Fast"]);
    expect([within(135, slow), within(134, slow)]).toEqual([135, null]);
  });

  it("gives the same answer as an unlimited search on Bento's own trains", () => {
    const real = buildGraph(allStations, allEdges);
    for (const [a, b] of [["kyoto", "himeji"], ["shinjuku", "hakone-yumoto"], ["kyoto", "hiroshima"], ["osaka", "kanazawa"]]) {
      const r = route(real, a, b)!;
      expect(r, `${a} ${b}`).not.toBeNull();
      expect(route(real, a, b, { withinMin: r.minutes + 30 })).toEqual(r);
    }
  });
});

describe("cheaperRoute", () => {
  it("finds the way that costs much less and takes a little longer", () => {
    expect(cheaper(graph(ride("a", "b", "Slow", 140, 6000)))).toEqual([140, 6000]);
  });

  it("offers nothing when there is no other way, or no journey", () => {
    expect(cheaper(graph())).toBeNull();
    expect(cheaperRoute(graph(), null)).toBeNull();
  });

  it("wants at least ¥2,000 and a quarter of the fare saved", () => {
    expect(cheaper(graph(ride("a", "b", "Slow", 140, 7500)))).toEqual([140, 7500]);
    expect(cheaper(graph(ride("a", "b", "Slow", 140, 7501)))).toBeNull();
    const small = (slow: number) => buildGraph(stations, [...ride("a", "b", "Fast", 100, 4000), ...ride("a", "b", "Slow", 140, slow)]);
    expect(cheaper(small(2000))).toEqual([140, 2000]);
    expect(cheaper(small(2001))).toBeNull();
  });

  it("wants at most an hour more", () => {
    expect(cheaper(graph(ride("a", "b", "Slow", 160, 6000)))).toEqual([160, 6000]);
    expect(cheaper(graph(ride("a", "b", "Slow", 161, 6000)))).toBeNull();
  });

  it("takes the cheapest of several, then the quicker", () => {
    expect(cheaper(graph(ride("a", "b", "Slow", 120, 7000), ride("a", "b", "Slower", 150, 5000), ride("a", "b", "As cheap", 145, 5000)))).toEqual([145, 5000]);
  });

  it("never offers a way with a fare missing, nor measures against one", () => {
    const part = [...ride("a", "x", "Slow", 70, 3000), ...bothWays({ from: "x", to: "b", line: "Unknown", mode: "bus" as const, operator: "nobody", minutes: 50, stops: 1 })];
    expect(cheaper(graph(part))).toBeNull();
    const unpriced = buildGraph(stations, [...bothWays({ from: "a", to: "b", line: "Fast", mode: "rail" as const, operator: "nobody", minutes: 100, stops: 1 }), ...ride("a", "b", "Slow", 140, 10)]);
    expect(cheaper(unpriced)).toBeNull();
  });

  it("finds a way that avoids two of the fastest way's trains", () => {
    // Both "Fast" trains must go: with either left, the saving is too small.
    const g = buildGraph(stations, [
      ...ride("a", "x", "Fast 1", 50, 5000), ...ride("x", "b", "Fast 2", 50, 5000),
      ...ride("a", "x", "Slow 1", 65, 2600), ...ride("x", "b", "Slow 2", 65, 2600),
    ]);
    expect(cheaper(g)).toEqual([135, 5200]);
  });
});

describe("a cheaper way that is nearly as fast", () => {
  const near = (g: Graph) => nearlyAsFast(g, route(g, "a", "b"))?.minutes ?? null;

  it("is at most ten minutes slower, and saves as much as any offered way must", () => {
    expect(near(graph(ride("a", "b", "Slow", 110, 6000)))).toBe(110);
    expect(near(graph(ride("a", "b", "Slow", 111, 6000)))).toBeNull();
    expect(near(graph(ride("a", "b", "Slow", 103, 7501)))).toBeNull();
    expect(nearlyAsFast(graph(), null)).toBeNull();
  });

  it("is the one offered, though a slower way costs a little less still", () => {
    expect(cheaper(graph(ride("a", "b", "Slow", 103, 6000), ride("a", "b", "Slower", 128, 5500)))).toEqual([103, 6000]);
  });
});

describe("a cheaper way that is just as fast", () => {
  const facts = new Map<string, CityFacts>([["here", "a"], ["there", "b"]].map(([id, hubStation]) =>
    [id, { id, name: id, tier: "deep", verifiedPlaces: 30, transitNote: null, hubStation }]));
  const g = graph(ride("a", "b", "Zlow", 100, 6000));

  it("is simply the way, whatever was picked: there is nothing to choose", () => {
    expect(route(g, "a", "b")!.fareJpy).toBe(10000); // the tie goes by name
    for (const picks of [new Set<string>(), new Set(["here>there=fastest"])]) {
      expect(cityLeg("here", "there", "there", g, facts, picks)).toMatchObject({ minutes: 100, fareJpy: 6000 });
      expect(cityLeg("here", "there", "there", g, facts, picks).choice).toBeUndefined();
    }
  });
});

describe("two askers with a different fastest way", () => {
  it("each get the answer for their own", () => {
    const g = graph(ride("a", "b", "Slow", 140, 6000));
    const full = route(g, "a", "b")!;
    expect(cheaperRoute(g, full)!.fareJpy).toBe(6000);
    expect(cheaperRoute(g, { ...full, fareJpy: 7000 })).toBeNull();
  });
});

describe("the way a journey goes before anyone picks", () => {
  const facts = new Map<string, CityFacts>([["here", "a"], ["there", "b"]].map(([id, hubStation]) =>
    [id, { id, name: id, tier: "deep", verifiedPlaces: 30, transitNote: null, hubStation }]));
  const g = graph(ride("a", "b", "Slow", 103, 6000));
  const leg = (picks?: ReadonlySet<string>) => cityLeg("here", "there", "there", g, facts, picks);

  it("is the cheaper one when it is nearly as fast, for a route not saved yet too", () => {
    expect(routeBetweenCities("here", "there", g, facts)!.minutes).toBe(103);
    expect(cityTrainMinutes(g, facts)("here", "there")).toBe(103);
    expect(leg()).toMatchObject({ minutes: 103, fareJpy: 6000 });
    expect(leg().choice).toBeUndefined();
  });

  it("still offers both, and the fastest when they pick it", () => {
    expect(leg(new Set())).toMatchObject({ minutes: 103, choice: { picked: "cheaper", fastest: { minutes: 100 }, cheaper: { minutes: 103 } } });
    const fastest = new Set(["here>there=fastest"]);
    expect(leg(fastest)).toMatchObject({ minutes: 100, fareJpy: 10000, choice: { picked: "fastest" } });
    expect(routeBetweenCities("here", "there", g, facts, fastest)!.minutes).toBe(100);
  });
});

describe("the traveller's pick", () => {
  const g = graph(ride("a", "b", "Slow", 140, 6000));
  const facts = new Map<string, CityFacts>([["here", "a"], ["there", "b"]].map(([id, hubStation]) =>
    [id, { id, name: id, tier: "deep", verifiedPlaces: 30, transitNote: null, hubStation }]));
  const picked = new Set(["here>there=cheaper"]);

  it("is the fastest way until they pick, and only for the way they picked", () => {
    expect(routeBetweenCities("here", "there", g, facts)!.minutes).toBe(100);
    expect(routeBetweenCities("here", "there", g, facts, picked)!.minutes).toBe(140);
    expect(routeBetweenCities("there", "here", g, facts, picked)!.minutes).toBe(100);
  });

  it("falls back to the fastest when the cheaper way is gone", () => {
    expect(routeBetweenCities("here", "there", graph(), facts, picked)!.minutes).toBe(100);
  });

  it("counts in the day's train minutes", () => {
    expect(cityTrainMinutes(g, facts, picked)("here", "there")).toBe(140);
  });

  it("shows both ways on the leg, and the picked one as the journey", () => {
    const choice = { picked: "fastest", fastest: { minutes: 100, fareJpy: 10000, fareKind: "exact" }, cheaper: { minutes: 140, fareJpy: 6000, fareKind: "exact" } };
    expect(cityLeg("here", "there", "there", g, facts, new Set())).toMatchObject({ minutes: 100, fareJpy: 10000, choice });
    const leg = cityLeg("here", "there", "there", g, facts, picked);
    expect(leg).toMatchObject({ minutes: 140, fareJpy: 6000, choice: { ...choice, picked: "cheaper" } });
    expect(leg.rides!.map((r) => r.line)).toEqual(["Slow"]);
  });

  it("offers no choice where there is none, or to a caller with no trip", () => {
    expect(cityLeg("here", "there", "there", graph(), facts, new Set()).choice).toBeUndefined();
    expect(cityLeg("here", "there", "there", g, facts).choice).toBeUndefined();
  });
});

describe("on Bento's own trains", () => {
  const real = buildGraph(allStations, allEdges);

  it("offers the Special Rapid beside the Shinkansen between Kyoto and Himeji, at its one-ticket fare", () => {
    for (const [a, b] of [["kyoto-city", "himeji"], ["himeji", "kyoto-city"]]) {
      const fastest = routeBetweenCities(a, b, real)!;
      const r = cheaperRoute(real, fastest)!;
      expect([a, fastest.fareJpy, r.fareJpy, r.transfers]).toEqual([a, 4740, 2210, 0]);
      expect(r.legs.every((l) => !l.line.includes("Shinkansen"))).toBe(true);
    }
  });

  it("asks nothing between Tokyo and Kyoto, or Kyoto and Osaka", () => {
    expect(cheaperRoute(real, routeBetweenCities("tokyo-city", "kyoto-city", real))).toBeNull();
    expect(cheaperRoute(real, routeBetweenCities("kyoto-city", "osaka-city", real))).toBeNull();
  });
});
