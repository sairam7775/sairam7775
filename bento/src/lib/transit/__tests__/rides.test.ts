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
    // 20 connected pairs spread over the sorted seed ids.
    const ids = stations.map((s) => s.id).sort();
    let checked = 0;
    for (let i = 0; checked < 20 && i < ids.length; i++) {
      const a = ids[(i * 37) % ids.length];
      const b = ids[(i * 37 + Math.floor(ids.length / 2) + 7 * i) % ids.length];
      const r = route(g, a, b);
      if (!r || a === b) continue;
      // Rides keep their own fares; a through fare over two trains comes off
      // the route's fare as a saving (Route.twoTrainFares).
      const saved = (r.twoTrainFares ?? []).reduce((s, x) => s + x.savingJpy, 0);
      const sum = ridesOf(r).reduce((s, x) => s + x.fareJpy, 0);
      expect(sum - saved, `${a} → ${b}`).toBe(r.fareJpy);
      checked++;
    }
    expect(checked).toBe(20);
  });

  // The Toyoko Limited Express keeps one line name onto the Minatomirai
  // Line (seed/kanagawa.ts): one leg, one train, but two operators and two
  // fares. Tokyu has no fare table, so its part is unpriced.
  it.each([
    ["motomachi-chukagai", "shibuya", ["minatomirai", "tokyu"]],
    ["shibuya", "motomachi-chukagai", ["tokyu", "minatomirai"]],
  ])("splits a through train into one ride per operator: %s → %s", (from, to, operators) => {
    const r = route(g, from, to)!;
    const rides = ridesOf(r);
    expect(rides.map((x) => x.operator)).toEqual(operators);
    expect(rides.every((x) => x.line === rides[0].line)).toBe(true);
    expect(rides[0].fromStationId).toBe(from);
    expect(rides[1].toStationId).toBe(to);
    expect(rides[0].toStationId).toBe("yokohama");
    expect(rides[1].fromStationId).toBe("yokohama");
    const tokyu = rides.find((x) => x.operator === "tokyu")!;
    const mm = rides.find((x) => x.operator === "minatomirai")!;
    expect(tokyu).toMatchObject({ unpriced: true, fareJpy: 0, fareExact: false });
    expect(mm.unpriced).toBe(false);
    expect(mm.fareJpy).toBeGreaterThan(0);
    expect(tokyu.fareRun).not.toBe(mm.fareRun);
    expect(rides.reduce((s, x) => s + x.fareJpy, 0)).toBe(r.fareJpy);
    expect(r.unpricedRides).toBe(1);
  });

  it("marks a ride on an operator with no fare table unpriced: Shinjuku → Shimokitazawa", () => {
    const r = route(g, "shinjuku", "shimokitazawa")!;
    const rides = ridesOf(r);
    expect(rides).toHaveLength(1);
    expect(rides[0]).toMatchObject({ operator: "odakyu", unpriced: true, fareExact: false, fareJpy: 0 });
    expect(rides[0].fareRun).not.toBeNull();
  });

  it("leaves walks out", () => {
    // Ueno → Roppongi: Yamanote, a walk between stations, then the Hibiya Line.
    const r = route(g, "ueno", "roppongi")!;
    expect(r.legs.some((l) => l.mode === "walk")).toBe(true);
    expect(ridesOf(r).map((x) => x.line)).toEqual(r.legs.filter((l) => l.mode !== "walk").map((l) => l.line));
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
