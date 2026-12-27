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
 *  Kagayaki, or for Osaka instead of the Thunderbird and Kanazawa; and
 *  Ise's, from Kyoto by Kintetsu instead of the Nozomi and Nagoya. Read each journey before listing it here. */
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
    "kyoto-city > ise: 132 min ¥4070, not 126 min ¥8250",
    "kyoto-city > nagano-city: 222 min ¥11620, not 219 min ¥21770",
    "osaka-city > nagano-city: 248 min ¥12690, not 240 min ¥18580",
    "nara-city > nagano-city: 262 min ¥12900, not 259 min ¥23050",
    "hiroshima-city > nagano-city: 323 min ¥18450, not 315 min ¥26830",
    "himeji > nagano-city: 268 min ¥14470, not 262 min ¥23850",
    "miyajima > nagano-city: 369 min ¥18980, not 361 min ¥27360",
    "kanazawa > ise: 257 min ¥11790, not 251 min ¥15970",
    "koyasan > nagano-city: 389 min ¥14680, not 387 min ¥24500",
    "kobe > nagano-city: 255 min ¥13800, not 252 min ¥23080",
    "fukuoka-city > nagano-city: 384 min ¥22190, not 382 min ¥30670",
    "dazaifu > nagano-city: 430 min ¥22880, not 428 min ¥31360",
    "kinosaki-onsen > ise: 288 min ¥9440, not 282 min ¥13620",
    "kinosaki-onsen > nagano-city: 378 min ¥16990, not 375 min ¥27140",
    "uji > ise: 161 min ¥4310, not 155 min ¥8490",
    "uji > nagano-city: 251 min ¥11860, not 248 min ¥22010",
    "ise > kyoto-city: 131 min ¥4070, not 124 min ¥8250",
    "ise > kanazawa: 256 min ¥11790, not 249 min ¥15970",
    "ise > kinosaki-onsen: 280 min ¥9440, not 273 min ¥13620",
    "ise > uji: 160 min ¥4310, not 153 min ¥8490",
    "nagano-city > kyoto-city: 224 min ¥11620, not 219 min ¥21770",
    "nagano-city > osaka-city: 250 min ¥12690, not 240 min ¥18580",
    "nagano-city > nara-city: 264 min ¥12900, not 259 min ¥23050",
    "nagano-city > hiroshima-city: 325 min ¥18450, not 315 min ¥26830",
    "nagano-city > himeji: 270 min ¥14470, not 262 min ¥23850",
    "nagano-city > miyajima: 371 min ¥19080, not 361 min ¥27460",
    "nagano-city > koyasan: 391 min ¥14680, not 387 min ¥24500",
    "nagano-city > kobe: 257 min ¥13800, not 252 min ¥23080",
    "nagano-city > fukuoka-city: 386 min ¥22190, not 382 min ¥30670",
    "nagano-city > dazaifu: 432 min ¥22880, not 428 min ¥31360",
    "nagano-city > okayama-city: 283 min ¥16450, not 282 min ¥25050",
    "nagano-city > kurashiki: 305 min ¥16780, not 304 min ¥25380",
    "nagano-city > naoshima: 370 min ¥17410, not 369 min ¥26010",
    "nagano-city > takamatsu: 343 min ¥18110, not 342 min ¥26710",
    "nagano-city > matsuyama: 456 min ¥23270, not 455 min ¥31870",
    "nagano-city > onomichi: 329 min ¥19620, not 328 min ¥28220",
    "nagano-city > kinosaki-onsen: 373 min ¥16990, not 368 min ¥27140",
    "nagano-city > uji: 253 min ¥11860, not 248 min ¥22010",
  ]);
}, WHOLE_NETWORK_MS);
