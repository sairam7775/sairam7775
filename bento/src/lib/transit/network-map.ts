/** The whole seeded network as one GeoJSON file, for looking at: every
 *  station, every place and each link once (a link's two directions are
 *  one line). `npm run map` writes it to
 *  docs/bento/30-software/network-map.geojson, which GitHub shows as a map;
 *  network-map.test.ts fails while the file is stale. Pure: seeds in, text
 *  out, one feature a line so a new city's diff reads line by line.
 *
 *  Styles use the simplestyle names GitHub's map reads (marker-color,
 *  stroke, stroke-width). Links are straight between their two stations,
 *  not along the track. */
import type { PlaceSeed } from "@/lib/places/seed/types";
import type { TransitNetwork } from "./seed";
import type { Edge, Station } from "./types";

const RED = "#d62828";
const INK = "#1d3557";
const STROKES: Record<string, [string, number]> = {
  shinkansen: [RED, 3],
  rail: [INK, 2],
  bus: ["#c27c0e", 2],
  ferry: ["#2a7fbf", 2],
  flight: ["#7a5fb0", 1],
  walk: ["#8a93a3", 1],
};

const at = (lon: number, lat: number) => [Math.round(lon * 1e5) / 1e5, Math.round(lat * 1e5) / 1e5];

function where(s: Station): number[] {
  if (s.lat == null || s.lon == null) throw new Error(`station ${s.id} has no position`);
  return at(s.lon, s.lat);
}

/** "shinkansen" for a Shinkansen line, else the edge's own mode. */
const linkKind = (e: Edge) => (e.mode === "rail" && /Shinkansen/.test(e.line) ? "shinkansen" : e.mode);

export function buildNetworkMap(networks: TransitNetwork[], places: PlaceSeed[]): string {
  const features: object[] = [];
  const stations = new Map<string, Station>();
  for (const n of networks) {
    for (const s of n.stations) {
      stations.set(s.id, s);
      features.push({ type: "Feature", geometry: { type: "Point", coordinates: where(s) },
        properties: { kind: "station", id: s.id, name: s.name, city: s.cityId ?? null, network: n.file,
          "marker-color": INK, "marker-size": "small", "marker-symbol": "rail" } });
    }
  }
  const seen = new Set<string>();
  for (const n of networks) {
    for (const e of n.edges) {
      const key = [[e.from, e.to].sort().join("|"), e.line].join("|");
      if (seen.has(key)) continue;
      seen.add(key);
      const a = stations.get(e.from), b = stations.get(e.to);
      if (!a || !b) throw new Error(`link ${e.from} → ${e.to} names an unknown station`);
      const [stroke, width] = STROKES[linkKind(e)] ?? [INK, 2];
      features.push({ type: "Feature", geometry: { type: "LineString", coordinates: [where(a), where(b)] },
        properties: { kind: "link", from: e.from, to: e.to, line: e.line, mode: e.mode, minutes: e.minutes,
          fare_jpy: e.fareJpy ?? null, network: n.file, stroke, "stroke-width": width, "stroke-opacity": 0.9 } });
    }
  }
  for (const p of places) {
    if (p.lat == null || p.lon == null) throw new Error(`place ${p.id} has no position`);
    features.push({ type: "Feature", geometry: { type: "Point", coordinates: at(p.lon, p.lat) },
      properties: { kind: "place", id: p.id, name: p.name, city: p.city, category: p.category, station: p.station ?? null,
        "marker-color": RED, "marker-size": "small" } });
  }
  return `{"type":"FeatureCollection","features":[\n${features.map((f) => JSON.stringify(f)).join(",\n")}\n]}\n`;
}
