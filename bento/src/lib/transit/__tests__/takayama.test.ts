import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as takayama from "../seed/takayama";
import { CITY_HUBS, fastestBetweenCities, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
// The network as it was without Takayama, or Kobe and Matsumoto, whose
// trains meet Takayama's at Nagoya, or Izu, whose Shinkansen from the west start there.
const before = networks.filter((n) => !["takayama.ts", "kobe.ts", "matsumoto.ts", "hikone.ts", "inuyama.ts", "nagoya.ts", "nagano.ts", "yudanaka.ts", "toyama.ts", "tateyama.ts", "ise.ts", "kamikochi.ts", "kiso-valley.ts", "narai.ts", "kusatsu.ts", "izu.ts"].includes(n.file));
const old = buildGraph(before.flatMap((n) => n.stations), before.flatMap((n) => n.edges));

describe("takayama.ts", () => {
  it("is registered, shares no station id, and only Nagoya is outside Takayama", () => {
    expect(networks.map((n) => n.file)).toContain("takayama.ts");
    const others = new Set(before.flatMap((n) => n.stations.map((s) => s.id)));
    expect(takayama.stations.filter((s) => others.has(s.id))).toEqual([]);
    expect(takayama.stations.filter((s) => s.cityId !== "takayama").map((s) => [s.id, s.cityId])).toEqual([["nagoya", "nagoya"]]);
    expect(hubFor("takayama", g)).toBe("takayama");
  });

  // Antigravity's review: from Shinagawa it went back through Tokyo, and lost
  // its fare; and the note on the way home told travellers to change to the
  // Hida again.
  it.each([["tokyo", 15290, 255], ["shinagawa", 15290, 249], ["kyoto", 10450, 193], ["shin-osaka", 11110, 205]])("%s ↔ Takayama: the Shinkansen and the Hida, at the through fare", (from, fare, minutes) => {
    for (const [a, b] of [[from, "takayama"], ["takayama", from]]) {
      const r = route(g, a, b)!;
      expect(r.legs.map((l) => l.line).sort()).toEqual(["Hida", "Tokaido Shinkansen · Nozomi"]);
      expect([r.fareJpy, r.fareKind, r.minutes]).toEqual([fare, "exact", minutes]);
      const notes = r.legs.flatMap((l) => l.notes).join(" ");
      expect(notes).toMatch(/one ticket for the whole way/);
      if (a === "takayama") expect(notes).not.toMatch(/to Takayama|to the Hida/);
    }
  });

  // Codex's review: from Hiroshima the rides either side of Shin-Osaka were
  // priced apart, at ¥21,530.
  it.each([["hiroshima", 17500], ["himeji", 13080]])("%s ↔ Takayama: the through fare, changing only at Nagoya", (from, fare) => {
    for (const [a, b] of [[from, "takayama"], ["takayama", from]]) {
      const r = route(g, a, b)!;
      expect(r.legs.map((l) => l.line).sort()).toEqual(["Hida", "Tokaido–Sanyo Shinkansen · Nozomi"]);
      expect([r.fareJpy, r.fareKind]).toEqual([fare, "exact"]);
    }
  });

  it("Takayama ↔ Kanazawa: the direct bus, one ticket", () => {
    for (const [a, b] of [["takayama", "kanazawa"], ["kanazawa", "takayama"]]) {
      const r = routeBetweenCities(a, b, g)!;
      expect(r.legs.map((l) => l.line)).toEqual(["Takayama–Kanazawa Highway Bus"]);
      expect([r.minutes, r.fareJpy]).toEqual([140, 4400]);
    }
  });

  it("Takayama ↔ Shirakawa-go: 50 minutes, ¥2,900", () => {
    for (const [a, b] of [["takayama", "shirakawa-go"], ["shirakawa-go", "takayama"]]) {
      const r = routeBetweenCities(a, b, g)!;
      expect([r.legs.length, r.minutes, r.fareJpy]).toEqual([1, 50, 2900]);
    }
  });

  it("the bus to the folk village costs ¥210, and is longer on the way back", () => {
    const [there, back] = [route(g, "takayama", "hida-no-sato")!, route(g, "hida-no-sato", "takayama")!];
    expect([there.minutes, there.fareJpy, back.minutes, back.fareJpy]).toEqual([10, 210, 16, 210]);
  });

  it("changes no journey between the other cities", () => {
    const cities = Object.keys(CITY_HUBS).filter((c) => !["takayama", "kobe", "matsumoto", "hikone", "inuyama", "nagoya", "nagano-city", "yudanaka", "toyama-city", "tateyama", "ise", "kamikochi", "kiso-valley", "narai", "kusatsu-onsen", "izu"].includes(c));
    expect(cities).toContain("shirakawa-go");
    for (const a of cities) for (const b of cities) if (a !== b) {
      const now = fastestBetweenCities(a, b, g), was = fastestBetweenCities(a, b, old);
      expect([now?.minutes, now?.fareJpy, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([was?.minutes, was?.fareJpy, was?.legs.map((l) => l.line)]);
    }
  }, WHOLE_NETWORK_MS);
});
