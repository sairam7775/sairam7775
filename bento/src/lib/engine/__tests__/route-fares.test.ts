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
    // (¥14,770), and ¥190 on to Osaka Station. JR's one ticket is ¥13,870
    // all the way: its city-zone rule isn't modelled (transit.md), so this
    // is ¥190 high and shown as an estimate.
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
    // Out by Peach from Fukuoka, whose fare Bento doesn't have, and back to
    // Kansai, quicker with the wind: two different journeys.
    expect(oneWay).toEqual(["himeji ⇄ iriomote", "himeji ⇄ ishigaki", "himeji ⇄ taketomi"]);
  }, WHOLE_NETWORK_MS);

  it.each([
    ["kyoto", 13320, 127],
    // 141 in the timetable: the search goes by Kyoto, without the minute the
    // train stands there.
    ["shin-osaka", 13870, 140],
    ["himeji", 15400, 170],
    ["hiroshima", 18380, 223],
    ["okayama", 16600, 190],
    ["hakata", 22220, 290],
  ])("prices Shinagawa and %s as one ticket, the same both ways", (id, yen, minutes) => {
    for (const [from, to] of [["shinagawa", id], [id, "shinagawa"]]) {
      const r = route(graph, from, to)!;
      expect([from, to, r.fareJpy, r.unpricedRides, r.legs.length, r.minutes]).toEqual([from, to, yen, 0, 1, minutes]);
    }
  });

  it("keeps the timetable's 13 minutes between Kyoto and Shin-Osaka", () => {
    expect(edges.find((e) => e.from === "kyoto" && e.to === "shin-osaka" && e.line.includes("Nozomi"))!.minutes).toBe(13);
  });

  // Staying on one train past a stop is the direct ride, whichever of the
  // two ways round the search took: its ticket, its note, its one ride.
  it("prices a train ridden on past a stop as its own direct ticket", () => {
    const st = ["a", "b", "c"].map((id) => ({ ...stations[0], id, name: id.toUpperCase(), cityId: id }));
    const base = { line: "Fast · Express", mode: "rail" as const, operator: "jr-central" };
    const net = (direct: number | null) => buildGraph(st, [
      { ...base, from: "a", to: "b", minutes: 10, stops: 1, fareJpy: 1000, note: "To B." },
      { ...base, from: "b", to: "c", minutes: 10, stops: 1, km: 7 },
      { ...base, from: "a", to: "c", minutes: 21, stops: 2, fareJpy: direct, note: "To C." },
    ]);
    const r = route(net(1300), "a", "c")!;
    expect([r.minutes, r.fareJpy, r.fareKind, r.unpricedRides]).toEqual([20, 1300, "exact", 0]);
    expect(r.legs).toHaveLength(1);
    expect(r.legs[0].notes).toEqual(["To C."]);
    expect(r.legs[0].rides.map((x) => [x.fromStationId, x.toStationId, x.fareJpy, x.fareRun])).toEqual([["a", "c", 1300, null]]);
    // With no fare of its own the direct ride says nothing about the price.
    expect(route(net(null), "a", "c")!.unpricedRides).toBe(1);
  });

  it("keeps two operators' rides on one train apart, though the line has a direct ride", () => {
    const st = ["a", "b", "c"].map((id) => ({ ...stations[0], id, name: id.toUpperCase(), cityId: id }));
    const base = { line: "Through · Express", mode: "rail" as const, fareJpy: 500, stops: 1 };
    const r = route(buildGraph(st, [
      { ...base, operator: "jr-east", from: "a", to: "b", minutes: 10 },
      { ...base, operator: "tobu", from: "b", to: "c", minutes: 10 },
      { ...base, operator: "jr-east", from: "a", to: "c", minutes: 21, fareJpy: 900 },
    ]), "a", "c")!;
    expect(r.legs[0].rides.map((x) => [x.operator, x.fareJpy])).toEqual([["jr-east", 500], ["tobu", 500]]);
    expect(r.fareJpy).toBe(1000);
    // No operator given and a null one say the same thing.
    const bare = { line: base.line, mode: base.mode, fareJpy: 500, stops: 1 };
    expect(route(buildGraph(st, [
      { ...bare, from: "a", to: "b", minutes: 10 },
      { ...bare, operator: null, from: "b", to: "c", minutes: 10 },
      { ...bare, operator: null, from: "a", to: "c", minutes: 21, fareJpy: 900 },
    ]), "a", "c")!.fareJpy).toBe(900);
  });

  // With an unreserved ticket you stand then, and all Bento prices is the
  // unreserved fare.
  it("says on every Nozomi fare that all seats are reserved in the busiest weeks", () => {
    const silent = edges.filter((e) => e.line.includes("Nozomi") && e.fareJpy != null && !e.note?.includes("every Nozomi seat is reserved"));
    expect(silent.map((e) => `${e.from} → ${e.to}`)).toEqual([]);
  });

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
