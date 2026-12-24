import { describe, expect, it } from "vitest";
import { buildGraph, ridesOf, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as onomichi from "../seed/onomichi";
import { CITY_HUBS, fastestBetweenCities, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { checkPasses, type DatedRide } from "@/lib/engine/passes";
import { RAIL_PASSES } from "../passes";
import { allPlaces } from "@/lib/places/seed";
import { owner } from "@/lib/engine/__fixtures__/kyoto";
import { hardFilter } from "@/lib/engine/filter";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
const before = networks.filter((n) => n.file !== "onomichi.ts");
const old = buildGraph(before.flatMap((n) => n.stations), before.flatMap((n) => n.edges));

describe("onomichi.ts", () => {
  it("is registered, shares no station id, and is Onomichi or the way there", () => {
    expect(networks.map((n) => n.file)).toContain("onomichi.ts");
    const others = new Set(before.flatMap((n) => n.stations.map((s) => s.id)));
    expect(onomichi.stations.filter((s) => others.has(s.id))).toEqual([]);
    expect(onomichi.stations.every((s) => s.cityId === "onomichi" || s.cityId === null)).toBe(true);
    expect(hubFor("onomichi", g)).toBe("onomichi");
  });

  it.each([
    ["okayama-city", "Sanyo Shinkansen · Sakura", 2750 + 420, 41],
    ["hiroshima-city", "Sanyo Shinkansen · Sakura (Fukuyama–Hiroshima)", 4510 + 420, 48],
  ] as const)("%s ↔ Onomichi: the Shinkansen to Fukuyama and the JR Sanyo Line, two tickets", (city, line, yen, minutes) => {
    for (const [a, b] of [[city, "onomichi"], ["onomichi", city]]) {
      const r = routeBetweenCities(a, b, g)!;
      const lines = [line, "JR Sanyo Line"];
      expect([r.fareJpy, r.minutes, r.fareKind, r.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([yen, minutes, "exact", a === "onomichi" ? [...lines].reverse() : lines]);
    }
  });

  it("Okayama ↔ Hiroshima is still the one direct Sakura, not a change at Fukuyama", () => {
    for (const [a, b] of [["okayama", "hiroshima"], ["hiroshima", "okayama"]]) {
      const r = route(g, a, b)!;
      expect([r.fareJpy, r.minutes, r.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([5610, 40, ["Sanyo Shinkansen · Sakura"]]);
    }
  });

  it("up the hill: a walk to the ropeway and the ride, ¥500", () => {
    const r = route(g, "onomichi", "senkoji-sancho")!;
    expect([r.fareJpy, r.minutes, r.legs.map((l) => l.line)]).toEqual([500, 18, ["walk", "Senkoji ropeway"]]);
    const down = route(g, "senkoji-sancho", "onomichi")!;
    expect([down.fareJpy, down.minutes, down.legs.map((l) => l.line)]).toEqual([500, 18, ["Senkoji ropeway", "walk"]]);
  });

  it("the JR Sanyo Line calls at four stations from Fukuyama, Onomichi the fourth", () => {
    expect(onomichi.edges.filter((x) => x.line === "JR Sanyo Line").map((x) => x.stops)).toEqual([4, 4]);
  });

  it("both passes cover the Shinkansen to Fukuyama; only the Japan Rail Pass is claimed for the line on", () => {
    const trip = ["2027-03-01"];
    const rides: DatedRide[] = ridesOf(route(g, "okayama", "onomichi")!).map((x) => ({ ...x, date: trip[0], journey: 0 }));
    const wanted = RAIL_PASSES.filter((p) => p.id === "kansai-hiroshima-5" || p.id === "jr-pass-7");
    const covered = Object.fromEntries(checkPasses(rides, trip, "2026-12-13", wanted).map((r) => [r.pass.id, r.coveredJpy]));
    expect(covered).toEqual({ "kansai-hiroshima-5": 2750, "jr-pass-7": 2750 + 420 });
  });

  it("changes no journey between two other cities", () => {
    const cities = Object.keys(CITY_HUBS).filter((id) => id !== "onomichi");
    for (const a of cities) for (const b of cities) {
      if (a === b) continue;
      const now = fastestBetweenCities(a, b, g);
      const then = fastestBetweenCities(a, b, old);
      expect([now?.minutes, now?.fareJpy, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([then?.minutes, then?.fareJpy, then?.legs.map((l) => l.line)]);
    }
  }, WHOLE_NETWORK_MS);
});

describe("Onomichi's places", () => {
  const p = (id: string) => allPlaces.find((x) => x.id === id)!;

  it("has at least 8, each at a seeded station", () => {
    const mine = allPlaces.filter((x) => x.city === "onomichi");
    expect(mine.length).toBeGreaterThanOrEqual(8);
    const ids = new Set(stations.map((s) => s.id));
    for (const x of mine) expect(ids.has(x.station!), x.id).toBe(true);
  });

  it("keeps the facts read from the places' own pages", () => {
    expect([p("onm-museum").closedWeekdays, p("onm-museum").closedYearly]).toEqual([[1], ["12-29..01-03"]]);
    expect([p("onm-jodoji").cost, p("onm-jodoji").closes, p("onm-jodoji").closedYearly]).toEqual([500, "16:00", ["01-01..01-04"]]);
    expect(p("onm-museum").tip).toContain("Closed Mondays (open when Monday is a holiday)");
    expect(p("onm-jodoji").tip).toContain("Regular admission includes the garden");
    expect(p("onm-shimanami-cycling").tip).toMatch(/ferry to Mukaishima.*daylight/);
    expect([p("onm-shimanami-cycling").cost, p("onm-shimanami-cycling").closes, p("onm-shimanami-cycling").hoursVary]).toEqual([3000, "18:00", true]);
  });

  it("keeps the stepped walks and the bike ride from travellers who can't manage steps", () => {
    for (const id of ["onm-literature-path", "onm-cat-alley", "onm-shimanami-cycling"]) {
      expect(p(id).skipIf, id).toEqual(["limited_mobility", "wheelchair", "step_free"]);
    }
  });

  it("the filter rejects each stepped place for each mobility need, and lets an unrestricted traveller through", () => {
    // A Wednesday in May, when all of them are open; verified, so the draft status can't hide the check.
    const ctx = { date: "2027-05-12", weekday: 3, bookedPlaceIds: new Set<string>(), usedPlaceIds: new Set<string>() };
    const anyone = { ...owner, excludes: [], mobility: [] };
    for (const id of ["onm-literature-path", "onm-cat-alley", "onm-shimanami-cycling"]) {
      const place = seedToPlaceInput(p(id), { tier: "outline", status: "verified" });
      expect(hardFilter(place, anyone, ctx), id).toBeNull();
      for (const need of ["limited_mobility", "wheelchair", "step_free"]) {
        expect(hardFilter(place, { ...anyone, mobility: [need] }, ctx), `${id}, ${need}`).toMatchObject({ term: "not_suitable" });
      }
    }
  });
});
