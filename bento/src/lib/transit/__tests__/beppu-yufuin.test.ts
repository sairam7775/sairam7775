import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as seed from "../seed/beppu-yufuin";
import { CITY_HUBS, fastestBetweenCities, hubFor, routeBetweenCities } from "@/lib/engine/route";
import { beppuYufuin } from "@/lib/places/seed/beppu-yufuin";
import { WHOLE_NETWORK_MS } from "./whole-network";

const g = buildGraph(stations, edges);
const before = networks.filter((n) => n.file !== "beppu-yufuin.ts");
const old = buildGraph(before.flatMap((n) => n.stations), before.flatMap((n) => n.edges));

describe("beppu-yufuin.ts", () => {
  it("is registered, shares no station id, and is all in Beppu or Yufuin", () => {
    expect(networks.map((n) => n.file)).toContain("beppu-yufuin.ts");
    const others = new Set(before.flatMap((n) => n.stations.map((s) => s.id)));
    expect(seed.stations.filter((s) => others.has(s.id))).toEqual([]);
    expect(seed.stations.every((s) => s.cityId === "beppu" || s.cityId === "yufuin")).toBe(true);
    expect([hubFor("beppu", g), hubFor("yufuin", g)]).toEqual(["beppu", "yufuin"]);
  });

  it.each([
    ["beppu", 6380, 125, "Sonic"],
    ["yufuin", 6130, 135, "Yufuin no Mori"],
  ] as const)("Fukuoka ↔ %s: one train, ¥%i", (city, yen, minutes, line) => {
    for (const [a, b] of [["fukuoka-city", city], [city, "fukuoka-city"]]) {
      const r = routeBetweenCities(a, b, g)!;
      expect([r.fareJpy, r.fareKind, r.minutes, r.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([yen, "exact", minutes, [line]]);
    }
  });

  it("Beppu ↔ Yufuin: the bus, ¥1,100, 52 minutes, not two fares via the ropeway", () => {
    for (const [a, b] of [["beppu", "yufuin"], ["yufuin", "beppu"]]) {
      const r = routeBetweenCities(a, b, g)!;
      expect([r.fareJpy, r.minutes, r.legs.map((l) => l.mode)], `${a} → ${b}`).toEqual([1100, 52, ["bus"]]);
    }
  });

  it("the ropeway ↔ Yufuin: straight there on bus 36, ¥750, 30 minutes, not back through Beppu", () => {
    for (const [a, b] of [["beppu-ropeway", "yufuin"], ["yufuin", "beppu-ropeway"]]) {
      const r = route(g, a, b)!;
      expect([r.fareJpy, r.minutes, r.legs.length], `${a} → ${b}`).toEqual([750, 30, 1]);
    }
  });

  it.each([
    ["kannawa", 390, 17, 18],
    ["beppu-ropeway", 500, 22, 22],
    ["takasakiyama", 280, 10, 10],
  ] as const)("Beppu ↔ %s: ¥%i, %i minutes out and %i back", (stop, yen, out, back) => {
    expect([route(g, "beppu", stop)!.fareJpy, route(g, "beppu", stop)!.minutes]).toEqual([yen, out]);
    expect([route(g, stop, "beppu")!.fareJpy, route(g, stop, "beppu")!.minutes]).toEqual([yen, back]);
  });

  it("keeps the places' own closing days (operators' pages, read 13 December 2026)", () => {
    const by = (id: string) => beppuYufuin.find((p) => p.id === id)!;
    expect([by("yuf-tsukanoma").closedWeekdays, by("yuf-tsukanoma").closedYearly]).toEqual([[3, 4], ["12-31..01-01"]]);
    expect([by("bep-umitamago").closedYearly, by("bep-umitamago").hoursVary]).toEqual([["01-19..01-21"], true]);
    expect(by("bep-monkey-park").tip).toMatch(/Don't bring food into the park/);
    for (const id of ["bep-steam-cooking", "bep-takegawara"]) expect(by(id).tip, id).toMatch(/or the Thursday if that Wednesday is a public holiday/);
    expect(by("bep-steam-cooking").closes).toBe("19:00");
  });

  it("Yufuin has the 8 places a city needs to be planned, each at a seeded station or none", () => {
    const mine = beppuYufuin.filter((p) => p.city === "yufuin");
    expect(mine.length).toBeGreaterThanOrEqual(8);
    const ids = new Set(stations.map((s) => s.id));
    // Tsuka no Ma is up the hill with no station: the 45-minute fallback.
    for (const x of mine) if (x.station !== null) expect(ids.has(x.station!), x.id).toBe(true);
    const by = (id: string) => beppuYufuin.find((p) => p.id === id)!;
    expect([by("yuf-bussanji").cost, by("yuf-bussanji").walk, by("yuf-bussanji").opens, by("yuf-bussanji").closes]).toEqual([0, 25, "08:00", "17:00"]);
    expect([by("yuf-unagihime").cost, by("yuf-unagihime").walk]).toEqual([0, 15]);
    expect(by("yuf-unagihime").tip).toContain("typhoon");
    expect(by("yuf-ogo-cedar").tip).toContain("Natural Monument");
    // The walk first, then what makes it hard.
    expect(by("yuf-ogo-cedar").tip).toMatch(/^Free\. About 30 minutes on foot from the station, the last of it up a steep lane, with stone steps/);
    // Zazen is over by the hour the temple opens to visitors.
    expect(by("yuf-bussanji").tip).toMatch(/Zazen .*early.*before the temple opens to visitors.*call ahead/);
    expect([by("yuf-ogo-cedar").walk, by("yuf-ogo-cedar").skipIf]).toEqual([30, ["limited_mobility", "wheelchair", "step_free"]]);
  });

  it("changes no journey between two other cities", () => {
    const cities = Object.keys(CITY_HUBS).filter((id) => id !== "beppu" && id !== "yufuin");
    for (const a of cities) for (const b of cities) {
      if (a === b) continue;
      const now = fastestBetweenCities(a, b, g);
      const then = fastestBetweenCities(a, b, old);
      expect([now?.minutes, now?.fareJpy, now?.legs.map((l) => l.line)], `${a} → ${b}`).toEqual([then?.minutes, then?.fareJpy, then?.legs.map((l) => l.line)]);
    }
  }, WHOLE_NETWORK_MS);
});
