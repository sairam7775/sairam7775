import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as kurashiki from "../seed/kurashiki";
import { CITY_HUBS, fastestBetweenCities, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { allPlaces } from "@/lib/places/seed";
import { WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
const before = networks.filter((n) => n.file !== "kurashiki.ts");
const old = buildGraph(before.flatMap((n) => n.stations), before.flatMap((n) => n.edges));

describe("kurashiki.ts", () => {
  it("is registered, shares no station id, and is all in Kurashiki", () => {
    expect(networks.map((n) => n.file)).toContain("kurashiki.ts");
    const others = new Set(before.flatMap((n) => n.stations.map((s) => s.id)));
    expect(kurashiki.stations.filter((s) => others.has(s.id))).toEqual([]);
    expect(kurashiki.stations.every((s) => s.cityId === "kurashiki")).toBe(true);
    expect(hubFor("kurashiki", g)).toBe("kurashiki");
  });

  it("Okayama ↔ Kurashiki: the JR Sanyo Line, ¥330, 17 minutes", () => {
    for (const [a, b] of [["okayama-city", "kurashiki"], ["kurashiki", "okayama-city"]]) {
      const r = routeBetweenCities(a, b, g)!;
      expect([r.fareJpy, r.fareKind, r.minutes, r.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([330, "exact", 17, ["JR Sanyo Line"]]);
    }
  });

  it("from Shin-Osaka: the Nozomi to Okayama and a change (two tickets, a documented limit)", () => {
    const r = route(g, "shin-osaka", "kurashiki")!;
    expect([r.fareJpy, r.transfers, r.legs.map((l) => l.line)]).toEqual([5610 + 330, 1, ["Sanyo Shinkansen · Nozomi", "JR Sanyo Line"]]);
  });

  it("changes no journey between two other cities", () => {
    const cities = Object.keys(CITY_HUBS).filter((id) => id !== "kurashiki");
    for (const a of cities) for (const b of cities) {
      if (a === b) continue;
      const now = fastestBetweenCities(a, b, g);
      const then = fastestBetweenCities(a, b, old);
      expect([now?.minutes, now?.fareJpy, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([then?.minutes, then?.fareJpy, then?.legs.map((l) => l.line)]);
    }
  }, WHOLE_NETWORK_MS);
});

describe("Kurashiki's places", () => {
  const p = (id: string) => allPlaces.find((x) => x.id === id)!;

  it("has at least 8, each at Kurashiki station", () => {
    const mine = allPlaces.filter((x) => x.city === "kurashiki");
    expect(mine.length).toBeGreaterThanOrEqual(8);
    for (const x of mine) expect(x.station, x.id).toBe("kurashiki");
  });

  it("keeps the facts read from the venues' own pages", () => {
    expect([p("krs-ohara").cost, p("krs-ohara").opens, p("krs-ohara").closes, p("krs-ohara").hoursVary, p("krs-ohara").closedWeekdays]).toEqual([2000, "09:00", "15:00", true, [1]]);
    expect(p("krs-ohara").closedYearly ?? []).toEqual([]);
    expect([p("krs-ohashi").cost, p("krs-ohashi").closedYearly]).toEqual([550, ["12-28..01-03"]]);
    expect(p("krs-ohashi").tip).toMatch(/Fridays from December to February/);
    // Fridays closed for the planner too, not only in the tip.
    expect(p("krs-ohashi").closedWeekdays).toEqual([5]);
    // The shortest season's last departure, and the New Year break.
    expect([p("krs-boat").cost, p("krs-boat").opens, p("krs-boat").closes, p("krs-boat").closedYearly]).toEqual([1000, "09:30", "15:00", ["12-29..01-03"]]);
    expect(p("krs-boat").tip).toMatch(/January and February/);
    expect(p("krs-monogatari").closedYearly).toEqual(["12-29..01-03"]);
  });
});
