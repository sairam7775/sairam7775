import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as dazaifu from "../seed/dazaifu";
import { CITY_HUBS, fastestBetweenCities, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
const before = networks.filter((n) => n.file !== "dazaifu.ts");
const old = buildGraph(before.flatMap((n) => n.stations), before.flatMap((n) => n.edges));

describe("dazaifu.ts", () => {
  it("is registered, shares no station id, and is in Dazaifu but Tenjin and a place to change", () => {
    expect(networks.map((n) => n.file)).toContain("dazaifu.ts");
    const others = new Set(before.flatMap((n) => n.stations.map((s) => s.id)));
    expect(dazaifu.stations.filter((s) => others.has(s.id))).toEqual([]);
    expect(dazaifu.stations.filter((s) => s.cityId !== "dazaifu").map((s) => s.id)).toEqual(["nishitetsu-fukuoka", "nishitetsu-futsukaichi"]);
    expect(hubFor("dazaifu", g)).toBe("dazaifu");
  });

  it("Tenjin ↔ Dazaifu: change at Futsukaichi, ¥480, half an hour", () => {
    for (const [a, b] of [["nishitetsu-fukuoka", "dazaifu"], ["dazaifu", "nishitetsu-fukuoka"]]) {
      const r = route(g, a, b)!;
      expect([r.fareJpy, r.minutes, r.transfers], `${a} → ${b}`).toEqual([480, 30, 1]);
    }
  });

  it("Fukuoka ↔ Dazaifu, hub to hub: the subway to Tenjin, then Nishitetsu", () => {
    for (const [a, b] of [["fukuoka-city", "dazaifu"], ["dazaifu", "fukuoka-city"]]) {
      const r = routeBetweenCities(a, b, g)!;
      // Subway Hakata – Tenjin ¥210 and Nishitetsu ¥480.
      expect([r.fareJpy, r.unpricedRides], `${a} → ${b}`).toEqual([690, 0]);
      expect(r.minutes, `${a} → ${b}`).toBeGreaterThanOrEqual(40);
      expect(r.legs.map((l) => l.line).filter((l) => l !== "walk")).toEqual(
        a === "dazaifu" ? ["Nishitetsu Dazaifu Line", "Nishitetsu Tenjin Omuta Line", "Fukuoka Subway Airport Line"] : ["Fukuoka Subway Airport Line", "Nishitetsu Tenjin Omuta Line", "Nishitetsu Dazaifu Line"],
      );
    }
  });

  it("Dazaifu ↔ Tofuromae: back to Futsukaichi and one stop on, both ways", () => {
    for (const [a, b] of [["dazaifu", "tofuromae"], ["tofuromae", "dazaifu"]]) {
      const r = route(g, a, b)!;
      // 2.4 + 1.4 km: ¥240; 5 + 5 at the change + 3 minutes.
      expect([r.fareJpy, r.minutes, r.transfers], `${a} → ${b}`).toEqual([240, 13, 1]);
    }
  });

  it("names no change for Dazaifu on the way back to Tenjin", () => {
    const r = route(g, "dazaifu", "nishitetsu-fukuoka")!;
    expect(r.legs.flatMap((l) => l.notes).join(" ")).not.toMatch(/change|Dazaifu/i);
  });

  it("changes no journey between two other cities", () => {
    const cities = Object.keys(CITY_HUBS).filter((id) => id !== "dazaifu");
    for (const a of cities) for (const b of cities) {
      if (a === b) continue;
      const now = fastestBetweenCities(a, b, g);
      const then = fastestBetweenCities(a, b, old);
      expect([now?.minutes, now?.fareJpy, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([then?.minutes, then?.fareJpy, then?.legs.map((l) => l.line)]);
    }
  }, WHOLE_NETWORK_MS);
});
