import { describe, expect, it } from "vitest";
import { buildGraph, ridesOf, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as aomori from "../seed/aomori";
import { fastestBetweenCities, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { checkPasses, type DatedRide } from "@/lib/engine/passes";
import { RAIL_PASSES } from "../passes";
import { allPlaces } from "@/lib/places/seed";
import { closedYearlyOn } from "@/lib/engine/closures";
import { MAINLAND, WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
// Hakodate joins at Shin-Aomori, so it goes with it.
const before = networks.filter((n) => !["aomori.ts", "hakodate.ts", "sapporo.ts", "otaru.ts", "noboribetsu.ts", "lake-toya.ts", "asahikawa-furano.ts", "okinawa-flights.ts"].includes(n.file));
const old = buildGraph(before.flatMap((n) => n.stations), before.flatMap((n) => n.edges));
const HAYABUSA = "Tohoku Shinkansen · Hayabusa";
const HAYABUSA_NORTH = "Tohoku Shinkansen · Hayabusa (Sendai–Shin-Aomori)";
const OU = "JR Ou Line";
const NEBUTAN = "Nebutan shuttle bus";
const edge = (a: string, b: string, line: string) => edges.find((e) => e.from === a && e.to === b && e.line === line);

describe("aomori.ts", () => {
  it("is registered, shares no station id, and Aomori station is the city's hub", () => {
    expect(networks.map((n) => n.file)).toContain("aomori.ts");
    const others = new Set(before.flatMap((n) => n.stations.map((s) => s.id)));
    expect(aomori.stations.filter((s) => others.has(s.id))).toEqual([]);
    expect(aomori.stations.every((s) => s.cityId === "aomori-city")).toBe(true);
    expect(hubFor("aomori-city", g)).toBe("aomori");
  });

  it("Tokyo ↔ Shin-Aomori: the Hayabusa, ¥18,110 reserved, 178 minutes, 4 stops, 713.7 km", () => {
    for (const [a, b] of [["tokyo", "shin-aomori"], ["shin-aomori", "tokyo"]]) {
      const r = route(g, a, b)!;
      expect([r.fareJpy, r.minutes, r.legs.map((l) => l.line), r.legs[0].stops], `${a} → ${b}`).toEqual([18110, 178, [HAYABUSA], 4]);
    }
  });

  it("Sendai ↔ Shin-Aomori: its own Hayabusa line, ¥11,640 reserved, 86 minutes, 2 stops, 361.9 km", () => {
    for (const [a, b] of [["sendai", "shin-aomori"], ["shin-aomori", "sendai"]]) {
      const r = route(g, a, b)!;
      expect([r.fareJpy, r.minutes, r.legs.map((l) => l.line), r.legs[0].stops], `${a} → ${b}`).toEqual([11640, 86, [HAYABUSA_NORTH], 2]);
      expect(edge(a, b, HAYABUSA_NORTH)!.km).toBe(361.9);
    }
  });

  it("Shin-Aomori ↔ Aomori: the Ou Line, ¥200, 6 minutes, 3.9 km, the next station", () => {
    for (const [a, b] of [["shin-aomori", "aomori"], ["aomori", "shin-aomori"]]) {
      const r = route(g, a, b)!;
      expect([r.fareJpy, r.minutes, r.legs.map((l) => l.line), r.legs[0].stops, edge(a, b, OU)!.km], `${a} → ${b}`).toEqual([200, 6, [OU], 1, 3.9]);
    }
  });

  it("Tokyo → Aomori goes direct to Shin-Aomori, not by Sendai", () => {
    for (const [a, b] of [["tokyo-city", "aomori-city"], ["aomori-city", "tokyo-city"]]) {
      const lines = routeBetweenCities(a, b, g)!.legs.map((l) => l.line);
      expect(lines, `${a} → ${b}`).toContain(HAYABUSA);
      expect(lines, `${a} → ${b}`).toContain(OU);
      expect(lines, `${a} → ${b}`).not.toContain(HAYABUSA_NORTH);
    }
  });

  it("the Nebutan bus runs one way round its loop: art museum 11, Sannai-Maruyama 13, back to Shin-Aomori 30, ¥300 a ride", () => {
    const out = route(g, "nebutan-shin-aomori", "sannai-maruyama-iseki-mae")!;
    expect([out.fareJpy, out.minutes]).toEqual([300, 13]);
    const back = route(g, "sannai-maruyama-iseki-mae", "nebutan-shin-aomori")!;
    expect([back.fareJpy, back.minutes]).toEqual([300, 17]);
    expect(edge("sannai-maruyama-iseki-mae", "nebutan-shin-aomori", NEBUTAN)).toBeUndefined();
  });

  it("the Japan Rail Pass covers the Hayabusa and the Ou Line", () => {
    const trip = ["2027-03-01"];
    const rides: DatedRide[] = ridesOf(route(g, "tokyo", "aomori")!).map((x) => ({ ...x, date: trip[0], journey: 0 }));
    const wanted = RAIL_PASSES.filter((p) => p.id === "jr-pass-7");
    const covered = Object.fromEntries(checkPasses(rides, trip, "2026-12-14", wanted).map((r) => [r.pass.id, r.coveredJpy]));
    expect(covered).toEqual({ "jr-pass-7": 18110 + 200 });
  });

  it("changes no journey between two other cities", () => {
    const cities = MAINLAND.filter((id) => !["aomori-city", "hakodate", "sapporo", "otaru", "noboribetsu", "lake-toya", "asahikawa", "biei", "furano"].includes(id));
    for (const a of cities) for (const b of cities) {
      if (a === b) continue;
      const now = fastestBetweenCities(a, b, g);
      const then = fastestBetweenCities(a, b, old);
      expect([now?.minutes, now?.fareJpy, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([then?.minutes, then?.fareJpy, then?.legs.map((l) => l.line)]);
    }
  }, WHOLE_NETWORK_MS);
});

describe("Aomori's places", () => {
  const p = (id: string) => allPlaces.find((x) => x.id === id)!;
  const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));

  it("has at least 8, each at a seeded station", () => {
    const mine = allPlaces.filter((x) => x.city === "aomori-city");
    expect(mine.length).toBeGreaterThanOrEqual(8);
    const ids = new Set(stations.map((s) => s.id));
    for (const x of mine) expect(ids.has(x.station!), x.id).toBe(true);
  });

  it("keeps the facts read from the places' own pages", () => {
    expect([p("aom-sannai-maruyama").cost, p("aom-sannai-maruyama").closes, p("aom-sannai-maruyama").closedYearly]).toEqual([500, "17:00", ["12-30..01-01"]]);
    expect([p("aom-warasse").cost, p("aom-warasse").closes, p("aom-warasse").closedYearly]).toEqual([620, "18:00", ["12-31..01-01", "08-09..08-10"]]);
    expect([p("aom-hakkoda-maru").closes, p("aom-hakkoda-maru").closedWeekdays, p("aom-hakkoda-maru").closedYearly]).toEqual(["16:30", [1], ["12-31..01-01"]]);
    expect([p("aom-nokkedon").opens, p("aom-nokkedon").closes, p("aom-nokkedon").closedWeekdays]).toEqual(["07:00", "16:00", [2]]);
    expect([p("aom-museum-of-art").cost, p("aom-museum-of-art").closes]).toEqual([700, "17:00"]);
    expect(closedYearlyOn(p("aom-warasse"), "2027-08-09")).not.toBeNull();
    expect([p("aom-aspam").cost, p("aom-aspam").opens, p("aom-aspam").closes]).toEqual([500, "09:00", "18:00"]);
    expect(p("aom-aspam").tip).toContain("14 and 15 January 2027");
    expect([p("aom-a-factory").closes, p("aom-a-factory").hoursVary, p("aom-a-factory").closedYearly]).toEqual(["15:00", true, ["01-01"]]);
    expect(p("aom-aspam").tip).toContain("the 360° theatre charges separately");
    expect(p("aom-hakkoda-maru").tip).toContain("fourth and first decks");
  });

  it("the Hakkoda-maru's shortest visit fits 7 August, when last entry is 16:00", () => {
    const h = p("aom-hakkoda-maru");
    expect(minutes(h.closes!) - h.taste).toBeLessThanOrEqual(16 * 60);
  });

  it("tells travellers the Nebutan runs hourly, with extra runs only on set days", () => {
    const notes = new Set(edges.filter((x) => x.line === NEBUTAN).map((x) => x.note));
    expect([...notes]).toEqual([expect.stringContaining("Hourly from Shin-Aomori, 10:00 to 17:00, with extra runs on set days")]);
  });

  it("no place's shortest visit can start after its last entry", () => {
    for (const [id, lastEntryBefore] of [["aom-sannai-maruyama", 30], ["aom-museum-of-art", 30], ["aom-warasse", 30], ["aom-hakkoda-maru", 30]] as const) {
      expect(p(id).taste, id).toBeGreaterThanOrEqual(lastEntryBefore);
      expect(minutes(p(id).closes!) - p(id).taste, id).toBeGreaterThanOrEqual(minutes(p(id).opens!));
    }
  });
});
