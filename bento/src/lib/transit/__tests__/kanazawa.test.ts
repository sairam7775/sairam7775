import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as kanazawa from "../seed/kanazawa";
import { hubFor, routeBetweenCities } from "@/lib/engine/route";

const g = buildGraph(stations, edges);

describe("kanazawa.ts", () => {
  it("is registered, shares no station id, and only Tsuruga is outside Kanazawa", () => {
    expect(networks.map((n) => n.file)).toContain("kanazawa.ts");
    const others = new Set(networks.filter((n) => n.file !== "kanazawa.ts").flatMap((n) => n.stations.map((s) => s.id)));
    expect(kanazawa.stations.filter((s) => others.has(s.id))).toEqual([]);
    expect(kanazawa.stations.filter((s) => s.cityId !== "kanazawa").map((s) => [s.id, s.cityId])).toEqual([["tsuruga", null]]);
    for (const s of kanazawa.stations.filter((x) => x.cityId)) {
      expect(s.lat).toBeGreaterThan(36.55);
      expect(s.lat).toBeLessThan(36.585);
      expect(s.lon).toBeGreaterThan(136.64);
      expect(s.lon).toBeLessThan(136.68);
    }
  });

  it("gives every ride a distance, and reaches every station from Tokyo, Kyoto and back", () => {
    for (const e of kanazawa.edges) expect(e.km, `${e.from}→${e.to}`).toBeGreaterThan(0);
    for (const s of kanazawa.stations) for (const far of ["tokyo", "kyoto"]) {
      expect(route(g, far, s.id), `${far} ${s.id}`).not.toBeNull();
      expect(route(g, s.id, far), `${s.id} ${far}`).not.toBeNull();
    }
  });
});

describe("route to Kanazawa", () => {
  it("lands at Kanazawa Station", () => {
    expect(hubFor("kanazawa", g)).toBe("kanazawa");
  });

  it("Tokyo ↔ Kanazawa: the Kagayaki, one ride and one ticket, never split at Nagano", () => {
    for (const [a, b, end] of [["tokyo-city", "kanazawa", "kanazawa"], ["kanazawa", "tokyo-city", "tokyo"]]) {
      const r = routeBetweenCities(a, b, g)!;
      expect(r.legs.map((l) => [l.line, l.to.id, l.stops]), `${a} → ${b}`).toEqual([["Hokuriku Shinkansen", end, 5]]);
      expect([r.minutes, r.fareJpy], `${a} → ${b}`).toEqual([147, 14600]);
    }
  });

  it.each([["kyoto-city", "kyoto", 7720], ["osaka-city", "osaka", 9410]])("%s → Kanazawa: the Thunderbird, changing at Tsuruga, at the through fare", (_city, from, fare) => {
    for (const [a, b] of [[from, "kanazawa"], ["kanazawa", from]]) {
      const r = route(g, a, b)!;
      expect(r.legs.map((l) => l.line).sort()).toEqual(["Hokuriku Shinkansen", "Thunderbird"]);
      expect(r.fareJpy).toBe(fare);
      expect(r.minutes).toBeGreaterThanOrEqual(101); // 1 h 41 at the very fastest
    }
  });

  it("leaves Kyoto – Osaka and Tokyo – Kyoto as they were", () => {
    for (const [a, b] of [["kyoto", "osaka"], ["tokyo", "kyoto"], ["tokyo", "shin-osaka"]])
      expect(route(g, a, b)!.legs.some((l) => /Thunderbird|Hokuriku/.test(l.line))).toBe(false);
  });
});

describe("the loop bus", () => {
  it("costs ¥220 however many stops, and runs each way round", () => {
    const out = route(g, "kanazawa", "hashibacho")!;
    expect(out.legs.map((l) => l.line)).toEqual(["Kanazawa Loop Bus · Right Loop"]);
    expect([out.minutes, out.fareJpy]).toEqual([13, 220]);
    const left = route(g, "kanazawa", "hirokoji")!;
    expect(left.legs.map((l) => l.line)).toEqual(["Kanazawa Loop Bus · Left Loop"]);
    expect([left.minutes, left.fareJpy]).toEqual([15, 220]);
  });

  // Codex review, Dec 2026: a bus calls at Musashigatsuji going out and again
  // coming back, so one stop for both let a ride skip the station between.
  it.each([["hashibacho", "minami-cho"], ["minami-cho", "hashibacho"], ["hirokoji", "korinbo"], ["hashibacho", "korinbo"]])("never rides through the end of the line: %s → %s", (a, b) => {
    const r = route(g, a, b)!;
    const buses = r.legs.filter((l) => l.mode === "bus");
    // On one bus, only the stops it calls at in order, station to station.
    const order: Record<string, string[]> = {
      "Kanazawa Loop Bus · Right Loop": ["kanazawa", "musashigatsuji", "hashibacho", "kenrokuen-shita", "hirosaka", "korinbo", "minami-cho", "musashigatsuji-back", "kanazawa-bus"],
      "Kanazawa Loop Bus · Left Loop": ["kanazawa", "musashigatsuji", "minami-cho", "korinbo", "hirokoji", "honda-machi", "hirosaka", "kenrokuen-shita", "hashibacho", "musashigatsuji-back", "kanazawa-bus"],
    };
    for (const l of buses) expect(order[l.line].indexOf(l.from.id), `${l.from.id} → ${l.to.id}`).toBeLessThan(order[l.line].indexOf(l.to.id));
  });

  it("takes Hashibacho to Minami-cho the long way round, not in 4 minutes", () => {
    expect(route(g, "hashibacho", "minami-cho")!.minutes).toBeGreaterThanOrEqual(10);
  });

  it("gets back to the station from the sights on one bus", () => {
    for (const a of ["hashibacho", "kenrokuen-shita", "korinbo"]) expect(route(g, a, "kanazawa")!.legs.filter((l) => l.mode === "bus"), a).toHaveLength(1);
  });

  it("reaches Kenrokuen in 18 minutes and the Suzuki Museum in 19", () => {
    expect(route(g, "kanazawa", "kenrokuen-shita")!.minutes).toBe(18);
    expect(route(g, "kanazawa", "honda-machi")!.minutes).toBe(19);
  });
});
