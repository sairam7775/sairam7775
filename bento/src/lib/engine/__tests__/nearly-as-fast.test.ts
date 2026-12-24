import { expect, it } from "vitest";
import { CITY_HUBS, fastestBetweenCities, routeBetweenCities } from "../route";
import { buildGraph } from "@/lib/transit/graph";
import { edges, stations } from "@/lib/transit/seed";
import { WHOLE_NETWORK_MS } from "@/lib/transit/__tests__/whole-network";

/** Every journey between two cities where Bento goes the much cheaper way by
 *  itself, nearly as fast as the fastest. The seeds' own "changes no journey"
 *  tests compare the fastest ways only, so this is where a new city that
 *  changes one of these shows. None yet:
 *  Kyoto to Nagano by the Shinano will be the first. Read each journey
 *  before listing it here. */
it("goes the much cheaper way by itself on these journeys only", () => {
  const g = buildGraph(stations, edges);
  const cities = Object.keys(CITY_HUBS);
  const out: string[] = [];
  for (const a of cities) for (const b of cities) {
    if (a === b) continue;
    const fast = fastestBetweenCities(a, b, g), taken = routeBetweenCities(a, b, g);
    if (fast && taken && taken.fareJpy !== fast.fareJpy) out.push(`${a} > ${b}: ${taken.minutes} min ¥${taken.fareJpy}, not ${fast.minutes} min ¥${fast.fareJpy}`);
  }
  expect(out).toEqual([]);
}, WHOLE_NETWORK_MS);
