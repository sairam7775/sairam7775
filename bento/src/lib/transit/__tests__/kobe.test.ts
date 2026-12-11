import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as kobe from "../seed/kobe";
import { hubFor, routeBetweenCities } from "@/lib/engine/route";
import { travelFromGraph } from "@/lib/engine/travel";
import { owner } from "@/lib/engine/__fixtures__/kyoto";
import { hardFilter } from "@/lib/engine/filter";
import { allPlaces } from "@/lib/places/seed";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";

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
      const r = routeBetweenCities(a, b, g)!;
      expect([r.legs.map((l) => l.line), r.minutes, r.fareJpy]).toEqual([["JR Kobe Line · Special Rapid"], 23, 420]);
    }
  });

  it("Kyoto ↔ Kobe: one train, ¥1,110", () => {
    for (const [a, b] of [["kyoto-city", "kobe"], ["kobe", "kyoto-city"]]) {
      const r = routeBetweenCities(a, b, g)!;
      expect([r.legs.length, r.minutes, r.fareJpy]).toEqual([1, 53, 1110]);
    }
  });

  it("Tokyo → Kobe: the Shinkansen to Shin-Kobe, then the subway", () => {
    const r = routeBetweenCities("tokyo-city", "kobe", g)!;
    expect(r.legs.map((l) => l.to.id)).toEqual(["shin-kobe", "sannomiya"]);
    expect([r.fareJpy, r.unpricedRides]).toEqual([14630, 0]);
  });

  it("reaches every station from Osaka and back", () => {
    for (const s of kobe.stations) {
      expect(route(g, "osaka", s.id), s.id).not.toBeNull();
      expect(route(g, s.id, "osaka"), s.id).not.toBeNull();
    }
  });

  it("Kobe ↔ Takayama: the subway, the Shinkansen and the Hida, at the through fare", () => {
    for (const [a, b] of [["kobe", "takayama"], ["takayama", "kobe"]]) {
      const r = routeBetweenCities(a, b, g)!;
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
    const cities = ["tokyo-city", "kyoto-city", "osaka-city", "nara-city", "hiroshima-city", "miyajima", "himeji", "kanazawa", "hakone", "nikko", "kawaguchiko", "koyasan", "takayama", "shirakawa-go"];
    for (const a of cities) for (const b of cities) if (a !== b) {
      const now = routeBetweenCities(a, b, g), was = routeBetweenCities(a, b, old);
      expect([now?.minutes, now?.fareJpy, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([was?.minutes, was?.fareJpy, was?.legs.map((l) => l.line)]);
    }
  });
});
