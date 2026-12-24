import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as kumamoto from "../seed/kumamoto";
import { CITY_HUBS, fastestBetweenCities, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
// Kagoshima joins at Kumamoto, so it goes too.
const before = networks.filter((n) => n.file !== "kumamoto.ts" && n.file !== "kagoshima.ts");
const old = buildGraph(before.flatMap((n) => n.stations), before.flatMap((n) => n.edges));

describe("kumamoto.ts", () => {
  it("is registered, shares no station id, and is all in Kumamoto", () => {
    expect(networks.map((n) => n.file)).toContain("kumamoto.ts");
    const others = new Set(before.flatMap((n) => n.stations.map((s) => s.id)));
    expect(kumamoto.stations.filter((s) => others.has(s.id))).toEqual([]);
    expect(kumamoto.stations.every((s) => s.cityId === "kumamoto-city")).toBe(true);
    expect(hubFor("kumamoto-city", g)).toBe("kumamoto");
  });

  it("Fukuoka ↔ Kumamoto: the Sakura, ¥5,310, 38 minutes", () => {
    for (const [a, b] of [["fukuoka-city", "kumamoto-city"], ["kumamoto-city", "fukuoka-city"]]) {
      const r = routeBetweenCities(a, b, g)!;
      expect([r.fareJpy, r.fareKind, r.minutes, r.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([5310, "exact", 38, ["Kyushu Shinkansen · Sakura"]]);
    }
  });

  it("the tram: ¥200 to the castle or to Suizenji", () => {
    expect(route(g, "kumamoto", "kumamotojo-mae")!.fareJpy).toBe(200);
    const s = route(g, "kumamoto", "suizenji-koen")!;
    expect([s.fareJpy, s.transfers]).toEqual([200, 0]);
    expect(route(g, "hanabatacho", "suizenji-koen")!.fareJpy).toBe(200);
  });

  it("Nagasaki ↔ Kumamoto: via Hakata, two tickets (a documented limit)", () => {
    for (const [a, b] of [["nagasaki-city", "kumamoto-city"], ["kumamoto-city", "nagasaki-city"]]) {
      const r = routeBetweenCities(a, b, g)!;
      expect([r.fareJpy, r.transfers], `${a} → ${b}`).toEqual([5960 + 5310, 2]);
    }
  });

  it("reaches every station from Kumamoto and back", () => {
    for (const s of kumamoto.stations) {
      expect(route(g, "kumamoto", s.id), s.id).not.toBeNull();
      expect(route(g, s.id, "kumamoto"), s.id).not.toBeNull();
    }
  });

  it("changes no journey between two other cities", () => {
    const cities = Object.keys(CITY_HUBS).filter((id) => id !== "kumamoto-city" && id !== "kagoshima-city");
    for (const a of cities) for (const b of cities) {
      if (a === b) continue;
      const now = fastestBetweenCities(a, b, g);
      const then = fastestBetweenCities(a, b, old);
      expect([now?.minutes, now?.fareJpy, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([then?.minutes, then?.fareJpy, then?.legs.map((l) => l.line)]);
    }
  }, WHOLE_NETWORK_MS);
});
