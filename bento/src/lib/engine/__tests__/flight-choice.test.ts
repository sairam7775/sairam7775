/** Fly, or go without flying: the choice, its default and what follows a pick. */
import { describe, expect, it } from "vitest";
import { buildGraph, type Graph } from "@/lib/transit/graph";
import { edges, stations } from "@/lib/transit/seed";
import type { Edge, Route, Station } from "@/lib/transit/types";
import { cheaperRoute, nearlyAsFast } from "../cheaper";
import { CITY_HUBS, cityLeg, fastestBetweenCities, routeBetweenCities, slowerPicked, type RideChoice } from "../route";
import { cityTrainMinutes } from "../travel-day";

/** Many whole-country searches: far slower on CI than here. */
const SLOW_MS = 180_000;
const g = buildGraph(stations, edges);
const none: ReadonlySet<string> = new Set();
const flies = (r: Route | null) => Boolean(r?.legs.some((l) => l.mode === "flight"));
const choiceOf = (a: string, b: string, picks: ReadonlySet<string> = none, graph: Graph = g) => cityLeg(a, b, b, graph, new Map(), picks).choice;
const flight = (c: RideChoice | undefined) => { if (c?.kind !== "flight") throw new Error("no flight choice"); return c; };

/** Two cities, trains of `ground` minutes, a flight of `air` (80 more at the airports). */
function made(o: { ground?: number; groundFare?: number | null; air?: number; airportFare?: number | null }): Graph {
  const st = (id: string, cityId: string): Station => ({ id, name: id, nameJa: id, cityId, lat: 0, lon: 0, lines: [] });
  const both = (x: Omit<Edge, "from" | "to">, a: string, b: string): Edge[] => [{ ...x, from: a, to: b }, { ...x, from: b, to: a }];
  return buildGraph([st("a", "aa"), st("a-air", "aa"), st("b-air", "bb"), st("b", "bb")], [
    ...(o.ground ? both({ line: "Train", mode: "rail", operator: "x", minutes: o.ground, ...(o.groundFare === null ? {} : { fareJpy: o.groundFare ?? 20000 }) }, "a", "b") : []),
    ...(o.air ? both({ line: "Flight", mode: "flight", operator: "air", minutes: o.air, fareJpy: 12000 }, "a-air", "b-air") : []),
    ...both({ line: "Bus A", mode: "bus", operator: "y", minutes: 10, ...(o.airportFare === null ? {} : { fareJpy: 500 }) }, "a", "a-air"),
    ...both({ line: "Bus B", mode: "bus", operator: "z", minutes: 10, fareJpy: 500 }, "b-air", "b"),
  ]);
}

describe("fly, or go without flying", () => {
  it("offers both to Sapporo and Hakodate, flying unless they pick otherwise", () => {
    for (const to of ["sapporo", "hakodate"]) {
      const c = flight(choiceOf("tokyo-city", to));
      expect(c.picked).toBe("flight");
      expect(c.ground.minutes).toBeGreaterThan(c.flight.minutes);
      const ground = cityLeg("tokyo-city", to, to, g, new Map(), new Set([`tokyo-city>${to}=ground`]));
      expect(flight(ground.choice).picked).toBe("ground");
      expect(ground.flies).toBeUndefined();
      expect(ground.minutes).toBe(c.ground.minutes);
    }
  });

  it("a pick is for one way only, and for this kind of choice only", () => {
    expect(flight(choiceOf("sapporo", "tokyo-city", new Set(["tokyo-city>sapporo=ground"]))).picked).toBe("flight");
    for (const old of ["cheaper", "fastest"]) expect(flight(choiceOf("tokyo-city", "sapporo", new Set([`tokyo-city>sapporo=${old}`]))).picked).toBe("flight");
    for (const way of ["flight", "ground"]) {
      const c = choiceOf("kyoto-city", "himeji", new Set([`kyoto-city>himeji=${way}`]));
      expect(c).toEqual(choiceOf("kyoto-city", "himeji"));
      expect(c?.kind).toBe("ride");
    }
  });

  it("keeps the way without flying however slow it is, and drops a flight over an hour slower", () => {
    expect(flight(choiceOf("aa", "bb", none, made({ ground: 900, air: 60 })))).toMatchObject({ picked: "flight", ground: { minutes: 900 } });
    // 60 + 80 at the airports + 20 on the buses: 160.
    expect(flight(choiceOf("aa", "bb", none, made({ ground: 100, air: 60 })))).toMatchObject({ picked: "ground", flight: { minutes: 160 } });
    expect(choiceOf("aa", "bb", none, made({ ground: 99, air: 60 }))).toBeUndefined();
    expect(flight(choiceOf("aa", "bb", none, made({ ground: 160, air: 60 }))).picked).toBe("ground");
  });

  it("is no choice where there is only one way", () => {
    const only = cityLeg("aa", "bb", "bb", made({ air: 60 }), new Map(), none);
    expect([only.choice, only.flies]).toEqual([undefined, true]);
    expect(choiceOf("aa", "bb", none, made({ ground: 200 }))).toBeUndefined();
  });

  it("gives no fare for a way with a ride Bento can't price, and still offers it", () => {
    expect(flight(choiceOf("aa", "bb", none, made({ ground: 300, groundFare: null, air: 60 })))).toMatchObject({ ground: { fareJpy: null }, flight: { fareJpy: 13000 } });
    expect(flight(choiceOf("aa", "bb", none, made({ ground: 300, air: 60, airportFare: null })))).toMatchObject({ ground: { fareJpy: 20000 }, flight: { fareJpy: null } });
  });

  it("knows when the picked way is the slower one", () => {
    const at = (c: RideChoice) => slowerPicked(c);
    const c = flight(choiceOf("tokyo-city", "sapporo"));
    expect([at(c), at({ ...c, picked: "ground" })]).toEqual([false, true]);
    const slow = flight(choiceOf("aa", "bb", none, made({ ground: 100, air: 60 })));
    expect([at(slow), at({ ...slow, picked: "flight" })]).toEqual([false, true]);
    expect(at({ ...slow, flight: slow.ground, picked: "flight" })).toBe(false);
  });

  it("card and day agree picked or not; no way without flying flies; the default is the one it was", { timeout: SLOW_MS }, () => {
    // Some of each kind; every pair takes minutes (run by hand, 25 December 2026).
    const cities = process.env.ALL_PAIRS ? Object.keys(CITY_HUBS) : ["tokyo-city", "kyoto-city", "aomori-city", "hakodate", "sapporo", "lake-toya", "fukuoka-city", "kagoshima-city"];
    expect(cities.filter((c) => !CITY_HUBS[c])).toEqual([]);
    let offered = 0;
    for (const a of cities) for (const b of cities) {
      if (a === b) continue;
      const plain = routeBetweenCities(a, b, g);
      const card = cityLeg(a, b, b, g, new Map(), none);
      expect(card.minutes, `${a}>${b}`).toBe(plain?.minutes ?? null);
      expect(flies(plain), `${a}>${b}`).toBe(flies(fastestBetweenCities(a, b, g)));
      if (card.choice?.kind !== "flight") continue;
      offered++;
      for (const way of ["flight", "ground"] as const) {
        const picks = new Set([`${a}>${b}=${way}`]);
        const leg = cityLeg(a, b, b, g, new Map(), picks);
        const taken = routeBetweenCities(a, b, g, undefined, picks);
        expect(flies(taken), `${a}>${b} ${way}`).toBe(way === "flight");
        expect([leg.minutes, cityTrainMinutes(g, new Map(), picks)(a, b, false)], `${a}>${b} ${way}`).toEqual([taken!.minutes, taken!.minutes]);
        expect(leg.minutes).toBe(card.choice[way].minutes);
      }
    }
    expect(offered).toBeGreaterThan(20);
  });

  it("the cheaper way beside one without a flight never flies", () => {
    const ground = routeBetweenCities("lake-toya", "tokyo-city", g, undefined, new Set(["lake-toya>tokyo-city=ground"]));
    expect(flies(ground)).toBe(false);
    for (const r of [nearlyAsFast(g, ground), cheaperRoute(g, ground)]) expect(flies(r)).toBe(false);
  });
});
