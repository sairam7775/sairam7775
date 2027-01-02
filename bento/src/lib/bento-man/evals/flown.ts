/** Tokyo, Sapporo and Okinawa for the flight scenarios: every seeded train, boat and
 *  flight, and the drafted places of the cities they visit, taken as checked.
 *  Apart from store.memory.ts, which stays on the corridor. */
import { buildGraph } from "@/lib/transit/graph";
import { edges, stations } from "@/lib/transit/seed";
import { allPlaces } from "@/lib/places/seed";
import type { WiderWorld } from "../store.memory";

const cities: WiderWorld["cities"] = [
  { id: "tokyo-city", name: "Tokyo", tier: "deep" },
  { id: "sapporo", name: "Sapporo", tier: "deep" },
  { id: "naha", name: "Naha", tier: "deep" },
  { id: "ishigaki", name: "Ishigaki", tier: "deep" },
  { id: "taketomi", name: "Taketomi", tier: "outline" },
  { id: "miyakojima", name: "Miyakojima", tier: "deep" },
];

export const flown: WiderWorld = {
  cities,
  graph: buildGraph(stations, edges),
  places: Object.fromEntries(cities.map((c) => [c.id, allPlaces.filter((p) => p.city === c.id)])),
};

/** The same with Tokashiki, an island whose last boat no start from
 *  Sapporo reaches. Its own world, so no other scenario's state changes. */
const withTokashiki: WiderWorld["cities"] = [...cities, { id: "tokashiki", name: "Tokashiki", tier: "outline" }];
export const flownKerama: WiderWorld = {
  ...flown,
  cities: withTokashiki,
  places: Object.fromEntries(withTokashiki.map((c) => [c.id, allPlaces.filter((p) => p.city === c.id)])),
};
