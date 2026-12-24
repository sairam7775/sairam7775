import { describe, expect, it } from "vitest";
import { buildGraph, ridesOf, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as hikone from "../seed/hikone";
import { CITY_HUBS, fastestBetweenCities, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { checkPasses, type DatedRide } from "@/lib/engine/passes";
import { RAIL_PASSES } from "../passes";
import { allPlaces } from "@/lib/places/seed";
import { owner } from "@/lib/engine/__fixtures__/kyoto";
import { hardFilter } from "@/lib/engine/filter";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
const before = networks.filter((n) => n.file !== "hikone.ts");
const old = buildGraph(before.flatMap((n) => n.stations), before.flatMap((n) => n.edges));
const BIWAKO = "JR Biwako Line · Special Rapid";
const HIKARI = "Tokaido Shinkansen · Hikari (Nagoya–Maibara)";
const edge = (a: string, b: string, line: string) => edges.find((e) => e.from === a && e.to === b && e.line === line);

describe("hikone.ts", () => {
  it("is registered, shares no station id, and Hikone is the city's hub", () => {
    expect(networks.map((n) => n.file)).toContain("hikone.ts");
    const others = new Set(before.flatMap((n) => n.stations.map((s) => s.id)));
    expect(hikone.stations.filter((s) => others.has(s.id))).toEqual([]);
    expect(hubFor("hikone", g)).toBe("hikone");
    expect(stations.find((s) => s.id === "kyoto")!.lines).toContain(BIWAKO);
    expect(stations.find((s) => s.id === "nagoya")!.lines).toContain(HIKARI);
    expect(stations.find((s) => s.id === "maibara")!.cityId).toBeNull();
  });

  it("Kyoto ↔ Hikone: the Special Rapid, ¥1,170, 48 minutes, 10 stops, 61.7 km", () => {
    for (const [a, b] of [["kyoto", "hikone"], ["hikone", "kyoto"]]) {
      const r = route(g, a, b)!;
      expect([r.fareJpy, r.minutes, r.legs.map((l) => l.line), r.legs[0].stops, edge(a, b, BIWAKO)!.km], `${a} → ${b}`).toEqual([1170, 48, [BIWAKO], 10, 61.7]);
    }
  });

  it("Nagoya ↔ Maibara: the Hikari, ¥3,100 unreserved, 27 minutes down and 28 up, 2 stops, 79.9 km", () => {
    expect([edge("nagoya", "maibara", HIKARI)!.minutes, edge("maibara", "nagoya", HIKARI)!.minutes]).toEqual([27, 28]);
    for (const [a, b] of [["nagoya", "maibara"], ["maibara", "nagoya"]]) {
      const e = edge(a, b, HIKARI)!;
      expect([e.fareJpy, e.stops, e.km, e.operator], `${a} → ${b}`).toEqual([3100, 2, 79.9, "jr-central"]);
    }
  });

  it("Maibara ↔ Hikone: ¥190, 5 minutes, one stop, 6.0 km", () => {
    for (const [a, b] of [["maibara", "hikone"], ["hikone", "maibara"]]) {
      const r = route(g, a, b)!;
      expect([r.fareJpy, r.minutes, r.legs[0].stops, edge(a, b, BIWAKO)!.km], `${a} → ${b}`).toEqual([190, 5, 1, 6.0]);
    }
  });

  it("Nagoya goes by the Hikari to Maibara; Kyoto by the Special Rapid; Tokyo by Nagoya and Maibara", () => {
    for (const [a, b] of [["nagoya", "hikone"], ["hikone", "nagoya"]]) {
      expect(route(g, a, b)!.legs.map((l) => l.line), `${a} → ${b}`).toEqual(a === "nagoya" ? [HIKARI, BIWAKO] : [BIWAKO, HIKARI]);
    }
    for (const [a, b] of [["kyoto-city", "hikone"], ["hikone", "kyoto-city"]]) {
      expect(routeBetweenCities(a, b, g)!.legs.map((l) => l.line), `${a} → ${b}`).toContain(BIWAKO);
    }
    for (const [a, b] of [["tokyo-city", "hikone"], ["hikone", "tokyo-city"]]) {
      expect(routeBetweenCities(a, b, g)!.legs.map((l) => l.line), `${a} → ${b}`).toContain(HIKARI);
    }
  });

  it("the Japan Rail Pass covers all three trains", () => {
    const trip = ["2027-03-01"];
    const rides: DatedRide[] = ridesOf(route(g, "nagoya", "hikone")!).concat(ridesOf(route(g, "hikone", "kyoto")!)).map((x) => ({ ...x, date: trip[0], journey: 0 }));
    const wanted = RAIL_PASSES.filter((p) => p.id === "jr-pass-7");
    const covered = Object.fromEntries(checkPasses(rides, trip, "2026-12-15", wanted).map((r) => [r.pass.id, r.coveredJpy]));
    expect(covered).toEqual({ "jr-pass-7": 3100 + 190 + 1170 });
  });

  it("the Kansai-Hiroshima Area Pass counts the Biwako Line to Hikone and Maibara, never the Hikari", () => {
    const trip = ["2027-03-01"];
    const pass = RAIL_PASSES.filter((x) => x.id === "kansai-hiroshima-5");
    const covered = (a: string, b: string) => checkPasses(ridesOf(route(g, a, b)!).map((x) => ({ ...x, date: trip[0], journey: 0 })), trip, "2026-12-17", pass).map((r) => r.coveredJpy);
    expect(covered("kyoto", "hikone")).toEqual([1170]);
    expect(covered("nagoya", "hikone")).toEqual([190]);
  });

  it("changes no journey between two other cities", () => {
    const cities = Object.keys(CITY_HUBS).filter((id) => id !== "hikone");
    for (const a of cities) for (const b of cities) {
      if (a === b) continue;
      const now = fastestBetweenCities(a, b, g);
      const then = fastestBetweenCities(a, b, old);
      expect([now?.minutes, now?.fareJpy, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([then?.minutes, then?.fareJpy, then?.legs.map((l) => l.line)]);
    }
  }, WHOLE_NETWORK_MS);
});

describe("Hikone's places", () => {
  const p = (id: string) => allPlaces.find((x) => x.id === id)!;
  const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));

  it("has at least 8, each at a seeded station", () => {
    const mine = allPlaces.filter((x) => x.city === "hikone");
    expect(mine.length).toBeGreaterThanOrEqual(8);
    const ids = new Set(stations.map((s) => s.id));
    for (const x of mine) expect(ids.has(x.station!), x.id).toBe(true);
  });

  it("keeps the facts read from the places' own pages", () => {
    expect([p("hik-castle").cost, p("hik-castle").opens, p("hik-castle").closes, p("hik-castle").closedYearly]).toEqual([1000, "08:30", "17:00", undefined]);
    expect([p("hik-genkyuen").cost, p("hik-genkyuen").closes]).toEqual([400, "17:00"]);
    expect([p("hik-museum").cost, p("hik-museum").opens, p("hik-museum").closes, p("hik-museum").hoursVary, p("hik-museum").closedYearly]).toEqual([700, "09:00", "16:30", true, ["12-25..12-31"]]);
    expect([p("hik-umoregi").cost, p("hik-umoregi").closedWeekdays, p("hik-umoregi").closedYearly]).toEqual([500, [1], ["12-20..02-29"]]);
    expect([p("hik-kaikoku").cost, p("hik-kaikoku").closedYearly]).toEqual([0, ["12-25..12-31"]]);
    // The stable itself shuts at 16:45, before the grounds.
    expect([p("hik-umaya").cost, p("hik-umaya").closes]).toEqual([0, "16:45"]);
  });

  it("no shortest visit can start after the last entry", () => {
    const lastEntryBefore: Record<string, number> = { "hik-castle": 30, "hik-genkyuen": 30, "hik-museum": 30, "hik-umoregi": 30, "hik-kaikoku": 15 };
    for (const [id, gap] of Object.entries(lastEntryBefore)) {
      expect(minutes(p(id).closes!) - p(id).taste, id).toBeLessThanOrEqual(minutes(p(id).closes!) - gap);
    }
  });

  it("the castle's slopes and stone steps keep it from travellers who can't manage steps", () => {
    const ctx = { date: "2027-05-12", weekday: 3, bookedPlaceIds: new Set<string>(), usedPlaceIds: new Set<string>() };
    const anyone = { ...owner, excludes: [], mobility: [] };
    const place = seedToPlaceInput(p("hik-castle"), { tier: "outline", status: "verified" });
    expect(hardFilter(place, anyone, ctx)).toBeNull();
    for (const need of ["limited_mobility", "wheelchair", "step_free"]) {
      expect(hardFilter(place, { ...anyone, mobility: [need] }, ctx), need).toMatchObject({ term: "not_suitable" });
    }
  });
});
