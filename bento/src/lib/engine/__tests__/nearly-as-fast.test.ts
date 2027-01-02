import { expect, it } from "vitest";
import { CITY_HUBS, fastestBetweenCities, routeBetweenCities } from "../route";
import { buildGraph } from "@/lib/transit/graph";
import { edges, stations } from "@/lib/transit/seed";

/** Its own limit, above WHOLE_NETWORK_MS: it asks for both the fastest and
 *  the cheaper way for every ordered pair of cities, about three times the
 *  work of a "changes no journey" test, and it can't be narrowed to one
 *  seed's pairs, because it checks the whole catalogue, not a change. On CI
 *  it took 121 seconds on main and 190 on the branch adding Kawagoe (the new
 *  city adds about a tenth of the pairs, and runners vary), past the old 180.
 *  300 leaves real headroom; the lasting fix is a cheaper search. */
const ALL_PAIRS_BOTH_WAYS_MS = 300_000;

/** Every journey between two cities where Bento goes the much cheaper way by
 *  itself, nearly as fast as the fastest. The seeds' own "changes no journey"
 *  tests compare the fastest ways only, so this is where a new city that
 *  changes one of these shows. So
 *  far all are Nagano's, by Nagoya and the Shinano instead of Tokyo and the
 *  Kagayaki, or for Osaka instead of the Thunderbird and Kanazawa;
 *  Yudanaka's, each its Nagano journey and the private train on; and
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
    "kyoto-city > yudanaka: 282 min ¥13380, not 279 min ¥23530",
    "osaka-city > nagano-city: 248 min ¥12690, not 243 min ¥18580",
    "osaka-city > yudanaka: 308 min ¥14450, not 303 min ¥20340",
    "nara-city > nagano-city: 262 min ¥12900, not 259 min ¥23050",
    "nara-city > yudanaka: 322 min ¥14660, not 319 min ¥24810",
    "hiroshima-city > nagano-city: 323 min ¥18450, not 315 min ¥26830",
    "hiroshima-city > yudanaka: 383 min ¥20210, not 375 min ¥28590",
    "himeji > nagano-city: 268 min ¥14470, not 262 min ¥23850",
    "himeji > yudanaka: 328 min ¥16230, not 322 min ¥25610",
    "miyajima > nagano-city: 369 min ¥18980, not 361 min ¥27360",
    "miyajima > yudanaka: 429 min ¥20740, not 421 min ¥29120",
    "kanazawa > ise: 260 min ¥11790, not 254 min ¥15970",
    "koyasan > nagano-city: 389 min ¥14680, not 387 min ¥24500",
    "koyasan > yudanaka: 449 min ¥16440, not 447 min ¥26260",
    "kobe > nagano-city: 255 min ¥13800, not 252 min ¥23080",
    "kobe > yudanaka: 315 min ¥15560, not 312 min ¥24840",
    "fukuoka-city > nagano-city: 384 min ¥22190, not 382 min ¥30670",
    "fukuoka-city > yudanaka: 444 min ¥23950, not 442 min ¥32430",
    "dazaifu > nagano-city: 430 min ¥22880, not 428 min ¥31360",
    "dazaifu > yudanaka: 490 min ¥24640, not 488 min ¥33120",
    "kinosaki-onsen > ise: 288 min ¥9440, not 282 min ¥13620",
    "kinosaki-onsen > nagano-city: 378 min ¥16990, not 375 min ¥27140",
    "kinosaki-onsen > yudanaka: 438 min ¥18750, not 435 min ¥28900",
    "uji > ise: 161 min ¥4310, not 155 min ¥8490",
    "uji > nagano-city: 251 min ¥11860, not 248 min ¥22010",
    "uji > yudanaka: 311 min ¥13620, not 308 min ¥23770",
    "ise > kyoto-city: 131 min ¥4070, not 124 min ¥8250",
    "ise > kanazawa: 259 min ¥11790, not 252 min ¥15970",
    "ise > kinosaki-onsen: 280 min ¥9440, not 273 min ¥13620",
    "ise > uji: 160 min ¥4310, not 153 min ¥8490",
    "nagano-city > kyoto-city: 224 min ¥11620, not 219 min ¥21770",
    "nagano-city > osaka-city: 250 min ¥12690, not 243 min ¥18580",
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
    "yudanaka > kyoto-city: 285 min ¥13380, not 280 min ¥23530",
    "yudanaka > osaka-city: 311 min ¥14450, not 304 min ¥20340",
    "yudanaka > nara-city: 325 min ¥14660, not 320 min ¥24810",
    "yudanaka > hiroshima-city: 386 min ¥20210, not 376 min ¥28590",
    "yudanaka > himeji: 331 min ¥16230, not 323 min ¥25610",
    "yudanaka > miyajima: 432 min ¥20840, not 422 min ¥29220",
    "yudanaka > koyasan: 452 min ¥16440, not 448 min ¥26260",
    "yudanaka > kobe: 318 min ¥15560, not 313 min ¥24840",
    "yudanaka > fukuoka-city: 447 min ¥23950, not 443 min ¥32430",
    "yudanaka > dazaifu: 493 min ¥24640, not 489 min ¥33120",
    "yudanaka > okayama-city: 344 min ¥18210, not 343 min ¥26810",
    "yudanaka > kurashiki: 366 min ¥18540, not 365 min ¥27140",
    "yudanaka > naoshima: 431 min ¥19170, not 430 min ¥27770",
    "yudanaka > takamatsu: 404 min ¥19870, not 403 min ¥28470",
    "yudanaka > matsuyama: 517 min ¥25030, not 516 min ¥33630",
    "yudanaka > onomichi: 390 min ¥21380, not 389 min ¥29980",
    "yudanaka > kinosaki-onsen: 434 min ¥18750, not 429 min ¥28900",
    "yudanaka > uji: 314 min ¥13620, not 309 min ¥23770",
  ]);
}, ALL_PAIRS_BOTH_WAYS_MS);
