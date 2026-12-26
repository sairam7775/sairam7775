import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as okayama from "../seed/okayama";
import { CITY_HUBS, fastestBetweenCities, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { allPlaces } from "@/lib/places/seed";
import { checkPasses, type DatedRide } from "@/lib/engine/passes";
import { RAIL_PASSES } from "../passes";
import { ridesOf } from "../graph";
import { WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
// Kurashiki, Naoshima, Takamatsu, Matsuyama and Onomichi join at Okayama, so they go too.
const before = networks.filter((n) => !["okayama.ts", "kurashiki.ts", "naoshima.ts", "takamatsu.ts", "matsuyama.ts", "onomichi.ts"].includes(n.file));
// nagoya.ts stays, without its train to Okayama.
const old = buildGraph(before.flatMap((n) => n.stations), before.flatMap((n) => n.edges).filter((e) => e.from !== "okayama" && e.to !== "okayama"));

describe("okayama.ts", () => {
  it("is registered, shares no station id, and is all in Okayama", () => {
    expect(networks.map((n) => n.file)).toContain("okayama.ts");
    const others = new Set(before.flatMap((n) => n.stations.map((s) => s.id)));
    expect(okayama.stations.filter((s) => others.has(s.id))).toEqual([]);
    expect(okayama.stations.every((s) => s.cityId === "okayama-city")).toBe(true);
    expect(hubFor("okayama-city", g)).toBe("okayama");
  });

  it.each([
    // [from city, fare, minutes, line]: one ticket each, both ways.
    // From Umeda, the JR ride to Shin-Osaka (¥190) and its slow change.
    ["osaka-city", 5610 + 190, 59, ["JR Kyoto Line", "Sanyo Shinkansen · Nozomi"]],
    ["kyoto-city", 7140, 60, ["Tokaido–Sanyo Shinkansen · Nozomi"]],
    ["tokyo-city", 16600, 197, ["Tokaido–Sanyo Shinkansen · Nozomi"]],
    ["himeji", 3280, 19, ["Sanyo Shinkansen · Nozomi"]],
    ["hiroshima-city", 5610, 40, ["Sanyo Shinkansen · Sakura"]],
    ["fukuoka-city", 12100, 108, ["Sanyo Shinkansen · Sakura"]],
  ] as const)("%s ↔ Okayama: ¥%i", (city, yen, minutes, lines) => {
    for (const [a, b] of [[city, "okayama-city"], ["okayama-city", city]]) {
      const r = routeBetweenCities(a, b, g)!;
      const want = a === city ? [...lines] : [...lines].reverse();
      expect([r.fareJpy, r.minutes, r.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([yen, minutes, want]);
    }
  });

  it("the tram: ¥160 to Shiroshita or Kenchodori", () => {
    expect([route(g, "okayama", "shiroshita")!.fareJpy, route(g, "okayama", "kenchodori")!.fareJpy]).toEqual([160, 160]);
  });

  it("Kibitsu: the Kibi Line, ¥210, 15 minutes", () => {
    const r = route(g, "okayama", "kibitsu")!;
    expect([r.fareJpy, r.fareKind, r.minutes]).toEqual([210, "exact", 15]);
  });

  it("counts Okayama's rides toward the passes that cover them", () => {
    const trip = ["2027-03-01", "2027-03-02", "2027-03-03"];
    const legs: [string, string, string][] = [["shin-osaka", "okayama", trip[0]], ["okayama", "hiroshima", trip[1]], ["hiroshima", "okayama", trip[2]]];
    const rides: DatedRide[] = legs.flatMap(([a, b, date], journey) => ridesOf(route(g, a, b)!).map((x) => ({ ...x, date, journey })));
    const wanted = RAIL_PASSES.filter((p) => p.id === "kansai-hiroshima-5" || p.id === "jr-pass-7");
    const covered = Object.fromEntries(checkPasses(rides, trip, "2026-12-13", wanted).map((r) => [r.pass.id, r.coveredJpy]));
    // The area pass covers every Sanyo Shinkansen train from Shin-Osaka to
    // Hiroshima; the Japan Rail Pass the Sakura, not the Nozomi.
    expect(covered).toEqual({ "kansai-hiroshima-5": 5610 * 3, "jr-pass-7": 5610 * 2 });
  });

  it("reaches every station from Okayama and back", () => {
    for (const s of okayama.stations) {
      expect(route(g, "okayama", s.id), s.id).not.toBeNull();
      expect(route(g, s.id, "okayama"), s.id).not.toBeNull();
    }
  });

  it("changes no journey between two other cities", () => {
    const cities = Object.keys(CITY_HUBS).filter((id) => !["okayama-city", "kurashiki", "naoshima", "takamatsu", "matsuyama", "onomichi"].includes(id));
    for (const a of cities) for (const b of cities) {
      if (a === b) continue;
      const now = fastestBetweenCities(a, b, g);
      const then = fastestBetweenCities(a, b, old);
      expect([now?.minutes, now?.fareJpy, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([then?.minutes, then?.fareJpy, then?.legs.map((l) => l.line)]);
    }
  }, WHOLE_NETWORK_MS);
});

describe("Okayama's places", () => {
  const p = (id: string) => allPlaces.find((x) => x.id === id)!;

  it("has at least 8, each at a seeded station", () => {
    const mine = allPlaces.filter((x) => x.city === "okayama-city");
    expect(mine.length).toBeGreaterThanOrEqual(8);
    const ids = new Set(stations.map((s) => s.id));
    for (const x of mine) expect(x.station === null || ids.has(x.station), x.id).toBe(true);
  });

  it("keeps the facts read from the venues' own pages", () => {
    expect([p("oky-korakuen").cost, p("oky-korakuen").opens, p("oky-korakuen").closes, p("oky-korakuen").hoursVary]).toEqual([500, "08:00", "17:00", true]);
    expect([p("oky-castle").cost, p("oky-castle").closedYearly]).toEqual([500, ["12-29..12-31"]]);
    expect([p("oky-hayashibara").cost, p("oky-hayashibara").station, p("oky-hayashibara").closedYearly]).toEqual([600, "kenchodori", ["12-28..01-04"]]);
    expect(p("oky-orient").closedYearly).toEqual(["12-28..01-04"]);
    expect(p("oky-kibitsu").station).toBe("kibitsu");
  });
});
