import { describe, expect, it } from "vitest";
import { buildGraph, ridesOf, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as matsushima from "../seed/matsushima";
import { CITY_HUBS, fastestBetweenCities, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { checkPasses, type DatedRide } from "@/lib/engine/passes";
import { RAIL_PASSES } from "../passes";
import { allPlaces } from "@/lib/places/seed";
import { owner } from "@/lib/engine/__fixtures__/kyoto";
import { hardFilter } from "@/lib/engine/filter";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
const before = networks.filter((n) => n.file !== "matsushima.ts");
const old = buildGraph(before.flatMap((n) => n.stations), before.flatMap((n) => n.edges));

describe("matsushima.ts", () => {
  it("is registered, shares no station id, and is all in Matsushima", () => {
    expect(networks.map((n) => n.file)).toContain("matsushima.ts");
    const others = new Set(before.flatMap((n) => n.stations.map((s) => s.id)));
    expect(matsushima.stations.filter((s) => others.has(s.id))).toEqual([]);
    expect(matsushima.stations.every((s) => s.cityId === "matsushima")).toBe(true);
    expect(hubFor("matsushima", g)).toBe("matsushima-kaigan");
  });

  it("Sendai ↔ Matsushima-Kaigan: the Senseki Line, ¥440 by JR East's distance band, 39 minutes, 15 stops", () => {
    for (const [a, b] of [["sendai", "matsushima-kaigan"], ["matsushima-kaigan", "sendai"]]) {
      const r = route(g, a, b)!;
      expect([r.fareJpy, r.minutes, r.legs.map((l) => l.line), r.legs[0].stops], `${a} → ${b}`).toEqual([440, 39, ["JR Senseki Line"], 15]);
    }
    expect(stations.find((s) => s.id === "sendai")!.lines).toContain("JR Senseki Line");
  });

  it("Tokyo → Matsushima: the Hayabusa to Sendai, then the Senseki Line", () => {
    for (const [a, b] of [["tokyo-city", "matsushima"], ["matsushima", "tokyo-city"]]) {
      const lines = routeBetweenCities(a, b, g)!.legs.map((l) => l.line);
      expect(lines, `${a} → ${b}`).toContain("Tohoku Shinkansen · Hayabusa");
      expect(lines, `${a} → ${b}`).toContain("JR Senseki Line");
    }
    const r = route(g, "tokyo", "matsushima-kaigan")!;
    // Priced as two tickets (the Hayabusa's exact fare, then the band): JR's
    // one through ticket would differ a little.
    expect([r.fareJpy, r.minutes]).toEqual([11630 + 440, 92 + 39 + 5]);
  });

  it("the Japan Rail Pass covers the Senseki Line; the JR Tokyo Wide Pass doesn't reach it", () => {
    const trip = ["2027-03-01"];
    const rides: DatedRide[] = ridesOf(route(g, "sendai", "matsushima-kaigan")!).map((x) => ({ ...x, date: trip[0], journey: 0 }));
    const wanted = RAIL_PASSES.filter((p) => p.id === "tokyo-wide-3" || p.id === "jr-pass-7");
    const covered = Object.fromEntries(checkPasses(rides, trip, "2026-12-14", wanted).map((r) => [r.pass.id, r.coveredJpy]));
    expect(covered).toEqual({ "jr-pass-7": 440 });
  });

  it("changes no journey between two other cities", () => {
    const cities = Object.keys(CITY_HUBS).filter((id) => id !== "matsushima");
    for (const a of cities) for (const b of cities) {
      if (a === b) continue;
      const now = fastestBetweenCities(a, b, g);
      const then = fastestBetweenCities(a, b, old);
      expect([now?.minutes, now?.fareJpy, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([then?.minutes, then?.fareJpy, then?.legs.map((l) => l.line)]);
    }
  }, WHOLE_NETWORK_MS);
});

describe("Matsushima's places", () => {
  const p = (id: string) => allPlaces.find((x) => x.id === id)!;

  it("has at least 8, each at a seeded station", () => {
    const mine = allPlaces.filter((x) => x.city === "matsushima");
    expect(mine.length).toBeGreaterThanOrEqual(8);
    const ids = new Set(stations.map((s) => s.id));
    for (const x of mine) expect(ids.has(x.station!), x.id).toBe(true);
  });

  it("keeps the facts read from the places' own pages", () => {
    expect([p("mts-zuiganji").cost, p("mts-zuiganji").opens, p("mts-zuiganji").closes, p("mts-zuiganji").hoursVary]).toEqual([1000, "08:30", "15:30", true]);
    expect([p("mts-entsuin").cost, p("mts-entsuin").closes]).toEqual([500, "15:30"]);
    expect([p("mts-kanrantei").cost, p("mts-fukuurajima").cost, p("mts-fukuurajima").closes]).toEqual([300, 300, "16:30"]);
    expect([p("mts-bay-cruise").cost, p("mts-bay-cruise").opens, p("mts-bay-cruise").closes]).toEqual([1500, "09:00", "15:50"]);
    expect(p("mts-godaido").tip).toContain("next in 2039");
  });

  it("never lets even the shortest Zuiganji visit start after its last entry, 30 minutes before closing", () => {
    const z = p("mts-zuiganji");
    const [h, m] = z.closes!.split(":").map(Number);
    const latestStart = h * 60 + m - z.taste;
    expect(latestStart).toBeLessThanOrEqual(15 * 60);
  });

  it("keeps Zuiganji's main hall and Godaido's open-slatted bridges from wheelchair users", () => {
    expect(p("mts-zuiganji").skipIf).toEqual(["wheelchair", "step_free"]);
    expect(p("mts-godaido").skipIf).toEqual(["wheelchair"]);
    const ctx = { date: "2027-05-12", weekday: 3, bookedPlaceIds: new Set<string>(), usedPlaceIds: new Set<string>() };
    const anyone = { ...owner, excludes: [], mobility: [] };
    for (const id of ["mts-zuiganji", "mts-godaido"]) {
      const place = seedToPlaceInput(p(id), { tier: "outline", status: "verified" });
      expect(hardFilter(place, anyone, ctx), id).toBeNull();
      expect(hardFilter(place, { ...anyone, mobility: ["wheelchair"] }, ctx), id).toMatchObject({ term: "not_suitable" });
    }
  });
});
