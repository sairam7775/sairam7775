import { describe, expect, it } from "vitest";
import { buildGraph, ridesOf, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as matsuyama from "../seed/matsuyama";
import { CITY_HUBS, fastestBetweenCities, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { checkPasses, type DatedRide } from "@/lib/engine/passes";
import { RAIL_PASSES } from "../passes";
import { allPlaces } from "@/lib/places/seed";
import { WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
const before = networks.filter((n) => n.file !== "matsuyama.ts");
const old = buildGraph(before.flatMap((n) => n.stations), before.flatMap((n) => n.edges));

describe("matsuyama.ts", () => {
  it("is registered, shares no station id, and is all in Matsuyama", () => {
    expect(networks.map((n) => n.file)).toContain("matsuyama.ts");
    const others = new Set(before.flatMap((n) => n.stations.map((s) => s.id)));
    expect(matsuyama.stations.filter((s) => others.has(s.id))).toEqual([]);
    expect(matsuyama.stations.every((s) => s.cityId === "matsuyama")).toBe(true);
    expect(hubFor("matsuyama", g)).toBe("matsuyama");
  });

  it.each([
    ["okayama-city", "JR Limited Express Shiokaze", 6820, 168],
    ["takamatsu", "JR Limited Express Ishizuchi", 6160, 155],
  ] as const)("%s ↔ Matsuyama: the %s, one ticket, both ways", (city, line, yen, min) => {
    for (const [a, b] of [[city, "matsuyama"], ["matsuyama", city]]) {
      const r = routeBetweenCities(a, b, g)!;
      expect([r.fareJpy, r.fareKind, r.minutes, r.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([yen, "exact", min, [line]]);
    }
  });

  it("to Dogo: a walk to the tram and line 5, one flat fare", () => {
    const r = route(g, "matsuyama", "dogo-onsen")!;
    expect([r.fareJpy, r.minutes, r.legs.map((l) => l.line)]).toEqual([230, 3 + 25, ["walk", "Matsuyama tram · Line 5"]]);
  });

  it("to the castle: the tram to Okaido, a walk and the ropeway", () => {
    const r = route(g, "jr-matsuyama-ekimae", "chojagana-ru")!;
    expect([r.fareJpy, r.legs.map((l) => l.line)]).toEqual([230 + 270, ["Matsuyama tram · Line 5", "walk", "Matsuyama Castle ropeway"]]);
  });

  it("the Japan Rail Pass covers the Shiokaze (JR Shikoku); the Kansai–Hiroshima pass doesn't", () => {
    const trip = ["2027-03-01"];
    const rides: DatedRide[] = ridesOf(route(g, "okayama", "matsuyama")!).map((x) => ({ ...x, date: trip[0], journey: 0 }));
    const wanted = RAIL_PASSES.filter((p) => p.id === "kansai-hiroshima-5" || p.id === "jr-pass-7");
    const covered = Object.fromEntries(checkPasses(rides, trip, "2026-12-13", wanted).map((r) => [r.pass.id, r.coveredJpy]));
    // A pass that covers none of it isn't listed at all.
    expect(covered).toEqual({ "jr-pass-7": 6820 });
  });

  it("changes no journey between two other cities", () => {
    const cities = Object.keys(CITY_HUBS).filter((id) => id !== "matsuyama");
    for (const a of cities) for (const b of cities) {
      if (a === b) continue;
      const now = fastestBetweenCities(a, b, g);
      const then = fastestBetweenCities(a, b, old);
      expect([now?.minutes, now?.fareJpy, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([then?.minutes, then?.fareJpy, then?.legs.map((l) => l.line)]);
    }
  }, WHOLE_NETWORK_MS);
});

describe("Matsuyama's places", () => {
  const p = (id: string) => allPlaces.find((x) => x.id === id)!;

  it("has at least 8, each at a seeded station", () => {
    const mine = allPlaces.filter((x) => x.city === "matsuyama");
    expect(mine.length).toBeGreaterThanOrEqual(8);
    const ids = new Set(stations.map((s) => s.id));
    for (const x of mine) expect(ids.has(x.station!), x.id).toBe(true);
  });

  it("keeps the facts read from the places' own pages", () => {
    expect([p("mty-castle").cost, p("mty-castle").opens, p("mty-castle").closes, p("mty-castle").hoursVary]).toEqual([520, "09:00", "16:30", true]);
    expect(p("mty-castle").tip).toMatch(/third Wednesday of December/);
    expect([p("mty-dogo-honkan").cost, p("mty-dogo-honkan").closedYearly]).toEqual([700, ["12-01"]]);
    expect([p("mty-asuka-no-yu").cost, p("mty-asuka-no-yu").closedYearly]).toEqual([610, ["12-02"]]);
    expect([p("mty-bansuiso").cost, p("mty-bansuiso").closedWeekdays]).toEqual([400, [1]]);
    // Wheelchairs can't enter the keep (the city's castle FAQ).
    expect(p("mty-castle").skipIf).toEqual(["limited_mobility", "wheelchair", "step_free"]);
    // The ¥700 ticket allows an hour inside, changing included.
    expect(p("mty-dogo-honkan").full).toBe(60);
    for (const id of ["mty-dogo-honkan", "mty-asuka-no-yu"]) expect(p(id).tip, id).toMatch(/[Ww]ash before/);
  });
});
