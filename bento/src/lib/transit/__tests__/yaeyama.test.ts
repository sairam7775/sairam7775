import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as yaeyama from "../seed/yaeyama";
import { CITY_HUBS, fastestBetweenCities, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { allPlaces } from "@/lib/places/seed";
import { hardFilter } from "@/lib/engine/filter";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
const before = networks.filter((n) => n.file !== "yaeyama.ts");
const old = buildGraph(before.flatMap((n) => n.stations), before.flatMap((n) => n.edges));

describe("yaeyama.ts", () => {
  it("is registered, and the stays start downtown and in Taketomi's village", () => {
    expect(networks.map((n) => n.file)).toContain("yaeyama.ts");
    expect(yaeyama.stations.every((s) => s.cityId === "ishigaki" || s.cityId === "taketomi")).toBe(true);
    expect([CITY_HUBS.ishigaki, hubFor("ishigaki", g), CITY_HUBS.taketomi, hubFor("taketomi", g)]).toEqual(["ishigaki-port", "ishigaki-port", "taketomi-village", "taketomi-village"]);
  });

  it("each ride is one leg at the operator's fare and time, both ways", () => {
    // [from, to, fare, minutes there, minutes back]: Karry's direct bus; Azuma
    // line 9's fare triangle and timetables; both ferry companies' ¥970.
    const rides: [string, string, number, number, number][] = [
      ["ishigaki-airport", "ishigaki-port", 550, 30, 30],
      ["ishigaki-port", "yaima-village-bus", 430, 29, 30],
      ["ishigaki-port", "kabira-park-bus", 770, 42, 44],
      ["yaima-village-bus", "kabira-park-bus", 550, 13, 14],
      ["ishigaki-port", "taketomi-port", 970, 20, 20],
    ];
    for (const [a, b, fare, there, back] of rides) {
      for (const [x, y, min] of [[a, b, there], [b, a, back]] as const) {
        const r = route(g, x, y)!;
        expect([r.legs.length, r.fareJpy, r.fareKind, r.minutes], `${x} → ${y}`).toEqual([1, fare, "exact", min]);
        if (r.legs[0].line.startsWith("Azuma")) expect(r.legs[0].stops, `${x} → ${y} stops`).toBeGreaterThan(1);
      }
    }
  });

  it("Ishigaki to Taketomi is the ferry and the 20-minute walk to the village, both ways", () => {
    for (const [a, b] of [["ishigaki", "taketomi"], ["taketomi", "ishigaki"]]) {
      const r = routeBetweenCities(a, b, g)!;
      expect([r.legs.map((l) => l.mode), r.minutes, r.fareJpy], `${a} → ${b}`).toEqual([a === "ishigaki" ? ["ferry", "walk"] : ["walk", "ferry"], 40, 970]);
    }
  });

  it("changes no journey between other cities", () => {
    const cities = Object.keys(CITY_HUBS).filter((id) => id !== "ishigaki" && id !== "taketomi");
    for (const a of cities) for (const b of cities) {
      if (a === b) continue;
      const now = fastestBetweenCities(a, b, g);
      const then = fastestBetweenCities(a, b, old);
      expect([now?.minutes, now?.fareJpy, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([then?.minutes, then?.fareJpy, then?.legs.map((l) => l.line)]);
    }
  }, WHOLE_NETWORK_MS);
});

describe("Ishigaki's and Taketomi's places", () => {
  const p = (id: string) => allPlaces.find((x) => x.id === id)!;
  const traveller = { pace: "standard", excludes: [], mobility: [], interests: [] } as unknown as Parameters<typeof hardFilter>[1];
  const closedOn = (id: string, date: string) => hardFilter(seedToPlaceInput(p(id), { tier: "deep", status: "verified" }), traveller, {
    date, weekday: new Date(`${date}T00:00:00Z`).getUTCDay(), bookedPlaceIds: new Set(), usedPlaceIds: new Set(),
  } as unknown as Parameters<typeof hardFilter>[2])?.term === "closed";

  it("has four in each, every one at a seeded station of its own city", () => {
    for (const city of ["ishigaki", "taketomi"]) {
      const mine = allPlaces.filter((x) => x.city === city);
      expect(mine.length, city).toBe(4);
      const ids = new Set(yaeyama.stations.filter((s) => s.cityId === city).map((s) => s.id));
      for (const x of mine) expect(ids.has(x.station!), x.id).toBe(true);
    }
  });

  it("keeps the facts read from the official pages", () => {
    expect([p("ish-yaima-village").cost, p("ish-yaima-village").opens, p("ish-yaima-village").closes]).toEqual([1200, "09:00", "17:30"]);
    expect([p("ish-yaeyama-museum").cost, p("ish-yaeyama-museum").closedWeekdays, p("ish-yaeyama-museum").closedYearly]).toEqual([200, [1], ["12-29..01-03", "06-23..06-23"]]);
    expect([p("ish-public-market").opens, p("ish-public-market").closes]).toEqual(["09:00", "20:00"]);
    // Last check-in 15:20: even the shortest visit must start by then.
    const cart = p("tkt-water-buffalo-cart");
    expect([cart.cost, cart.opens, cart.closes, cart.taste]).toEqual([3300, "09:00", "15:50", 30]);
    expect(cart.tip).toMatch(/no cash/i);
    expect(cart.tip).toMatch(/¥3,900[^.]*New Year[^.]*March[^.]*Golden Week[^.]*July–August/);
    expect(p("ish-public-market").tip).toMatch(/food market shut 1–3 January[^.]*only on the 1st[^.]*18:00/);
    expect(p("tkt-village").tip).toMatch(/¥300[^.]*15 minutes before/);
    expect(p("tkt-kaiji-beach").tip).toMatch(/leave it on the beach/);
    expect(p("ish-kabira-bay").tip).toMatch(/swimming/i);
  });

  it("the planner leaves a place out on its closing days", () => {
    // The market: the second and fourth Sundays.
    expect([closedOn("ish-public-market", "2027-01-10"), closedOn("ish-public-market", "2027-01-24"), closedOn("ish-public-market", "2027-01-17")]).toEqual([true, true, false]);
    // A holiday, and the day after a Monday holiday (Coming of Age Day).
    expect([closedOn("ish-yaeyama-museum", "2027-02-11"), closedOn("ish-yaeyama-museum", "2027-01-12"), closedOn("ish-yaeyama-museum", "2027-01-13")]).toEqual([true, true, false]);
    expect([closedOn("ish-public-market", "2028-01-09"), closedOn("ish-public-market", "2028-01-16")]).toEqual([true, false]);
    // The buffalo cart's announced day off.
    expect([closedOn("tkt-water-buffalo-cart", "2027-01-09"), closedOn("tkt-water-buffalo-cart", "2027-01-10")]).toEqual([true, false]);
    // The market's food floor closes 1–3 January and reopens on the 4th.
    expect([closedOn("ish-public-market", "2027-01-01"), closedOn("ish-public-market", "2027-01-03"), closedOn("ish-public-market", "2027-01-04")]).toEqual([true, true, false]);
    expect([closedOn("ish-yaeyama-museum", "2027-06-23"), closedOn("ish-yaeyama-museum", "2027-01-04"), closedOn("ish-yaeyama-museum", "2027-01-05")]).toEqual([true, true, false]);
  });
});
