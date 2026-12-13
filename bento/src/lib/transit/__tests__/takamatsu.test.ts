import { describe, expect, it } from "vitest";
import { buildGraph, ridesOf, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as takamatsu from "../seed/takamatsu";
import { CITY_HUBS, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { checkPasses, type DatedRide } from "@/lib/engine/passes";
import { RAIL_PASSES } from "../passes";
import { allPlaces } from "@/lib/places/seed";
import { WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
const before = networks.filter((n) => n.file !== "takamatsu.ts");
const old = buildGraph(before.flatMap((n) => n.stations), before.flatMap((n) => n.edges));

describe("takamatsu.ts", () => {
  it("is registered, shares no station id, and is all in Takamatsu", () => {
    expect(networks.map((n) => n.file)).toContain("takamatsu.ts");
    const others = new Set(before.flatMap((n) => n.stations.map((s) => s.id)));
    expect(takamatsu.stations.filter((s) => others.has(s.id))).toEqual([]);
    expect(takamatsu.stations.every((s) => s.cityId === "takamatsu-city")).toBe(true);
    expect(hubFor("takamatsu-city", g)).toBe("takamatsu");
  });

  it("Okayama ↔ Takamatsu: the Marine Liner, ¥1,660, 55 minutes", () => {
    for (const [a, b] of [["okayama-city", "takamatsu-city"], ["takamatsu-city", "okayama-city"]]) {
      const r = routeBetweenCities(a, b, g)!;
      expect([r.fareJpy, r.fareKind, r.minutes, r.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([1660, "exact", 55, ["JR Marine Liner"]]);
    }
  });

  it("Takamatsu ↔ Naoshima: a walk to the port and the ferry, ¥680", () => {
    for (const [a, b] of [["takamatsu-city", "naoshima"], ["naoshima", "takamatsu-city"]]) {
      const r = routeBetweenCities(a, b, g)!;
      const lines = ["walk", "Shikoku Kisen ferry (Takamatsu)"];
      expect([r.fareJpy, r.fareKind, r.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([680, "exact", a === "naoshima" ? [...lines].reverse() : lines]);
    }
  });

  it("Okayama ↔ Naoshima still goes by Uno, the shorter crossing", () => {
    expect(routeBetweenCities("okayama-city", "naoshima", g)!.legs.map((l) => l.line)).toEqual(["JR Uno Line", "walk", "Shikoku Kisen ferry"]);
  });

  it("Uno → Miyanoura → Takamatsu is two boats, a change at Naoshima", () => {
    const r = route(g, "uno-port", "takamatsu-port")!;
    expect([r.fareJpy, r.transfers, r.legs.map((l) => l.line)]).toEqual([370 + 680, 1, ["Shikoku Kisen ferry", "Shikoku Kisen ferry (Takamatsu)"]]);
  });

  it("the Kotoku Line fares are exact from Takamatsu, never two tickets", () => {
    expect(route(g, "takamatsu", "ritsurin-koen-kitaguchi")!.fareJpy).toBe(240);
    expect(route(g, "takamatsu", "yashima")!.fareJpy).toBe(280);
    const up = route(g, "takamatsu", "yashima-sanjo")!;
    expect([up.fareJpy, up.legs.map((l) => l.line)]).toEqual([280 + 340, ["JR Kotoku Line", "Yashima summit shuttle"]]);
  });

  it("the Japan Rail Pass covers the Marine Liner (JR Shikoku); the Kansai–Hiroshima pass doesn't", () => {
    const trip = ["2027-03-01"];
    const rides: DatedRide[] = ridesOf(route(g, "okayama", "takamatsu")!).map((x) => ({ ...x, date: trip[0], journey: 0 }));
    const wanted = RAIL_PASSES.filter((p) => p.id === "kansai-hiroshima-5" || p.id === "jr-pass-7");
    const covered = Object.fromEntries(checkPasses(rides, trip, "2026-12-13", wanted).map((r) => [r.pass.id, r.coveredJpy]));
    // A pass that covers none of it isn't listed at all.
    expect(covered).toEqual({ "jr-pass-7": 1660 });
  });

  it("changes no journey between two other cities", () => {
    const cities = Object.keys(CITY_HUBS).filter((id) => id !== "takamatsu-city");
    for (const a of cities) for (const b of cities) {
      if (a === b) continue;
      const now = routeBetweenCities(a, b, g);
      const then = routeBetweenCities(a, b, old);
      expect([now?.minutes, now?.fareJpy, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([then?.minutes, then?.fareJpy, then?.legs.map((l) => l.line)]);
    }
  }, WHOLE_NETWORK_MS);
});

describe("Takamatsu's places", () => {
  const p = (id: string) => allPlaces.find((x) => x.id === id)!;

  it("has at least 8, each at a seeded station", () => {
    const mine = allPlaces.filter((x) => x.city === "takamatsu-city");
    expect(mine.length).toBeGreaterThanOrEqual(8);
    const ids = new Set(stations.map((s) => s.id));
    for (const x of mine) expect(ids.has(x.station!), x.id).toBe(true);
  });

  it("keeps the facts read from the places' own pages", () => {
    expect([p("tak-ritsurin").cost, p("tak-ritsurin").opens, p("tak-ritsurin").closes, p("tak-ritsurin").hoursVary, p("tak-ritsurin").closedWeekdays]).toEqual([500, "07:00", "17:00", true, []]);
    expect([p("tak-tamamo").cost, p("tak-tamamo").closedYearly]).toEqual([300, ["12-29..12-31"]]);
    expect([p("tak-kagawa-museum").closedWeekdays, p("tak-kagawa-museum").closes]).toEqual([[1], "17:00"]);
    // Tuesdays only: its 2026–27 calendar has no New Year closure.
    expect([p("tak-shikoku-mura").cost, p("tak-shikoku-mura").closedWeekdays, p("tak-shikoku-mura").closedYearly ?? []]).toEqual([2200, [2], []]);
  });
});
