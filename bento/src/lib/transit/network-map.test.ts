import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { networks } from "./seed";
import { allPlaces } from "@/lib/places/seed";
import { buildNetworkMap } from "./network-map";

// A Windows checkout may turn the file's line endings into CRLF.
const committed = readFileSync(fileURLToPath(new URL("../../../../docs/bento/30-software/network-map.geojson", import.meta.url)), "utf8").replace(/\r\n/g, "\n");
type Feature = { geometry: { type: string; coordinates: number[] | number[][] }; properties: Record<string, unknown> };
const map = JSON.parse(committed) as { type: string; features: Feature[] };
const of = (kind: string) => map.features.filter((f) => f.properties.kind === kind);

describe("network-map.geojson", () => {
  it("is current: run `npm run map` after changing a transit or places seed", () => {
    expect(committed).toBe(buildNetworkMap(networks, allPlaces));
  });

  it("has every station, every place and each link once (not once per direction)", () => {
    expect(map.type).toBe("FeatureCollection");
    expect(of("station").length).toBe(networks.flatMap((n) => n.stations).length);
    expect(of("place").length).toBe(allPlaces.length);
    const pairs = new Set(networks.flatMap((n) => n.edges).map((e) => [[e.from, e.to].sort().join("|"), e.line].join("|")));
    expect(of("link").length).toBe(pairs.size);
  });

  it("puts longitude first, inside Japan", () => {
    const points = map.features.flatMap((f) => (f.geometry.type === "Point" ? [f.geometry.coordinates as number[]] : (f.geometry.coordinates as number[][])));
    for (const [lon, lat] of points) {
      expect(lon).toBeGreaterThan(122);
      expect(lon).toBeLessThan(154);
      expect(lat).toBeGreaterThan(20);
      expect(lat).toBeLessThan(46);
    }
  });

  it("draws each link between its two stations", () => {
    const at = new Map(of("station").map((f) => [f.properties.id, (f.geometry.coordinates as number[]).join(",")]));
    for (const f of of("link")) {
      const [a, b] = f.geometry.coordinates as number[][];
      expect([a.join(","), b.join(",")], String(f.properties.line)).toEqual([at.get(f.properties.from), at.get(f.properties.to)]);
    }
  });
});
