/** Matsumoto, Narai and the Kiso Valley for the scenarios about train times
 *  past the dates they are published for: every seeded train, and the
 *  drafted places of those cities, taken as checked. */
import { buildGraph } from "@/lib/transit/graph";
import { edges, stations } from "@/lib/transit/seed";
import { allPlaces } from "@/lib/places/seed";
import type { WiderWorld } from "../store.memory";

const cities: WiderWorld["cities"] = [
  { id: "matsumoto", name: "Matsumoto", tier: "deep" },
  { id: "narai", name: "Narai", tier: "deep" },
  { id: "kiso-valley", name: "Kiso Valley", tier: "deep" },
];

export const kiso: WiderWorld = {
  cities,
  graph: buildGraph(stations, edges),
  places: Object.fromEntries(cities.map((c) => [c.id, allPlaces.filter((p) => p.city === c.id)])),
};
