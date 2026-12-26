import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as fukuoka from "../seed/fukuoka";
import { fastestBetweenCities, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { MAINLAND, WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
// Dazaifu (at Tenjin), Nagasaki, Kumamoto, Kagoshima, Beppu and Yufuin, and Okayama (at Hakata, with Kurashiki, Naoshima, Takamatsu, Matsuyama and Onomichi beyond it) join Fukuoka, so they go too.
const JOINED = ["fukuoka.ts", "dazaifu.ts", "nagasaki.ts", "kumamoto.ts", "kagoshima.ts", "beppu-yufuin.ts", "okayama.ts", "kurashiki.ts", "naoshima.ts", "takamatsu.ts", "matsuyama.ts", "onomichi.ts", "sapporo.ts", "otaru.ts", "noboribetsu.ts", "lake-toya.ts", "asahikawa-furano.ts", "okinawa-flights.ts", "nagoya.ts"];
const before = networks.filter((n) => !JOINED.includes(n.file));
const old = buildGraph(before.flatMap((n) => n.stations), before.flatMap((n) => n.edges));

describe("fukuoka.ts", () => {
  it("is registered, shares no station id, and is all in Fukuoka", () => {
    expect(networks.map((n) => n.file)).toContain("fukuoka.ts");
    const others = new Set(networks.filter((n) => n.file !== "fukuoka.ts").flatMap((n) => n.stations.map((s) => s.id)));
    expect(fukuoka.stations.filter((s) => others.has(s.id))).toEqual([]);
    expect(fukuoka.stations.every((s) => s.cityId === "fukuoka-city")).toBe(true);
    expect(hubFor("fukuoka-city", g)).toBe("hakata");
  });

  it.each([
    ["hiroshima-city", 66, 8570],
    // From Osaka station: the short JR ride to Shin-Osaka on top (¥190), as
    // two tickets. One ticket is ¥14,750, but it would join a ride the Japan
    // Rail Pass covers with a Nozomi it doesn't (see transit.md).
    ["osaka-city", null, 14940],
    ["kyoto-city", 164, 15400],
    ["tokyo-city", 297, 22220],
  ] as const)("%s ↔ Fukuoka: the Nozomi at the unreserved fare", (city, minutes, yen) => {
    for (const [a, b] of [[city, "fukuoka-city"], ["fukuoka-city", city]]) {
      const r = routeBetweenCities(a, b, g)!;
      expect([r.fareJpy, r.fareKind, r.unpricedRides], `${a} → ${b}`).toEqual([yen, city === "osaka-city" ? "estimate" : "exact", 0]);
      expect(r.legs.some((l) => l.line.includes("Nozomi"))).toBe(true);
      if (minutes != null) expect(r.minutes, `${a} → ${b}`).toBe(minutes);
    }
  });

  it("Fukuoka Airport: 5 minutes to Hakata, ¥260; Tenjin, ¥260", () => {
    expect([route(g, "fukuoka-airport", "hakata")!.minutes, route(g, "fukuoka-airport", "hakata")!.fareJpy]).toEqual([5, 260]);
    expect(route(g, "fukuoka-airport", "tenjin")!.fareJpy).toBe(260);
    expect(route(g, "hakata", "tenjin")!.fareJpy).toBe(210);
    expect(route(g, "fukuoka-airport", "nishijin")!.fareJpy).toBe(300);
  });

  it("reaches every station from Hakata and back", () => {
    for (const s of fukuoka.stations) {
      expect(route(g, "hakata", s.id), s.id).not.toBeNull();
      expect(route(g, s.id, "hakata"), s.id).not.toBeNull();
    }
  });

  it("changes no journey between two other cities", () => {
    const cities = MAINLAND.filter((id) => !["fukuoka-city", "dazaifu", "nagasaki-city", "kumamoto-city", "kagoshima-city", "beppu", "yufuin", "okayama-city", "kurashiki", "naoshima", "takamatsu", "matsuyama", "onomichi", "sapporo", "otaru", "noboribetsu", "lake-toya", "asahikawa", "biei", "furano"].includes(id));
    expect(cities.length).toBeGreaterThanOrEqual(17);
    for (const a of cities) for (const b of cities) {
      if (a === b) continue;
      const now = fastestBetweenCities(a, b, g);
      const then = fastestBetweenCities(a, b, old);
      expect([now?.minutes, now?.fareJpy, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([then?.minutes, then?.fareJpy, then?.legs.map((l) => l.line)]);
    }
  }, WHOLE_NETWORK_MS);
});
