import { describe, expect, it } from "vitest";
import { buildGraph, route } from "../graph";
import { edges, networks, stations } from "../seed";
import * as sgo from "../seed/shirakawa-go";
import { hubFor, routeBetweenCities } from "@/lib/engine/route";

const g = buildGraph(stations, edges);

describe("shirakawa-go.ts", () => {
  it("is registered, shares no station id, and lands at the bus terminal", () => {
    expect(networks.map((n) => n.file)).toContain("shirakawa-go.ts");
    const others = new Set(networks.filter((n) => n.file !== "shirakawa-go.ts").flatMap((n) => n.stations.map((s) => s.id)));
    expect(sgo.stations.filter((s) => others.has(s.id))).toEqual([]);
    expect(hubFor("shirakawa-go", g)).toBe("shirakawa-go");
  });

  it("Kanazawa → Shirakawa-go and back: the bus, at its exact fare, with the note to book", () => {
    for (const [a, b] of [["kanazawa", "shirakawa-go"], ["shirakawa-go", "kanazawa"]]) {
      const r = routeBetweenCities(a, b, g)!;
      expect(r.legs.map((l) => [l.mode, l.line])).toEqual([["bus", "Shirakawa-go Highway Bus"]]);
      expect([r.minutes, r.fareJpy, r.fareKind]).toEqual([85, 2900, "exact"]);
      expect(r.legs[0].notes.join(" ")).toMatch(/book both ways/);
    }
  });

  it.each(["tokyo-city", "kyoto-city", "osaka-city"])("reaches it from %s by way of Kanazawa", (from) => {
    const r = routeBetweenCities(from, "shirakawa-go", g)!;
    expect(r.legs.at(-1)!.from.id).toBe("kanazawa");
  });

  it("is never on the way anywhere else", () => {
    expect(route(g, "tokyo", "kanazawa")!.legs).toHaveLength(1);
  });
});
