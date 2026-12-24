import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as naoshima from "../seed/naoshima";
import { CITY_HUBS, fastestBetweenCities, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { allPlaces } from "@/lib/places/seed";
import { WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
// Takamatsu joins at Miyanoura, and Matsuyama at Takamatsu, so they go too.
const before = networks.filter((n) => !["naoshima.ts", "takamatsu.ts", "matsuyama.ts"].includes(n.file));
const old = buildGraph(before.flatMap((n) => n.stations), before.flatMap((n) => n.edges));

describe("naoshima.ts", () => {
  it("is registered, shares no station id, and is Naoshima or the way there", () => {
    expect(networks.map((n) => n.file)).toContain("naoshima.ts");
    const others = new Set(before.flatMap((n) => n.stations.map((s) => s.id)));
    expect(naoshima.stations.filter((s) => others.has(s.id))).toEqual([]);
    expect(naoshima.stations.every((s) => s.cityId === "naoshima" || s.cityId === null)).toBe(true);
    expect(hubFor("naoshima", g)).toBe("miyanoura");
  });

  it("Okayama ↔ Naoshima: JR to Uno, a walk and the ferry, ¥590 + ¥370", () => {
    for (const [a, b] of [["okayama-city", "naoshima"], ["naoshima", "okayama-city"]]) {
      const r = routeBetweenCities(a, b, g)!;
      const lines = ["JR Uno Line", "walk", "Shikoku Kisen ferry"];
      expect([r.fareJpy, r.fareKind, r.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([960, "exact", a === "naoshima" ? [...lines].reverse() : lines]);
    }
  });

  it("the island bus: ¥100 a ride, to Honmura or Tsutsuji-so", () => {
    expect([route(g, "miyanoura", "nokyo-mae")!.fareJpy, route(g, "miyanoura", "tsutsuji-so")!.fareJpy]).toEqual([100, 100]);
  });

  it("the Benesse shuttle to Chichu is free", () => {
    const r = route(g, "tsutsuji-so", "chichu")!;
    expect([r.fareJpy, r.fareKind]).toEqual([0, "exact"]);
    expect(route(g, "miyanoura", "chichu")!.fareJpy).toBe(100);
  });

  it("reaches every station from Miyanoura and back", () => {
    for (const s of naoshima.stations) {
      expect(route(g, "miyanoura", s.id), s.id).not.toBeNull();
      expect(route(g, s.id, "miyanoura"), s.id).not.toBeNull();
    }
  });

  it("changes no journey between two other cities", () => {
    const cities = Object.keys(CITY_HUBS).filter((id) => !["naoshima", "takamatsu", "matsuyama"].includes(id));
    for (const a of cities) for (const b of cities) {
      if (a === b) continue;
      const now = fastestBetweenCities(a, b, g);
      const then = fastestBetweenCities(a, b, old);
      expect([now?.minutes, now?.fareJpy, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([then?.minutes, then?.fareJpy, then?.legs.map((l) => l.line)]);
    }
  }, WHOLE_NETWORK_MS);
});

describe("Naoshima's places", () => {
  const p = (id: string) => allPlaces.find((x) => x.id === id)!;

  it("has at least 8, each at a seeded station", () => {
    const mine = allPlaces.filter((x) => x.city === "naoshima");
    expect(mine.length).toBeGreaterThanOrEqual(8);
    const ids = new Set(stations.map((s) => s.id));
    for (const x of mine) expect(ids.has(x.station!), x.id).toBe(true);
  });

  it("keeps the facts read from Benesse Art Site's pages", () => {
    expect([p("nao-chichu").booking, p("nao-chichu").closedWeekdays, p("nao-chichu").opens, p("nao-chichu").closes]).toEqual(["required", [1], "10:00", "17:00"]);
    expect([p("nao-benesse-house").closedWeekdays, p("nao-benesse-house").closes]).toEqual([[], "21:00"]);
    for (const id of ["nao-lee-ufan", "nao-art-house", "nao-ando", "nao-new-museum", "nao-bath"]) expect(p(id).closedWeekdays, id).toEqual([1]);
  });

  // Benesse Art Site's yearly maintenance closure (news of 30 June 2026,
  // the dates for January to March 2027).
  it("closes for the yearly maintenance in January", () => {
    for (const id of ["nao-benesse-house", "nao-lee-ufan", "nao-art-house", "nao-ando", "nao-new-museum"]) expect(p(id).closedYearly, id).toEqual(["01-12..01-18"]);
    expect(p("nao-bath").closedYearly).toEqual(["01-12..01-25"]);
    expect(p("nao-chichu").closedYearly).toEqual(["01-12..03-19"]);
  });

  // ANDO shuts from 13:00 to 14:00; Bento has no midday break, so it keeps
  // the morning session alone and never plans a visit into the break.
  it("never plans ANDO into its lunch break", () => {
    expect([p("nao-ando").opens, p("nao-ando").closes]).toEqual(["10:00", "13:00"]);
  });
});

describe("the Benesse shuttle", () => {
  it("says it doesn't run on Mondays", () => {
    const shuttle = naoshima.edges.filter((e) => e.operator === "benesse-shuttle");
    expect(shuttle.length).toBeGreaterThan(0);
    for (const e of shuttle) expect(e.note, `${e.from} → ${e.to}`).toMatch(/Mondays/);
  });
});
