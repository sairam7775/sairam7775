import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as seed from "../seed/beppu-yufuin";
import { CITY_HUBS, hubFor, routeBetweenCities } from "@/lib/engine/route";

const g = buildGraph(stations, edges);
const before = networks.filter((n) => n.file !== "beppu-yufuin.ts");
const old = buildGraph(before.flatMap((n) => n.stations), before.flatMap((n) => n.edges));

describe("beppu-yufuin.ts", () => {
  it("is registered, shares no station id, and is all in Beppu or Yufuin", () => {
    expect(networks.map((n) => n.file)).toContain("beppu-yufuin.ts");
    const others = new Set(before.flatMap((n) => n.stations.map((s) => s.id)));
    expect(seed.stations.filter((s) => others.has(s.id))).toEqual([]);
    expect(seed.stations.every((s) => s.cityId === "beppu" || s.cityId === "yufuin")).toBe(true);
    expect([hubFor("beppu", g), hubFor("yufuin", g)]).toEqual(["beppu", "yufuin"]);
  });

  it.each([
    ["beppu", 6380, 125, "Sonic"],
    ["yufuin", 6130, 135, "Yufuin no Mori"],
  ] as const)("Fukuoka ↔ %s: one train, ¥%i", (city, yen, minutes, line) => {
    for (const [a, b] of [["fukuoka-city", city], [city, "fukuoka-city"]]) {
      const r = routeBetweenCities(a, b, g)!;
      expect([r.fareJpy, r.fareKind, r.minutes, r.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([yen, "exact", minutes, [line]]);
    }
  });

  it("Beppu ↔ Yufuin: the bus, ¥1,100, 53 minutes", () => {
    for (const [a, b] of [["beppu", "yufuin"], ["yufuin", "beppu"]]) {
      const r = routeBetweenCities(a, b, g)!;
      expect([r.fareJpy, r.minutes, r.legs.map((l) => l.mode)], `${a} → ${b}`).toEqual([1100, 53, ["bus"]]);
    }
  });

  it("Beppu's buses: Kannawa ¥390, the ropeway ¥500, Takasakiyama ¥280", () => {
    expect(route(g, "beppu", "kannawa")!.fareJpy).toBe(390);
    expect(route(g, "beppu", "beppu-ropeway")!.fareJpy).toBe(500);
    expect(route(g, "beppu", "takasakiyama")!.fareJpy).toBe(280);
  });

  it("changes no journey between two other cities", () => {
    const cities = Object.keys(CITY_HUBS).filter((id) => id !== "beppu" && id !== "yufuin");
    for (const a of cities) for (const b of cities) {
      if (a === b) continue;
      const now = routeBetweenCities(a, b, g);
      const then = routeBetweenCities(a, b, old);
      expect([now?.minutes, now?.fareJpy, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([then?.minutes, then?.fareJpy, then?.legs.map((l) => l.line)]);
    }
  });
});
