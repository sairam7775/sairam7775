import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as kobe from "../seed/kobe";
import { CITY_HUBS, fastestBetweenCities, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { travelFromGraph } from "@/lib/engine/travel";
import { owner } from "@/lib/engine/__fixtures__/kyoto";
import { hardFilter } from "@/lib/engine/filter";
import { allPlaces } from "@/lib/places/seed";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
const before = networks.filter((n) => n.file !== "kobe.ts");
const old = buildGraph(before.flatMap((n) => n.stations), before.flatMap((n) => n.edges));

describe("kobe.ts", () => {
  it("is registered, shares no station id, and is all in Kobe but two places to change", () => {
    expect(networks.map((n) => n.file)).toContain("kobe.ts");
    const others = new Set(before.flatMap((n) => n.stations.map((s) => s.id)));
    expect(kobe.stations.filter((s) => others.has(s.id))).toEqual([]);
    expect(kobe.stations.filter((s) => s.cityId !== "kobe").map((s) => s.id)).toEqual(["tanigami", "arimaguchi"]);
    expect(hubFor("kobe", g)).toBe("sannomiya");
  });

  it("Osaka ↔ Kobe: the Special Rapid, ¥420", () => {
    for (const [a, b] of [["osaka-city", "kobe"], ["kobe", "osaka-city"]]) {
      const r = fastestBetweenCities(a, b, g)!;
      expect([r.legs.map((l) => l.line), r.minutes, r.fareJpy]).toEqual([["JR Kobe Line · Special Rapid"], 23, 420]);
    }
  });

  it("Kyoto ↔ Kobe: one train, ¥1,110", () => {
    for (const [a, b] of [["kyoto-city", "kobe"], ["kobe", "kyoto-city"]]) {
      const r = fastestBetweenCities(a, b, g)!;
      expect([r.legs.length, r.minutes, r.fareJpy]).toEqual([1, 53, 1110]);
    }
  });

  it("Tokyo → Kobe: the Shinkansen to Shin-Kobe, then the subway", () => {
    const r = routeBetweenCities("tokyo-city", "kobe", g)!;
    expect(r.legs.map((l) => l.to.id)).toEqual(["shin-kobe", "sannomiya"]);
    expect([r.fareJpy, r.unpricedRides]).toEqual([14630, 0]);
  });

  it("past Sannomiya, one ticket at the published fare, not the local fare on top", () => {
    // JR West's fares for these pairs (Navitime, Ekitan, December 2026).
    const fares: [string, string, number][] = [
      ["osaka", "motomachi", 420],
      ["osaka", "kobe", 460],
      ["kyoto", "motomachi", 1110],
      ["kyoto", "kobe", 1110],
      ["shin-osaka", "motomachi", 660],
      ["shin-osaka", "kobe", 660],
    ];
    for (const [a, b, yen] of fares) {
      for (const [x, y] of [[a, b], [b, a]]) {
        const r = route(g, x, y)!;
        const rides = r.legs.flatMap((l) => l.rides);
        expect([r.fareJpy, r.fareKind], `${x} → ${y}`).toEqual([yen, "exact"]);
        expect(r.legs.reduce((sum, l) => sum + l.fareJpy, 0), `${x} → ${y} legs`).toBe(yen);
        // One ticket: the rides share a fare run, its whole fare on the first.
        expect(new Set(rides.map((ride) => ride.fareRun)).size, `${x} → ${y} run`).toBe(1);
        expect(rides[0].fareRun).not.toBeNull();
        expect(rides.map((ride) => ride.fareJpy), `${x} → ${y} rides`).toEqual([yen, ...rides.slice(1).map(() => 0)]);
        expect(rides.every((ride) => ride.fareExact && !ride.unpriced)).toBe(true);
      }
    }
  });

  it("leaves a fare with no published through fare as it was", () => {
    // Osaka – Sannomiya on its own, and Himeji to Motomachi (one band run).
    expect(route(g, "osaka", "sannomiya")!.fareJpy).toBe(420);
    expect([route(g, "himeji", "motomachi")!.fareJpy, route(g, "himeji", "motomachi")!.fareKind]).toEqual([990, "estimate"]);
    // A known limit: no direct train to Nada in the seed, so the ride goes
    // via Sannomiya and pays the local fare on top (docs/bento/30-software/transit.md).
    expect(route(g, "osaka", "nada")!.fareJpy).toBe(570);
  });

  it("reaches every station from Osaka and back", () => {
    for (const s of kobe.stations) {
      expect(route(g, "osaka", s.id), s.id).not.toBeNull();
      expect(route(g, s.id, "osaka"), s.id).not.toBeNull();
    }
  });

  it("Kobe ↔ Takayama: the subway, the Shinkansen and the Hida, at the through fare", () => {
    for (const [a, b] of [["kobe", "takayama"], ["takayama", "kobe"]]) {
      const r = fastestBetweenCities(a, b, g)!;
      expect([r.legs.length, r.fareJpy, r.fareKind], `${a} → ${b}`).toEqual([3, 12740, "exact"]);
    }
  });

  it("Arima Onsen: ¥720 and two changes, from Sannomiya or Shin-Kobe, both ways", () => {
    for (const [a, b, minutes] of [["sannomiya", "arima-onsen", 40], ["arima-onsen", "sannomiya", 40], ["shin-kobe", "arima-onsen", 39], ["arima-onsen", "shin-kobe", 39]] as const) {
      const r = route(g, a, b)!;
      expect([r.minutes, r.fareJpy, r.transfers], `${a} → ${b}`).toEqual([minutes, 720, 2]);
    }
  });

  it("the waterfall is a hike: left out for anyone who won't, and no short stroll from the ropeway", () => {
    const place = (id: string) => seedToPlaceInput(allPlaces.find((p) => p.id === id)!, { tier: "outline", status: "verified" });
    const [falls, gardens] = [place("kob-nunobiki-falls"), place("kob-herb-gardens")];
    expect(hardFilter(falls, { ...owner, excludes: ["hiking"] }, { date: "2027-05-10", weekday: 1, bookedPlaceIds: new Set(), usedPlaceIds: new Set() })).toMatchObject({ term: "excluded" });
    const travel = travelFromGraph(g);
    expect(travel(gardens, falls)!.minutes).toBeGreaterThanOrEqual(18);
    expect(travel(falls, gardens)!.minutes).toBeGreaterThanOrEqual(18);
  });

  it("changes no journey between the other cities", () => {
    const cities = Object.keys(CITY_HUBS).filter((id) => id !== "kobe");
    expect(cities.length).toBeGreaterThanOrEqual(16);
    for (const a of cities) for (const b of cities) if (a !== b) {
      const now = fastestBetweenCities(a, b, g), was = fastestBetweenCities(a, b, old);
      expect([now?.minutes, now?.fareJpy, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([was?.minutes, was?.fareJpy, was?.legs.map((l) => l.line)]);
    }
  }, WHOLE_NETWORK_MS);
});
