import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as fuji from "../seed/fuji";
import { bandFare } from "../fares";
import { RAIL_PASSES } from "../passes";
import { hubFor, routeBetweenCities } from "@/lib/engine/route";

// The network starts at Shinjuku, so route over every seed.
const g = buildGraph(stations, edges);

describe("fuji.ts", () => {
  it("is registered, shares no station id, and sits inside its area", () => {
    expect(networks.map((n) => n.file)).toContain("fuji.ts");
    const others = new Set(networks.filter((n) => n.file !== "fuji.ts").flatMap((n) => n.stations.map((s) => s.id)));
    expect(fuji.stations.filter((s) => others.has(s.id))).toEqual([]);
    for (const s of fuji.stations) {
      expect(s.lat, s.id).toBeGreaterThan(35.4);
      expect(s.lat, s.id).toBeLessThan(35.65);
      expect(s.lon, s.id).toBeGreaterThan(138.6);
      expect(s.lon, s.id).toBeLessThan(139);
    }
  });

  it("keeps Otsuki outside Bento's cities and everything else in Kawaguchiko", () => {
    expect(fuji.stations.filter((s) => s.cityId !== "kawaguchiko").map((s) => [s.id, s.cityId])).toEqual([["otsuki", null]]);
  });

  it("gives every rail ride a distance and no fare of ¥0", () => {
    for (const e of fuji.edges) {
      expect(e.minutes).toBeGreaterThanOrEqual(1);
      if (e.mode === "rail") expect(e.km, `${e.from}→${e.to}`).toBeGreaterThan(0);
      if (e.fareJpy != null) expect(e.fareJpy).toBeGreaterThan(0);
    }
  });

  it("reaches every station from Tokyo Station and back", () => {
    for (const s of fuji.stations) {
      expect(route(g, "tokyo", s.id), s.id).not.toBeNull();
      expect(route(g, s.id, "tokyo"), s.id).not.toBeNull();
    }
  });
});

describe("route to Kawaguchiko", () => {
  // Read-through, Dec 2026: from the station, a day began at Oishi Park the
  // minute the train got in, half an hour's bus ride away.
  it("lands by the lake, a bus ride on from the station", () => {
    expect(hubFor("kawaguchiko", g)).toBe("kawaguchiko-ropeway");
  });

  it("Shinjuku → Kawaguchiko: the direct train, ¥4,200, with the booking note", () => {
    const r = route(g, "shinjuku", "kawaguchiko")!;
    expect(r.legs.map((l) => l.line)).toEqual(["Fuji Excursion"]);
    expect([r.minutes, r.fareJpy]).toEqual([120, 4200]);
    expect(r.legs[0].notes.join(" ")).toMatch(/reserved/);
  });

  it("Tokyo → the lake: the Chuo Line, the direct train, then the bus", () => {
    const r = routeBetweenCities("tokyo-city", "kawaguchiko", g)!;
    expect(r.legs.map((l) => l.to.id)).toEqual(["shinjuku", "kawaguchiko", "kawaguchiko-ropeway"]);
  });

  it.each([
    ["otsuki", "kawaguchiko", 1161],
    ["otsuki", "shimoyoshida", 977],
    ["kawaguchiko", "shimoyoshida", 305],
    ["kawaguchiko", "fujisan", 224],
    ["kawaguchiko", "fuji-q-highland", 173],
  ])("%s → %s is priced as the published IC fare", (a, b, fare) => {
    expect(route(g, a, b)!.fareJpy).toBe(fare);
  });

  it("holds the Fujikyu band only as far as Kawaguchiko", () => {
    expect(bandFare("fujikyu", 26.6)).toBe(1161);
    expect(bandFare("fujikyu", 30)).toBeNull();
  });

  it("Otsuki → Kawaguchiko takes the published 55 minutes", () => {
    expect(route(g, "otsuki", "kawaguchiko")!.minutes).toBe(55);
  });

  it("the red line bus goes along the north shore to Oishi Park, unpriced and never free", () => {
    const r = route(g, "kawaguchiko", "oishi-park")!;
    expect(r.legs.map((l) => [l.mode, l.line])).toEqual([["bus", "Omni Bus · Red Line"]]);
    expect(r.legs[0].unpriced).toBe(true);
    expect(r.minutes).toBeGreaterThanOrEqual(27);
  });

  it("the green line bus goes to the thatched village, then the wind cave", () => {
    const r = route(g, "kawaguchiko", "fugaku-wind-cave")!;
    expect(r.legs.map((l) => l.line)).toEqual(["Omni Bus · Green Line"]);
    expect(route(g, "kawaguchiko", "iyashi-no-sato")!.minutes).toBe(40);
  });

  it("from the north shore to the village, the two buses meet at the station", () => {
    const r = route(g, "oishi-park", "iyashi-no-sato")!;
    expect(r.legs.map((l) => l.to.id)).toEqual(["kawaguchiko", "iyashi-no-sato"]);
  });
});

it("the JR TOKYO Wide Pass covers the trains to Kawaguchiko", () => {
  const c = RAIL_PASSES.find((p) => p.id === "tokyo-wide-3")!.coverage;
  expect(c.operators).toContain("fujikyu");
  for (const id of ["otsuki", "shimoyoshida", "fujisan", "fuji-q-highland", "kawaguchiko"]) expect(c.stations).toContain(id);
});
