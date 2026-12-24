import { expect, it } from "vitest";
import { CITY_HUBS, fastestBetweenCities, routeBetweenCities } from "../route";
import { buildGraph } from "@/lib/transit/graph";
import { edges, stations } from "@/lib/transit/seed";
import { WHOLE_NETWORK_MS } from "@/lib/transit/__tests__/whole-network";

/** Every journey between two cities where Bento goes the much cheaper way by
 *  itself, nearly as fast as the fastest. The seeds' own "changes no journey"
 *  tests compare the fastest ways only, so this is where a new city that
 *  changes one of these shows. So
 *  far all are Nagano's, by Nagoya and the Shinano instead of Tokyo and the
 *  Kagayaki, or for Osaka instead of the Thunderbird and Kanazawa. Read each journey before listing it here. */
it("goes the much cheaper way by itself on these journeys only", () => {
  const g = buildGraph(stations, edges);
  const cities = Object.keys(CITY_HUBS);
  const out: string[] = [];
  for (const a of cities) for (const b of cities) {
    if (a === b) continue;
    const fast = fastestBetweenCities(a, b, g), taken = routeBetweenCities(a, b, g);
    if (fast && taken && taken.fareJpy !== fast.fareJpy) out.push(`${a} > ${b}: ${taken.minutes} min ¥${taken.fareJpy}, not ${fast.minutes} min ¥${fast.fareJpy}`);
  }
  expect(out).toEqual([
    "kyoto-city > nagano-city: 222 min ¥11840, not 219 min ¥21770",
    "osaka-city > nagano-city: 248 min ¥12690, not 240 min ¥18580",
    "nara-city > nagano-city: 262 min ¥13120, not 259 min ¥23050",
    "hiroshima-city > nagano-city: 323 min ¥18890, not 315 min ¥26830",
    "himeji > nagano-city: 268 min ¥14470, not 262 min ¥23850",
    "miyajima > nagano-city: 369 min ¥19420, not 361 min ¥27360",
    "koyasan > nagano-city: 389 min ¥14680, not 387 min ¥24500",
    "kobe > nagano-city: 255 min ¥14130, not 252 min ¥23080",
    "okayama-city > nagano-city: 292 min ¥17750, not 282 min ¥25050",
    "kurashiki > nagano-city: 314 min ¥18080, not 304 min ¥25380",
    "naoshima > nagano-city: 379 min ¥18710, not 369 min ¥26010",
    "takamatsu > nagano-city: 352 min ¥19410, not 342 min ¥26710",
    "onomichi > nagano-city: 338 min ¥20920, not 328 min ¥28220",
    "kinosaki-onsen > nagano-city: 378 min ¥17210, not 375 min ¥27140",
    "uji > nagano-city: 251 min ¥12080, not 248 min ¥22010",
    "nagano-city > kyoto-city: 224 min ¥11840, not 219 min ¥21770",
    "nagano-city > osaka-city: 250 min ¥12690, not 240 min ¥18580",
    "nagano-city > nara-city: 264 min ¥13120, not 259 min ¥23050",
    "nagano-city > hiroshima-city: 325 min ¥18890, not 315 min ¥26830",
    "nagano-city > himeji: 270 min ¥14470, not 262 min ¥23850",
    "nagano-city > miyajima: 371 min ¥19520, not 361 min ¥27460",
    "nagano-city > koyasan: 391 min ¥14680, not 387 min ¥24500",
    "nagano-city > kobe: 257 min ¥14130, not 252 min ¥23080",
    "nagano-city > okayama-city: 286 min ¥18110, not 282 min ¥25050",
    "nagano-city > kurashiki: 308 min ¥18440, not 304 min ¥25380",
    "nagano-city > naoshima: 373 min ¥19070, not 369 min ¥26010",
    "nagano-city > takamatsu: 346 min ¥19770, not 342 min ¥26710",
    "nagano-city > kinosaki-onsen: 373 min ¥17210, not 368 min ¥27140",
    "nagano-city > uji: 253 min ¥12080, not 248 min ¥22010",
  ]);
}, WHOLE_NETWORK_MS);
