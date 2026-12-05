/** Each train ride of a route, with its operator and the fare run it was
 *  priced in: what a rail-pass check needs to know which rides a pass
 *  covers and what they would cost without one. */
import { describe, expect, it } from "vitest";
import { cityLeg } from "@/lib/engine/route";
import { travelFromGraph } from "@/lib/engine/travel";
import type { PlaceInput } from "@/lib/engine/types";
import { buildGraph, ridesOf, route } from "../graph";
import { edges, stations } from "../seed";

const g = buildGraph(stations, edges);

describe("ridesOf", () => {
  it("gives an explicit-fare Shinkansen ride its own exact fare: Tokyo → Kyoto", () => {
    const r = route(g, "tokyo", "kyoto")!;
    const rides = ridesOf(r);
    expect(rides).toHaveLength(1);
    expect(rides[0].line).toContain("Nozomi");
    expect(rides[0]).toMatchObject({
      operator: "jr-central",
      fromStationId: "tokyo",
      toStationId: "kyoto",
      fareJpy: 13320,
      fareExact: true,
      fareRun: null,
      unpriced: false,
    });
  });

  it("puts two JR East rides priced as one band fare in one run: Kanda → Kinshicho", () => {
    const r = route(g, "kanda", "kinshicho")!;
    const rides = ridesOf(r);
    expect(rides.map((x) => [x.operator, x.line])).toEqual([
      ["jr-east", "JR Yamanote Line"],
      ["jr-east", "JR Chuo-Sobu Line · Local"],
    ]);
    expect(rides[0].fareRun).not.toBeNull();
    expect(rides[1].fareRun).toBe(rides[0].fareRun);
    expect(rides.map((x) => x.fareJpy)).toEqual([r.fareJpy, 0]);
    expect(rides[0].fareJpy).toBeGreaterThan(0);
    expect(rides.every((x) => !x.fareExact && !x.unpriced)).toBe(true);
    expect(rides[0].toStationId).toBe(rides[1].fromStationId);
  });

  it("gives each operator's run its own id and fare: Shinjuku → Toyosu, Toei then Metro", () => {
    const rides = ridesOf(route(g, "shinjuku", "toyosu")!);
    expect(rides.map((x) => x.operator)).toEqual(["toei-subway", "tokyo-metro"]);
    expect(rides[0].fareRun).not.toBeNull();
    expect(rides[1].fareRun).not.toBeNull();
    expect(rides[1].fareRun).not.toBe(rides[0].fareRun);
    expect(rides.every((x) => x.fareJpy > 0 && !x.fareExact)).toBe(true);
  });

  it("keeps an exact-fare ride out of the band run before it: Kanda → Kyoto", () => {
    const rides = ridesOf(route(g, "kanda", "kyoto")!);
    expect(rides.map((x) => [x.operator, x.fareExact, x.fareRun === null])).toEqual([
      ["jr-east", false, false],
      ["jr-central", true, true],
    ]);
    expect(rides[1].fareJpy).toBe(13320);
  });

  it("adds up to the route's fare", () => {
    const ids = stations.map((s) => s.id).sort();
    const step = Math.floor(ids.length / 20);
    for (let i = 0; i < 20; i++) {
      const a = ids[i * step];
      const b = ids[(i * step + Math.floor(ids.length / 2) + 7 * i) % ids.length];
      const r = route(g, a, b);
      if (!r) continue;
      const sum = ridesOf(r).reduce((s, x) => s + x.fareJpy, 0);
      expect(sum, `${a} → ${b}`).toBe(r.fareJpy);
    }
  });

  it("marks a ride on an operator with no fare table unpriced: Shinjuku → Shimokitazawa", () => {
    const r = route(g, "shinjuku", "shimokitazawa")!;
    const rides = ridesOf(r);
    expect(rides).toHaveLength(1);
    expect(rides[0]).toMatchObject({ operator: "odakyu", unpriced: true, fareExact: false, fareJpy: 0 });
    expect(rides[0].fareRun).not.toBeNull();
  });

  it("leaves walks out", () => {
    const r = route(g, "kanda", "kinshicho")!;
    expect(ridesOf(r)).toHaveLength(r.legs.filter((l) => l.mode !== "walk").length);
    expect(ridesOf(route(g, "tokyo", "tokyo")!)).toEqual([]);
  });
});

describe("rides on the engine's legs", () => {
  const place = (id: string, station: string) => ({ id, nearestStation: station, stationWalkMin: 5 }) as unknown as PlaceInput;

  it("a day's hop carries its route's rides", () => {
    const leg = travelFromGraph(g)(place("p", "kanda"), place("q", "kinshicho"))!;
    expect(leg.rides).toEqual(ridesOf(route(g, "kanda", "kinshicho", { fewerChangesSlackMin: 0 })!));
    expect(leg.rides).toHaveLength(2);
  });

  it("a walk between two places by one station has no rides", () => {
    const leg = travelFromGraph(g)(place("p", "kanda"), place("q", "kanda"))!;
    expect(leg.mode).toBe("walk");
    expect(leg.rides).toEqual([]);
  });

  it("a city-to-city leg carries its rides, and none are claimed when there is no route", () => {
    const leg = cityLeg("tokyo-city", "kyoto-city", "kyoto-city", g, new Map());
    expect(leg.rides).toEqual(ridesOf(route(g, "tokyo", "kyoto")!));
    const none = cityLeg("tokyo-city", "nowhere", null, g, new Map());
    expect(none.minutes).toBeNull();
    expect(none.rides).toBeUndefined();
  });
});
