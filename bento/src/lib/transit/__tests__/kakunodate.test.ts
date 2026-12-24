import { describe, expect, it } from "vitest";
import { buildGraph, ridesOf, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as kakunodate from "../seed/kakunodate";
import { CITY_HUBS, fastestBetweenCities, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { checkPasses, type DatedRide } from "@/lib/engine/passes";
import { RAIL_PASSES } from "../passes";
import { allPlaces } from "@/lib/places/seed";
import { closedYearlyOn } from "@/lib/engine/closures";
import { WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
const before = networks.filter((n) => n.file !== "kakunodate.ts");
const old = buildGraph(before.flatMap((n) => n.stations), before.flatMap((n) => n.edges));
const KOMACHI = "Akita Shinkansen · Komachi";
const KOMACHI_SENDAI = "Akita Shinkansen · Komachi (Sendai–Kakunodate)";
const edge = (a: string, b: string, line: string) => edges.find((e) => e.from === a && e.to === b && e.line === line);

describe("kakunodate.ts", () => {
  it("is registered, shares no station id, and Kakunodate is the city's hub", () => {
    expect(networks.map((n) => n.file)).toContain("kakunodate.ts");
    const others = new Set(before.flatMap((n) => n.stations.map((s) => s.id)));
    expect(kakunodate.stations.filter((s) => others.has(s.id))).toEqual([]);
    expect(hubFor("kakunodate", g)).toBe("kakunodate");
  });

  it("Tokyo ↔ Kakunodate: the Komachi, ¥17,460 reserved, 187 minutes, 6 stops, 594.1 km", () => {
    for (const [a, b] of [["tokyo", "kakunodate"], ["kakunodate", "tokyo"]]) {
      const r = route(g, a, b)!;
      expect([r.fareJpy, r.minutes, r.legs.map((l) => l.line), r.legs[0].stops, edge(a, b, KOMACHI)!.km], `${a} → ${b}`).toEqual([17460, 187, [KOMACHI], 6, 594.1]);
    }
  });

  it("Sendai ↔ Kakunodate: its own Komachi line, ¥9,130 reserved, 94 minutes, 3 stops, 242.3 km", () => {
    for (const [a, b] of [["sendai", "kakunodate"], ["kakunodate", "sendai"]]) {
      const r = route(g, a, b)!;
      expect([r.fareJpy, r.minutes, r.legs.map((l) => l.line), r.legs[0].stops, edge(a, b, KOMACHI_SENDAI)!.km], `${a} → ${b}`).toEqual([9130, 94, [KOMACHI_SENDAI], 3, 242.3]);
    }
  });

  it("Tokyo → Kakunodate takes the one through train, not a change at Sendai", () => {
    for (const [a, b] of [["tokyo-city", "kakunodate"], ["kakunodate", "tokyo-city"]]) {
      const lines = routeBetweenCities(a, b, g)!.legs.map((l) => l.line);
      expect(lines, `${a} → ${b}`).toContain(KOMACHI);
      expect(lines, `${a} → ${b}`).not.toContain(KOMACHI_SENDAI);
    }
  });

  it("the Japan Rail Pass covers the Komachi", () => {
    const trip = ["2027-03-01"];
    const rides: DatedRide[] = ridesOf(route(g, "tokyo", "kakunodate")!).map((x) => ({ ...x, date: trip[0], journey: 0 }));
    const wanted = RAIL_PASSES.filter((p) => p.id === "jr-pass-7");
    const covered = Object.fromEntries(checkPasses(rides, trip, "2026-12-14", wanted).map((r) => [r.pass.id, r.coveredJpy]));
    expect(covered).toEqual({ "jr-pass-7": 17460 });
  });

  it("changes no journey between two other cities", () => {
    const cities = Object.keys(CITY_HUBS).filter((id) => id !== "kakunodate");
    for (const a of cities) for (const b of cities) {
      if (a === b) continue;
      const now = fastestBetweenCities(a, b, g);
      const then = fastestBetweenCities(a, b, old);
      expect([now?.minutes, now?.fareJpy, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([then?.minutes, then?.fareJpy, then?.legs.map((l) => l.line)]);
    }
  }, WHOLE_NETWORK_MS);
});

describe("Kakunodate's places", () => {
  const p = (id: string) => allPlaces.find((x) => x.id === id)!;
  const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));

  it("has at least 8, each at a seeded station", () => {
    const mine = allPlaces.filter((x) => x.city === "kakunodate");
    expect(mine.length).toBeGreaterThanOrEqual(8);
    const ids = new Set(stations.map((s) => s.id));
    for (const x of mine) expect(ids.has(x.station!), x.id).toBe(true);
  });

  it("keeps the facts read from the city's and the tourism association's pages", () => {
    expect([p("kak-kawarada").cost, p("kak-aoyagi").cost, p("kak-kabazaiku").cost]).toEqual([500, 500, 500]);
    expect([p("kak-kawarada").closes, p("kak-aoyagi").closes, p("kak-kabazaiku").closes]).toEqual(["16:30", "16:30", "16:30"]);
    expect([p("kak-kawarada").closedYearly, p("kak-kabazaiku").closedYearly]).toEqual([["12-28..01-04"], ["12-28..01-04"]]);
    for (const id of ["kak-iwahashi", "kak-odano"]) {
      expect([p(id).cost, p(id).opens, p(id).closes, p(id).closedYearly], id).toEqual([0, "09:00", "16:30", ["12-01..04-02"]]);
      expect(closedYearlyOn(p(id), "2027-01-15"), id).not.toBeNull();
      expect(closedYearlyOn(p(id), "2027-04-03"), id).toBeNull();
    }
    expect([p("kak-ando-jozo").opens, p("kak-ando-jozo").closes, p("kak-ando-jozo").hoursVary]).toEqual(["10:00", "15:00", true]);
  });

  it("leaves out the Ishiguro house, closed to visitors since 30 November 2026", () => {
    expect(allPlaces.some((x) => x.id === "kak-ishiguro")).toBe(false);
    expect(allPlaces.filter((x) => x.city === "kakunodate").flatMap((x) => x.pairs ?? [])).not.toContain("kak-ishiguro");
  });

  it("no shortest visit can start after the last entry, 30 minutes before closing", () => {
    for (const id of ["kak-kabazaiku", "kak-kawarada"]) {
      const k = p(id);
      expect(minutes(k.closes!) - k.taste, id).toBeLessThanOrEqual(minutes(k.closes!) - 30);
    }
  });
});
