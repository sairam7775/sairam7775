import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as takayama from "../seed/takayama";
import { hubFor, routeBetweenCities } from "@/lib/engine/route";

const g = buildGraph(stations, edges);
// The network as it was without Takayama.
const before = networks.filter((n) => n.file !== "takayama.ts");
const old = buildGraph(before.flatMap((n) => n.stations), before.flatMap((n) => n.edges));

describe("takayama.ts", () => {
  it("is registered, shares no station id, and only Nagoya is outside Takayama", () => {
    expect(networks.map((n) => n.file)).toContain("takayama.ts");
    const others = new Set(before.flatMap((n) => n.stations.map((s) => s.id)));
    expect(takayama.stations.filter((s) => others.has(s.id))).toEqual([]);
    expect(takayama.stations.filter((s) => s.cityId !== "takayama").map((s) => [s.id, s.cityId])).toEqual([["nagoya", null]]);
    expect(hubFor("takayama", g)).toBe("takayama");
  });

  it.each([["tokyo", 15290], ["kyoto", 10450], ["shin-osaka", 11110]])("%s ↔ Takayama: the Shinkansen and the Hida, at the through fare", (from, fare) => {
    for (const [a, b] of [[from, "takayama"], ["takayama", from]]) {
      const r = route(g, a, b)!;
      expect(r.legs.map((l) => l.line).sort()).toEqual(["Hida", "Tokaido Shinkansen · Nozomi"]);
      expect([r.fareJpy, r.fareKind]).toEqual([fare, "exact"]);
    }
  });

  it("Takayama ↔ Kanazawa: the direct bus, one ticket", () => {
    for (const [a, b] of [["takayama", "kanazawa"], ["kanazawa", "takayama"]]) {
      const r = routeBetweenCities(a, b, g)!;
      expect(r.legs.map((l) => l.line)).toEqual(["Takayama–Kanazawa Highway Bus"]);
      expect([r.minutes, r.fareJpy]).toEqual([140, 4400]);
    }
  });

  it("Takayama ↔ Shirakawa-go: 50 minutes, ¥2,900", () => {
    for (const [a, b] of [["takayama", "shirakawa-go"], ["shirakawa-go", "takayama"]]) {
      const r = routeBetweenCities(a, b, g)!;
      expect([r.legs.length, r.minutes, r.fareJpy]).toEqual([1, 50, 2900]);
    }
  });

  it("the bus to the folk village costs ¥100", () => {
    expect([route(g, "takayama", "hida-no-sato")!.minutes, route(g, "takayama", "hida-no-sato")!.fareJpy]).toEqual([10, 100]);
  });

  it("changes no journey between the other cities", () => {
    const cities = ["tokyo-city", "kyoto-city", "osaka-city", "nara-city", "hiroshima-city", "himeji", "kanazawa", "hakone", "nikko", "kawaguchiko", "koyasan", "kamakura", "yokohama"];
    for (const a of cities) for (const b of cities) if (a !== b) {
      const now = routeBetweenCities(a, b, g), was = routeBetweenCities(a, b, old);
      expect([now?.minutes, now?.fareJpy, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([was?.minutes, was?.fareJpy, was?.legs.map((l) => l.line)]);
    }
  });
});
