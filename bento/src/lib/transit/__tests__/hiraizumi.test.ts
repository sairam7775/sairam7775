import { describe, expect, it } from "vitest";
import { buildGraph, ridesOf, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as hiraizumi from "../seed/hiraizumi";
import { CITY_HUBS, fastestBetweenCities, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { checkPasses, type DatedRide } from "@/lib/engine/passes";
import { RAIL_PASSES } from "../passes";
import { allPlaces } from "@/lib/places/seed";
import { closedYearlyOn } from "@/lib/engine/closures";
import { WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
const before = networks.filter((n) => n.file !== "hiraizumi.ts");
const old = buildGraph(before.flatMap((n) => n.stations), before.flatMap((n) => n.edges));
const YAMABIKO = "Tohoku Shinkansen · Yamabiko (Sendai–Ichinoseki)";
const TOHOKU = "JR Tohoku Line";

describe("hiraizumi.ts", () => {
  it("is registered, shares no station id, and Hiraizumi is the city's hub", () => {
    expect(networks.map((n) => n.file)).toContain("hiraizumi.ts");
    const others = new Set(before.flatMap((n) => n.stations.map((s) => s.id)));
    expect(hiraizumi.stations.filter((s) => others.has(s.id))).toEqual([]);
    expect(hubFor("hiraizumi", g)).toBe("hiraizumi");
    expect(stations.find((s) => s.id === "ichinoseki")!.cityId).toBeNull();
  });

  it("Sendai ↔ Ichinoseki: the Yamabiko, ¥3,660 unreserved, 35 minutes; Ichinoseki ↔ Hiraizumi: ¥210, 8 minutes", () => {
    for (const [a, b] of [["sendai", "ichinoseki"], ["ichinoseki", "sendai"]]) {
      const r = route(g, a, b)!;
      expect([r.fareJpy, r.minutes, r.legs.map((l) => l.line), r.legs[0].stops], `${a} → ${b}`).toEqual([3660, 35, [YAMABIKO], 3]);
    }
    for (const [a, b] of [["ichinoseki", "hiraizumi"], ["hiraizumi", "ichinoseki"]]) {
      const r = route(g, a, b)!;
      // Calls at Yamanome on the way.
      expect([r.fareJpy, r.minutes, r.legs.map((l) => l.line), r.legs[0].stops], `${a} → ${b}`).toEqual([210, 8, [TOHOKU], 2]);
    }
  });

  it("carries Ekitan's distances on both edges, both ways", () => {
    const km = (a: string, b: string) => edges.find((e) => e.from === a && e.to === b)!.km;
    expect([km("sendai", "ichinoseki"), km("ichinoseki", "sendai"), km("ichinoseki", "hiraizumi"), km("hiraizumi", "ichinoseki")]).toEqual([93.3, 93.3, 7.2, 7.2]);
  });

  it("Tokyo → Hiraizumi: the Hayabusa to Sendai, the Yamabiko on, then the Tohoku Line", () => {
    for (const [a, b] of [["tokyo-city", "hiraizumi"], ["hiraizumi", "tokyo-city"]]) {
      const lines = routeBetweenCities(a, b, g)!.legs.map((l) => l.line);
      expect(lines, `${a} → ${b}`).toEqual(expect.arrayContaining(["Tohoku Shinkansen · Hayabusa", YAMABIKO, TOHOKU]));
    }
  });

  it("the Japan Rail Pass covers both legs from Sendai", () => {
    const trip = ["2027-03-01"];
    const rides: DatedRide[] = ridesOf(route(g, "sendai", "hiraizumi")!).map((x) => ({ ...x, date: trip[0], journey: 0 }));
    const wanted = RAIL_PASSES.filter((p) => p.id === "jr-pass-7");
    const covered = Object.fromEntries(checkPasses(rides, trip, "2026-12-14", wanted).map((r) => [r.pass.id, r.coveredJpy]));
    expect(covered).toEqual({ "jr-pass-7": 3660 + 210 });
  });

  it("changes no journey between two other cities", () => {
    const cities = Object.keys(CITY_HUBS).filter((id) => id !== "hiraizumi");
    for (const a of cities) for (const b of cities) {
      if (a === b) continue;
      const now = fastestBetweenCities(a, b, g);
      const then = fastestBetweenCities(a, b, old);
      expect([now?.minutes, now?.fareJpy, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([then?.minutes, then?.fareJpy, then?.legs.map((l) => l.line)]);
    }
  }, WHOLE_NETWORK_MS);
});

describe("Hiraizumi's places", () => {
  const p = (id: string) => allPlaces.find((x) => x.id === id)!;

  it("has at least 8, each at a seeded station", () => {
    const mine = allPlaces.filter((x) => x.city === "hiraizumi");
    expect(mine.length).toBeGreaterThanOrEqual(8);
    const ids = new Set(stations.map((s) => s.id));
    for (const x of mine) expect(ids.has(x.station!), x.id).toBe(true);
  });

  it("keeps the facts read from the places' own pages", () => {
    expect([p("hrz-chusonji").cost, p("hrz-chusonji").opens, p("hrz-chusonji").closes, p("hrz-chusonji").hoursVary]).toEqual([1000, "08:30", "16:30", true]);
    expect([p("hrz-motsuji").cost, p("hrz-motsuji").closes, p("hrz-motsuji").walk]).toEqual([700, "16:30", 10]);
    expect([p("hrz-gikeido").cost, p("hrz-gikeido").closedYearly]).toEqual([300, ["11-21..03-14"]]);
    expect([p("hrz-heritage-center").cost, p("hrz-heritage-center").closedYearly]).toEqual([0, ["12-29..01-03"]]);
    expect([p("hrz-guidance-center").cost, p("hrz-guidance-center").closedYearly]).toEqual([320, ["12-29..01-03"]]);
  });

  it("Gikeido is shut all winter, open again from 15 March", () => {
    expect(closedYearlyOn(p("hrz-gikeido"), "2027-01-15")).not.toBeNull();
    expect(closedYearlyOn(p("hrz-gikeido"), "2027-03-15")).toBeNull();
  });

  it("no place's shortest visit can start after its last entry", () => {
    // Chusonji sells its last tickets 10 minutes before closing; the two centres admit to 30 minutes before.
    for (const [id, lastEntryBefore] of [["hrz-chusonji", 10], ["hrz-heritage-center", 30], ["hrz-guidance-center", 30]] as const) {
      expect(p(id).taste, id).toBeGreaterThanOrEqual(lastEntryBefore);
    }
  });
});
