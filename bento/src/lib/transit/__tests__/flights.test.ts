import { describe, expect, it } from "vitest";
import { AIRPORT_AFTER_MIN, AIRPORT_BEFORE_MIN, bothWays, buildGraph, route } from "../graph";
import { describeRoute } from "../describe";
import type { Edge, Station } from "../types";

// A small made-up network: a city station, its airport by train, two
// flights out of that airport, and a slow train the whole way. The figures
// are invented; only the rules are under test.
const st = (id: string, cityId: string | null = null): Station => ({ id, name: id.toUpperCase(), cityId, lines: [] });
const stations: Station[] = [
  st("city-a", "a"), st("air-a", "a"), st("air-b", "b"), st("city-b", "b"), st("air-c", "c"),
];
const flight = (from: string, to: string, minutes: number, fareJpy: number): Edge =>
  ({ from, to, line: `Flight · ${from}–${to}`, mode: "flight", operator: "air", minutes, fareJpy, note: "A typical fare; it changes with the date." });
const edges: Edge[] = [
  ...bothWays({ from: "city-a", to: "air-a", line: "Airport Rail", mode: "rail", operator: "rail-a", minutes: 20, fareJpy: 500 }),
  ...bothWays({ from: "air-b", to: "city-b", line: "Airport Bus", mode: "bus", operator: "bus-b", minutes: 30, km: 15 }),
  flight("air-a", "air-b", 90, 15000),
  flight("air-b", "air-c", 60, 9000),
  ...bothWays({ from: "city-a", to: "city-b", line: "Slow Train", mode: "rail", operator: "rail-a", minutes: 600, fareJpy: 20000 }),
];
const g = buildGraph(stations, edges);

describe("flights", () => {
  it("adds the airport time before ranking, so the route's minutes include it", () => {
    const r = route(g, "air-a", "air-b")!;
    expect(r.legs.map((l) => l.mode)).toEqual(["flight"]);
    expect(r.minutes).toBe(90 + AIRPORT_BEFORE_MIN + AIRPORT_AFTER_MIN);
    expect(r.legs[0].minutes).toBe(90);
    expect(r.legs[0].airportMinutes).toBe(AIRPORT_BEFORE_MIN + AIRPORT_AFTER_MIN);
  });

  it("charges no change penalty on top of the airport time", () => {
    const r = route(g, "city-a", "city-b")!;
    expect(r.legs.map((l) => l.line)).toEqual(["Airport Rail", "Flight · air-a–air-b", "Airport Bus"]);
    expect(r.minutes).toBe(20 + 90 + 30 + AIRPORT_BEFORE_MIN + AIRPORT_AFTER_MIN);
  });

  it("takes the train when the airport time makes flying slower", () => {
    const slow = buildGraph(stations, [
      ...bothWays({ from: "city-a", to: "air-a", line: "Airport Rail", mode: "rail", operator: "rail-a", minutes: 20, fareJpy: 500 }),
      ...bothWays({ from: "air-b", to: "city-b", line: "Airport Bus", mode: "bus", operator: "bus-b", minutes: 30, km: 15 }),
      flight("air-a", "air-b", 50, 15000),
      ...bothWays({ from: "city-a", to: "city-b", line: "Fast Train", mode: "rail", operator: "rail-a", minutes: 170, fareJpy: 20000 }),
    ]);
    // Flying: 20 + 50 + 30 + 80 = 180 minutes, more than the train's 170.
    expect(route(slow, "city-a", "city-b")!.legs.map((l) => l.line)).toEqual(["Fast Train"]);
  });

  it("never joins two flights", () => {
    // Flying a to b and changing planes would take 90 + 60 + 160 minutes;
    // the only way allowed is the slow train to b and one flight from there.
    const r = route(g, "city-a", "air-c")!;
    expect(r.legs.filter((l) => l.mode === "flight").map((l) => l.line)).toEqual(["Flight · air-b–air-c"]);
    expect(r.legs.map((l) => l.line)).toContain("Slow Train");
    const noTrain = buildGraph(stations, edges.filter((e) => e.line !== "Slow Train"));
    expect(route(noTrain, "air-a", "air-c")).toBeNull();
  });

  it("prices a flight at its typical fare, as an estimate, not as unpriced", () => {
    const r = route(g, "air-a", "air-b")!;
    expect(r.fareJpy).toBe(15000);
    expect(r.fareKind).toBe("estimate");
    expect(r.unpricedRides ?? 0).toBe(0);
    expect(r.legs[0].fareExact).toBe(false);
    expect(r.legs[0].rides[0].fareExact).toBe(false);
    expect(r.legs[0].unpriced).toBe(false);
  });

  it("keeps the other legs' own kinds of fare beside a flight", () => {
    // Exact rail fare, flight estimate, unpriced bus (no band table for bus-b).
    const r = route(g, "city-a", "city-b")!;
    expect(r.fareKind).toBe("estimate");
    expect(r.legs[0].fareExact).toBe(true);
    expect(r.legs[1].fareExact).toBe(false);
    expect(r.fareJpy).toBe(500 + 15000);
    expect(r.unpricedRides).toBe(1);
  });

  it("finds the way without flying when flights are left out", () => {
    const r = route(g, "city-a", "city-b", { avoidModes: new Set(["flight"]) })!;
    expect(r.legs.map((l) => l.line)).toEqual(["Slow Train"]);
  });

  it("finds the best way with a flight even when the train wins the ordinary search", () => {
    const slow = buildGraph(stations, [
      ...bothWays({ from: "city-a", to: "air-a", line: "Airport Rail", mode: "rail", operator: "rail-a", minutes: 20, fareJpy: 500 }),
      ...bothWays({ from: "air-b", to: "city-b", line: "Airport Bus", mode: "bus", operator: "bus-b", minutes: 30, km: 15 }),
      flight("air-a", "air-b", 50, 15000),
      ...bothWays({ from: "city-a", to: "city-b", line: "Fast Train", mode: "rail", operator: "rail-a", minutes: 170, fareJpy: 20000 }),
    ]);
    const r = route(slow, "city-a", "city-b", { requireFlight: true })!;
    expect(r.legs.map((l) => l.mode)).toEqual(["rail", "flight", "bus"]);
    expect(r.minutes).toBe(180);
    expect(route(slow, "city-a", "city-a", { requireFlight: true })).toBeNull();
    expect(route(buildGraph(stations, edges.filter((e) => e.mode !== "flight")), "city-a", "city-b", { requireFlight: true })).toBeNull();
  });

  it("never offers a detour through the destination as the flying way", () => {
    // A to B by train, B to C by air, C back to B by train: not a flight to B.
    const loop = buildGraph(stations, [
      { from: "city-a", to: "city-b", line: "Train AB", mode: "rail", operator: "rail-a", minutes: 60, fareJpy: 1000 },
      flight("city-b", "air-c", 50, 9000),
      { from: "air-c", to: "city-b", line: "Train CB", mode: "rail", operator: "rail-a", minutes: 30, fareJpy: 800 },
    ]);
    expect(route(loop, "city-a", "city-b", { requireFlight: true })).toBeNull();
  });

  it("marks the ground legs' own fares beside a flight, not the route's estimate", () => {
    const d = describeRoute(route(g, "city-a", "air-b")!);
    expect(d.lines[0]).toContain("¥500");
    expect(d.lines[0]).not.toContain("~¥500");
    expect(d.lines[1]).toContain("~¥15,000");
    expect(d.summary).toContain("~¥15,500");
  });

  it("keeps each ground leg's own fare mark on a flying route, past an estimated leg too", () => {
    // On to city-b by the airport bus, which has no fare table.
    const r = route(g, "city-a", "city-b", { requireFlight: true })!;
    expect(r.legs.map((l) => l.mode)).toEqual(["rail", "flight", "bus"]);
    const d = describeRoute(r);
    expect(d.lines[0]).toContain("¥500");
    expect(d.lines[0]).not.toContain("~¥500");
  });

  it("describes a flight with its flight time and the airport time apart", () => {
    const d = describeRoute(route(g, "air-a", "air-b")!);
    expect(d.lines[0]).toContain("1h 30m flight");
    expect(d.lines[0]).toContain("about 1h 20m at the airports");
    expect(d.lines[0]).toContain("~¥15,000");
    expect(d.lines[0]).not.toMatch(/nonstop|stop/);
  });
});
