import { describe, expect, it } from "vitest";
import { buildGraph, ridesOf, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as uji from "../seed/uji";
import { CITY_HUBS, fastestBetweenCities, hubFor } from "@/lib/engine/route";
import { checkPasses, type DatedRide } from "@/lib/engine/passes";
import { RAIL_PASSES } from "../passes";
import { allPlaces } from "@/lib/places/seed";
import { WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
const before = networks.filter((n) => n.file !== "uji.ts");
const old = buildGraph(before.flatMap((n) => n.stations), before.flatMap((n) => n.edges));
const LOCAL = "JR Nara Line · Local";

describe("uji.ts", () => {
  it("is registered, shares no station id, and Uji is the city's hub", () => {
    expect(networks.map((n) => n.file)).toContain("uji.ts");
    const others = new Set(before.flatMap((n) => n.stations.map((s) => s.id)));
    expect(uji.stations.filter((s) => others.has(s.id))).toEqual([]);
    expect(hubFor("uji", g)).toBe("uji");
  });

  it("Kyoto ↔ Uji: the JR Nara Line local, ¥240, 24 minutes, 8 stops, 14.9 km", () => {
    for (const [a, b] of [["kyoto", "uji"], ["uji", "kyoto"]]) {
      const r = route(g, a, b)!;
      const e = edges.find((x) => x.from === a && x.to === b && x.line === LOCAL)!;
      expect([r.fareJpy, r.minutes, r.legs.map((l) => l.line), r.legs[0].stops, e.km], `${a} → ${b}`).toEqual([240, 24, [LOCAL], 8, 14.9]);
    }
  });

  it("the Kansai-Hiroshima Area Pass counts the ride, as it does Kyoto – Nara", () => {
    const trip = ["2027-03-01"];
    const rides: DatedRide[] = ridesOf(route(g, "kyoto", "uji")!).map((x) => ({ ...x, date: trip[0], journey: 0 }));
    const pass = RAIL_PASSES.filter((x) => x.id === "kansai-hiroshima-5");
    expect(checkPasses(rides, trip, "2026-12-17", pass).map((r) => r.coveredJpy)).toEqual([240]);
  });

  it("changes no journey between two other cities", () => {
    const cities = Object.keys(CITY_HUBS).filter((id) => id !== "uji");
    for (const a of cities) for (const b of cities) {
      if (a === b) continue;
      const now = fastestBetweenCities(a, b, g);
      const then = fastestBetweenCities(a, b, old);
      expect([now?.minutes, now?.fareJpy, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([then?.minutes, then?.fareJpy, then?.legs.map((l) => l.line)]);
    }
  }, WHOLE_NETWORK_MS);
});

describe("Uji's places", () => {
  const p = (id: string) => allPlaces.find((x) => x.id === id)!;
  const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));

  it("has at least 8, each at a seeded station", () => {
    const mine = allPlaces.filter((x) => x.city === "uji");
    expect(mine.length).toBeGreaterThanOrEqual(8);
    const ids = new Set(stations.map((s) => s.id));
    for (const x of mine) expect(ids.has(x.station!), x.id).toBe(true);
  });

  it("keeps the facts read from the places' own pages", () => {
    expect([p("uji-byodoin").cost, p("uji-byodoin").opens, p("uji-byodoin").closes]).toEqual([700, "08:45", "17:30"]);
    expect([p("uji-genji-museum").cost, p("uji-genji-museum").closedWeekdays, p("uji-genji-museum").walk]).toEqual([600, [1], 15]);
    expect([p("uji-taihoan").cost, p("uji-taihoan").opens, p("uji-taihoan").closes]).toEqual([1500, "10:00", "16:00"]);
    expect(p("uji-byodoin").tip).toContain("¥300");
    expect(p("uji-byodoin").tip).toContain("16:45");
  });

  it("the tea house closes 21 December to 9 January and takes bookings first", () => {
    expect([p("uji-taihoan").closedYearly, p("uji-taihoan").booking, p("uji-taihoan").lead]).toEqual([["12-21..01-09"], "recommended", 1]);
    expect(p("uji-taihoan").tip).not.toContain("no booking needed");
    expect(minutes(p("uji-taihoan").closes!) - p("uji-taihoan").taste).toBeLessThanOrEqual(minutes("15:30"));
  });

  it("Koshoji and Ujigami Shrine keep their hours, so no visit is planned after 16:00", () => {
    expect([p("uji-koshoji").cost, p("uji-koshoji").opens, p("uji-koshoji").closes, p("uji-koshoji").walk]).toEqual([500, "10:00", "16:00", 30]);
    expect([p("uji-ujigami").opens, p("uji-ujigami").closes, p("uji-ujigami").walk]).toEqual(["09:00", "16:00", 20]);
  });

  it("no shortest visit can start after the last entry", () => {
    expect(minutes(p("uji-byodoin").closes!) - p("uji-byodoin").taste).toBeLessThanOrEqual(minutes("17:15"));
    expect(minutes(p("uji-genji-museum").closes!) - p("uji-genji-museum").taste).toBeLessThanOrEqual(minutes("16:30"));
  });
});
