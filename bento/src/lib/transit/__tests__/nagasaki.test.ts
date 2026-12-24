import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as nagasaki from "../seed/nagasaki";
import { CITY_HUBS, fastestBetweenCities, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
const before = networks.filter((n) => n.file !== "nagasaki.ts");
const old = buildGraph(before.flatMap((n) => n.stations), before.flatMap((n) => n.edges));

describe("nagasaki.ts", () => {
  it("is registered, shares no station id, and is in Nagasaki but the place to change", () => {
    expect(networks.map((n) => n.file)).toContain("nagasaki.ts");
    const others = new Set(before.flatMap((n) => n.stations.map((s) => s.id)));
    expect(nagasaki.stations.filter((s) => others.has(s.id))).toEqual([]);
    expect(nagasaki.stations.filter((s) => s.cityId !== "nagasaki-city").map((s) => s.id)).toEqual(["takeo-onsen"]);
    expect(hubFor("nagasaki-city", g)).toBe("nagasaki");
  });

  it("Fukuoka ↔ Nagasaki: the Relay Kamome and the Kamome, one ticket, ¥5,960", () => {
    for (const [a, b] of [["fukuoka-city", "nagasaki-city"], ["nagasaki-city", "fukuoka-city"]]) {
      const r = fastestBetweenCities(a, b, g)!;
      expect([r.fareJpy, r.fareKind, r.transfers], `${a} → ${b}`).toEqual([5960, "exact", 1]);
      expect(r.legs.map((l) => l.line), `${a} → ${b}`).toEqual(a === "fukuoka-city" ? ["Relay Kamome", "Nishi Kyushu Shinkansen · Kamome"] : ["Nishi Kyushu Shinkansen · Kamome", "Relay Kamome"]);
    }
  });

  it("the trams: one flat fare, even with a change", () => {
    expect(route(g, "nagasaki", "heiwa-koen")!.fareJpy).toBe(150);
    const oura = route(g, "nagasaki", "oura-tenshudo")!;
    expect([oura.fareJpy, oura.transfers]).toEqual([150, 1]);
    expect(route(g, "heiwa-koen", "meganebashi")!.fareJpy).toBe(150);
  });

  it("Line 5 runs through: Oura ↔ Meganebashi on one tram", () => {
    for (const [a, b] of [["oura-tenshudo", "meganebashi"], ["meganebashi", "oura-tenshudo"]]) {
      const r = route(g, a, b)!;
      expect([r.minutes, r.transfers, r.fareJpy], `${a} → ${b}`).toEqual([11, 0, 150]);
    }
  });

  it("tells each direction of the Kamome trip its own change", () => {
    const out = routeBetweenCities("fukuoka-city", "nagasaki-city", g)!;
    expect(out.legs[0].notes.join(" ")).toMatch(/Takeo-Onsen to the Kamome/);
    const back = routeBetweenCities("nagasaki-city", "fukuoka-city", g)!;
    expect(back.legs[0].notes.join(" ")).toMatch(/Takeo-Onsen to the Relay Kamome/);
    expect(back.legs.flatMap((l) => l.notes).join(" ")).not.toMatch(/to the Kamome|from Hakata/);
  });

  it("reaches every station from Nagasaki and back", () => {
    for (const s of nagasaki.stations) {
      expect(route(g, "nagasaki", s.id), s.id).not.toBeNull();
      expect(route(g, s.id, "nagasaki"), s.id).not.toBeNull();
    }
  });

  it("changes no journey between two other cities", () => {
    const cities = Object.keys(CITY_HUBS).filter((id) => id !== "nagasaki-city");
    for (const a of cities) for (const b of cities) {
      if (a === b) continue;
      const now = fastestBetweenCities(a, b, g);
      const then = fastestBetweenCities(a, b, old);
      expect([now?.minutes, now?.fareJpy, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([then?.minutes, then?.fareJpy, then?.legs.map((l) => l.line)]);
    }
  }, WHOLE_NETWORK_MS);
});
