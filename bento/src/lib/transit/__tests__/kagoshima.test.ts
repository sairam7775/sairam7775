import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as kagoshima from "../seed/kagoshima";
import { CITY_HUBS, fastestBetweenCities, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { allPlaces } from "@/lib/places/seed";
import { WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
const before = networks.filter((n) => n.file !== "kagoshima.ts");
const old = buildGraph(before.flatMap((n) => n.stations), before.flatMap((n) => n.edges));
const SAKURA = "Kyushu Shinkansen · Sakura";

describe("kagoshima.ts", () => {
  it("is registered, shares no station id, and is all in Kagoshima", () => {
    expect(networks.map((n) => n.file)).toContain("kagoshima.ts");
    const others = new Set(before.flatMap((n) => n.stations.map((s) => s.id)));
    expect(kagoshima.stations.filter((s) => others.has(s.id))).toEqual([]);
    expect(kagoshima.stations.every((s) => s.cityId === "kagoshima-city")).toBe(true);
    expect(hubFor("kagoshima-city", g)).toBe("kagoshima-chuo");
  });

  it("Fukuoka ↔ Kagoshima: one Sakura ticket, ¥11,420, 101 minutes", () => {
    for (const [a, b] of [["fukuoka-city", "kagoshima-city"], ["kagoshima-city", "fukuoka-city"]]) {
      const r = routeBetweenCities(a, b, g)!;
      expect([r.fareJpy, r.fareKind, r.minutes, r.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([11420, "exact", 101, [SAKURA]]);
    }
  });

  it("Kumamoto ↔ Kagoshima: the Sakura or Tsubame, ¥7,440, 62 minutes", () => {
    for (const [a, b] of [["kumamoto-city", "kagoshima-city"], ["kagoshima-city", "kumamoto-city"]]) {
      const r = routeBetweenCities(a, b, g)!;
      expect([r.fareJpy, r.fareKind, r.minutes, r.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([7440, "exact", 62, ["Kyushu Shinkansen · Sakura or Tsubame"]]);
    }
  });

  it("the tram: ¥200 a ride, to Tenmonkan or the port", () => {
    expect(route(g, "kagoshima-chuo", "tenmonkan-dori")!.fareJpy).toBe(200);
    const r = route(g, "kagoshima-chuo", "suizokukan-guchi")!;
    expect([r.fareJpy, r.transfers]).toEqual([200, 0]);
  });

  it("the ferry to Sakurajima: ¥250 each way, 15 minutes on the water", () => {
    for (const [a, b] of [["kagoshima-ferry", "sakurajima-port"], ["sakurajima-port", "kagoshima-ferry"]]) {
      const r = route(g, a, b)!;
      expect([r.fareJpy, r.minutes], `${a} → ${b}`).toEqual([250, 15]);
    }
    // From the station: the tram, the walk to the pier and the ferry.
    expect(route(g, "kagoshima-chuo", "sakurajima-port")!.fareJpy).toBe(200 + 250);
  });

  it("Senganen: the JR local, ¥240, 8 minutes", () => {
    const r = route(g, "kagoshima-chuo", "senganen")!;
    expect([r.fareJpy, r.fareKind, r.minutes]).toEqual([240, "exact", 8]);
  });

  it("reaches every station from Kagoshima-Chuo and back", () => {
    for (const s of kagoshima.stations) {
      expect(route(g, "kagoshima-chuo", s.id), s.id).not.toBeNull();
      expect(route(g, s.id, "kagoshima-chuo"), s.id).not.toBeNull();
    }
  });

  it("changes no journey between two other cities", () => {
    const cities = Object.keys(CITY_HUBS).filter((id) => id !== "kagoshima-city");
    for (const a of cities) for (const b of cities) {
      if (a === b) continue;
      const now = fastestBetweenCities(a, b, g);
      const then = fastestBetweenCities(a, b, old);
      expect([now?.minutes, now?.fareJpy, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([then?.minutes, then?.fareJpy, then?.legs.map((l) => l.line)]);
    }
  }, WHOLE_NETWORK_MS);
});

describe("Kagoshima's places", () => {
  const p = (id: string) => allPlaces.find((x) => x.id === id)!;

  it("has at least 8, each at a seeded station or none", () => {
    const mine = allPlaces.filter((x) => x.city === "kagoshima-city");
    expect(mine.length).toBeGreaterThanOrEqual(8);
    const ids = new Set(stations.map((s) => s.id));
    for (const x of mine) expect(x.station === null || ids.has(x.station), x.id).toBe(true);
  });

  it("keeps the facts read from the venues' own pages", () => {
    expect([p("kgs-senganen").cost, p("kgs-senganen").opens, p("kgs-senganen").closes]).toEqual([1600, "09:00", "17:00"]);
    expect([p("kgs-reimeikan").cost, p("kgs-reimeikan").closedWeekdays, p("kgs-reimeikan").closedYearly]).toEqual([430, [1], ["12-31..01-02"]]);
    expect(p("kgs-reimeikan").tip).toMatch(/25th/);
    expect([p("kgs-aquarium").cost, p("kgs-aquarium").opens, p("kgs-aquarium").closes]).toEqual([2000, "09:30", "18:00"]);
    expect(p("kgs-aquarium").tip).toMatch(/first Monday of December/);
    expect(p("kgs-yunohira").station).toBeNull();
  });
});
