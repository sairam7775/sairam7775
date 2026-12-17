/** A leg's fare is the whole fare or nothing: a part of it must never read
 *  as the price of the journey. */
import { describe, expect, it } from "vitest";
import { buildGraph, route } from "@/lib/transit/graph";
import { edges, stations } from "@/lib/transit/seed";
import { WHOLE_NETWORK_MS } from "@/lib/transit/__tests__/whole-network";
import { CITY_HUBS, assessRoute, routeBetweenCities, type CityFacts } from "../route";

const graph = buildGraph(stations, edges);
const city = (id: string, hubStation: string | null = null): [string, CityFacts] =>
  [id, { id, name: id, tier: "deep", verifiedPlaces: 30, transitNote: null, hubStation }];
const facts = new Map<string, CityFacts>([city("tokyo-city"), city("kamakura"), city("haneda", "haneda-t3")]);

describe("assessRoute fares", () => {
  it("leaves a leg's fare unknown when any ride on it has no fare", () => {
    // Haneda T3 → Tokyo: the monorail (unpriced) then JR (¥199).
    const a = assessRoute([{ cityId: "haneda", nights: 1 }, { cityId: "tokyo-city", nights: 2 }], facts, graph, 3);
    expect(a.legs).toHaveLength(1);
    expect(a.legs[0].minutes).not.toBeNull();
    expect(a.legs[0].fareJpy).toBeNull();
    expect(a.legs[0].summary).toContain("fare not in Bento yet");
  });

  it("keeps the fare of a leg Bento can price whole", () => {
    const a = assessRoute([{ cityId: "tokyo-city", nights: 2 }, { cityId: "kamakura", nights: 1 }], facts, graph, 3);
    expect(a.legs[0].fareJpy).toBe(1034);
    expect(a.legs[0].fareKind).toBe("estimate");
  });

  // Kyoto → Tokyo tied with Kyoto → Shinagawa → Tokyo on the same train, and
  // the tie went to the pair with the unpriced last hop: no fare, while
  // Tokyo → Kyoto showed ¥13,320.
  it.each([
    ["kyoto-city", 13320],
    // The direct Nozomi ¥13,870, not Tokyo – Kyoto plus Kyoto – Shin-Osaka
    // (¥14,770), and ¥190 on to Osaka Station.
    ["osaka-city", 14060],
    // One through ticket (Yahoo, 18 December 2026), not Tokyo – Shin-Osaka
    // plus Shin-Osaka on (¥24,290 and ¥17,150).
    ["hiroshima-city", 18380],
    ["himeji", 15400],
  ])("prices Tokyo and %s as one ticket, the same both ways", (id, yen) => {
    for (const [from, to] of [["tokyo-city", id], [id, "tokyo-city"]]) {
      const r = routeBetweenCities(from, to, graph)!;
      expect([from, to, r.fareJpy, r.unpricedRides ?? 0]).toEqual([from, to, yen, 0]);
    }
  });

  it("never prices a journey between two cities one way only", () => {
    const ids = Object.keys(CITY_HUBS).sort();
    const unpriced = (a: string, b: string) => (routeBetweenCities(a, b, graph)?.unpricedRides ?? 0) > 0;
    const oneWay = ids.flatMap((a) => ids.filter((b) => a < b && unpriced(a, b) !== unpriced(b, a)).map((b) => `${a} ⇄ ${b}`));
    expect(oneWay).toEqual([]);
  }, WHOLE_NETWORK_MS);

  // The Nozomi tickets to Kyoto and on from there cost ¥900 more than one
  // ticket on the same train.
  it("never prices one Nozomi ride between the biggest stops as two tickets", () => {
    const stops = ["tokyo", "shinagawa", "nagoya", "kyoto", "shin-osaka"];
    const line = "Tokaido Shinkansen · Nozomi";
    for (const a of stops) {
      for (const b of stops) {
        const direct = edges.find((e) => e.from === a && e.to === b && e.line === line && e.fareJpy != null);
        if (direct) expect([a, b, route(graph, a, b)!.fareJpy]).toEqual([a, b, direct.fareJpy]);
      }
    }
  });
});
