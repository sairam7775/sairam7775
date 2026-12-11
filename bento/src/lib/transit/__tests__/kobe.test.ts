import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as kobe from "../seed/kobe";
import { hubFor, routeBetweenCities } from "@/lib/engine/route";

const g = buildGraph(stations, edges);
const before = networks.filter((n) => n.file !== "kobe.ts");
const old = buildGraph(before.flatMap((n) => n.stations), before.flatMap((n) => n.edges));

describe("kobe.ts", () => {
  it("is registered, shares no station id, and is all in Kobe", () => {
    expect(networks.map((n) => n.file)).toContain("kobe.ts");
    const others = new Set(before.flatMap((n) => n.stations.map((s) => s.id)));
    expect(kobe.stations.filter((s) => others.has(s.id))).toEqual([]);
    expect(kobe.stations.filter((s) => s.cityId !== "kobe")).toEqual([]);
    expect(hubFor("kobe", g)).toBe("sannomiya");
  });

  it("Osaka ↔ Kobe: the Special Rapid, ¥420", () => {
    for (const [a, b] of [["osaka-city", "kobe"], ["kobe", "osaka-city"]]) {
      const r = routeBetweenCities(a, b, g)!;
      expect([r.legs.map((l) => l.line), r.minutes, r.fareJpy]).toEqual([["JR Kobe Line · Special Rapid"], 23, 420]);
    }
  });

  it("Kyoto ↔ Kobe: one train, ¥1,110", () => {
    for (const [a, b] of [["kyoto-city", "kobe"], ["kobe", "kyoto-city"]]) {
      const r = routeBetweenCities(a, b, g)!;
      expect([r.legs.length, r.minutes, r.fareJpy]).toEqual([1, 53, 1110]);
    }
  });

  it("Tokyo → Kobe: the Shinkansen to Shin-Kobe, then the subway, whose fare is left out and said to be", () => {
    const r = routeBetweenCities("tokyo-city", "kobe", g)!;
    expect(r.legs.map((l) => l.to.id)).toEqual(["shin-kobe", "sannomiya"]);
    expect([r.fareJpy, r.unpricedRides]).toEqual([14420, 1]);
  });

  it("reaches every station from Osaka and back", () => {
    for (const s of kobe.stations) {
      expect(route(g, "osaka", s.id), s.id).not.toBeNull();
      expect(route(g, s.id, "osaka"), s.id).not.toBeNull();
    }
    expect([route(g, "sannomiya", "arima-onsen")!.minutes, route(g, "sannomiya", "arima-onsen")!.fareJpy]).toEqual([40, 720]);
  });

  it("changes no journey between the other cities", () => {
    const cities = ["tokyo-city", "kyoto-city", "osaka-city", "nara-city", "hiroshima-city", "miyajima", "himeji", "kanazawa", "hakone", "nikko", "kawaguchiko", "koyasan", "takayama", "shirakawa-go"];
    for (const a of cities) for (const b of cities) if (a !== b) {
      const now = routeBetweenCities(a, b, g), was = routeBetweenCities(a, b, old);
      expect([now?.minutes, now?.fareJpy, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([was?.minutes, was?.fareJpy, was?.legs.map((l) => l.line)]);
    }
  });
});
