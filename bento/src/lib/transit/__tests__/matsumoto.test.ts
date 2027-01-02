import { describe, expect, it } from "vitest";
import { buildGraph, ridesOf, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as matsumoto from "../seed/matsumoto";
import { CITY_HUBS, fastestBetweenCities, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { checkPasses, type DatedRide } from "@/lib/engine/passes";
import { RAIL_PASSES } from "../passes";
import { allPlaces } from "@/lib/places/seed";
import { owner } from "@/lib/engine/__fixtures__/kyoto";
import { hardFilter } from "@/lib/engine/filter";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
// nagano.ts joins at Matsumoto, so it goes too.
const before = networks.filter((n) => !["matsumoto.ts", "nagano.ts", "yudanaka.ts", "toyama.ts", "tateyama.ts", "kamikochi.ts", "kiso-valley.ts", "narai.ts", "kusatsu.ts"].includes(n.file));
// Without Nagano: since nagano.ts, journeys from the Tokyo side go by the
// Kagayaki and the Shinano via Nagano instead (nagano.test.ts).
const noNagano = networks.filter((n) => !["nagano.ts", "yudanaka.ts", "toyama.ts", "tateyama.ts", "kamikochi.ts", "kiso-valley.ts", "narai.ts", "kusatsu.ts"].includes(n.file));
const gNoNagano = buildGraph(noNagano.flatMap((n) => n.stations), noNagano.flatMap((n) => n.edges));
const old = buildGraph(before.flatMap((n) => n.stations), before.flatMap((n) => n.edges));
const AZUSA = "JR Chuo Line · Azusa";
const SHINANO = "JR Chuo Line · Shinano";
const edge = (a: string, b: string, line: string) => edges.find((e) => e.from === a && e.to === b && e.line === line);

describe("matsumoto.ts", () => {
  it("is registered, shares no station id, and Matsumoto is the city's hub", () => {
    expect(networks.map((n) => n.file)).toContain("matsumoto.ts");
    const others = new Set(before.flatMap((n) => n.stations.map((s) => s.id)));
    expect(matsumoto.stations.filter((s) => others.has(s.id))).toEqual([]);
    expect(hubFor("matsumoto", g)).toBe("matsumoto");
    expect(stations.find((s) => s.id === "nagoya")!.lines).toContain(SHINANO);
    expect(stations.find((s) => s.id === "shinjuku")!.lines).toContain(AZUSA);
  });

  it("Shinjuku ↔ Matsumoto: the Azusa, ¥6,730, 158 minutes, 11 stops, 225.1 km", () => {
    for (const [a, b] of [["shinjuku", "matsumoto"], ["matsumoto", "shinjuku"]]) {
      const r = route(g, a, b)!;
      expect([r.fareJpy, r.minutes, r.legs.map((l) => l.line), r.legs[0].stops, edge(a, b, AZUSA)!.km], `${a} → ${b}`).toEqual([6730, 158, [AZUSA], 11, 225.1]);
    }
  });

  it("Nagoya ↔ Matsumoto: the Shinano, ¥5,630 unreserved, 125 minutes, 6 stops, 188.1 km", () => {
    for (const [a, b] of [["nagoya", "matsumoto"], ["matsumoto", "nagoya"]]) {
      const r = route(g, a, b)!;
      expect([r.fareJpy, r.minutes, r.legs.map((l) => l.line), r.legs[0].stops, edge(a, b, SHINANO)!.km], `${a} → ${b}`).toEqual([5630, 125, [SHINANO], 6, 188.1]);
    }
  });

  it("Tokyo goes by Shinjuku and the Azusa; Kyoto by Nagoya and the Shinano", () => {
    for (const [a, b] of [["tokyo-city", "matsumoto"], ["matsumoto", "tokyo-city"]]) {
      expect(routeBetweenCities(a, b, gNoNagano)!.legs.map((l) => l.line), `${a} → ${b}`).toContain(AZUSA);
    }
    for (const [a, b] of [["kyoto-city", "matsumoto"], ["matsumoto", "kyoto-city"]]) {
      expect(routeBetweenCities(a, b, g)!.legs.map((l) => l.line), `${a} → ${b}`).toContain(SHINANO);
    }
  });

  it("the Japan Rail Pass covers both trains", () => {
    const trip = ["2027-03-01"];
    const rides: DatedRide[] = ridesOf(route(g, "nagoya", "matsumoto")!).concat(ridesOf(route(g, "matsumoto", "shinjuku")!)).map((x) => ({ ...x, date: trip[0], journey: 0 }));
    const wanted = RAIL_PASSES.filter((p) => p.id === "jr-pass-7");
    const covered = Object.fromEntries(checkPasses(rides, trip, "2026-12-14", wanted).map((r) => [r.pass.id, r.coveredJpy]));
    expect(covered).toEqual({ "jr-pass-7": 5630 + 6730 });
  });

  it("changes no journey between two other cities", () => {
    const cities = Object.keys(CITY_HUBS).filter((id) => !["matsumoto", "nagano-city", "yudanaka", "toyama-city", "tateyama", "kamikochi", "kiso-valley", "narai", "kusatsu-onsen"].includes(id));
    for (const a of cities) for (const b of cities) {
      if (a === b) continue;
      const now = fastestBetweenCities(a, b, g);
      const then = fastestBetweenCities(a, b, old);
      expect([now?.minutes, now?.fareJpy, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([then?.minutes, then?.fareJpy, then?.legs.map((l) => l.line)]);
    }
  }, WHOLE_NETWORK_MS);
});

describe("Matsumoto's places", () => {
  const p = (id: string) => allPlaces.find((x) => x.id === id)!;
  const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));

  it("has at least 8, each at a seeded station", () => {
    const mine = allPlaces.filter((x) => x.city === "matsumoto");
    expect(mine.length).toBeGreaterThanOrEqual(8);
    const ids = new Set(stations.map((s) => s.id));
    for (const x of mine) expect(ids.has(x.station!), x.id).toBe(true);
  });

  it("keeps the facts read from the places' own pages", () => {
    expect([p("mtm-castle").cost, p("mtm-castle").opens, p("mtm-castle").closes, p("mtm-castle").closedYearly]).toEqual([1300, "10:00", "15:30", ["12-29..12-31"]]);
    expect([p("mtm-kaichi").cost, p("mtm-kaichi").closedWeekdays, p("mtm-kaichi").closedYearly]).toEqual([700, [2], ["12-29..01-03"]]);
    expect([p("mtm-art-museum").cost, p("mtm-art-museum").closedWeekdays, p("mtm-art-museum").closedYearly]).toEqual([800, [1], ["12-28..01-04"]]);
    expect([p("mtm-timepiece").cost, p("mtm-timepiece").closedWeekdays, p("mtm-timepiece").closedYearly]).toEqual([500, [2], ["12-29..01-03"]]);
    expect([p("mtm-city-museum").cost, p("mtm-city-museum").closedWeekdays, p("mtm-city-museum").closedYearly]).toEqual([500, [2], ["12-29..01-03"]]);
  });

  it("no shortest visit can start after the last entry, 30 minutes before closing", () => {
    for (const id of ["mtm-castle", "mtm-kaichi", "mtm-art-museum", "mtm-timepiece"]) {
      expect(minutes(p(id).closes!) - p(id).taste, id).toBeLessThanOrEqual(minutes(p(id).closes!) - 30);
    }
  });

  it("the Kaichi School: 25 minutes' walk, the first modern school building made a National Treasure", () => {
    expect(p("mtm-kaichi").walk).toBe(25);
    expect(p("mtm-kaichi").tip).toContain("first modern school building");
  });

  it("the Shinano's note says it is all reserved over the New Year", () => {
    const e = edges.find((x) => x.from === "nagoya" && x.to === "matsumoto" && x.line === SHINANO)!;
    expect(e.note).toContain("25 December to 5 January");
  });

  it("the castle keep's and the Kaichi School's stairs keep them from travellers who can't manage steps", () => {
    const ctx = { date: "2027-05-12", weekday: 3, bookedPlaceIds: new Set<string>(), usedPlaceIds: new Set<string>() };
    const anyone = { ...owner, excludes: [], mobility: [] };
    for (const id of ["mtm-castle", "mtm-kaichi"]) {
      const place = seedToPlaceInput(p(id), { tier: "outline", status: "verified" });
      expect(hardFilter(place, anyone, ctx), id).toBeNull();
      for (const need of ["limited_mobility", "wheelchair", "step_free"]) {
        expect(hardFilter(place, { ...anyone, mobility: [need] }, ctx), `${id}, ${need}`).toMatchObject({ term: "not_suitable" });
      }
    }
  });
});
