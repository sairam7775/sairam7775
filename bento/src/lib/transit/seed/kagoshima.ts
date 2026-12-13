/** Kagoshima, hand-seeded: the Kyushu Shinkansen (Sakura) from Hakata and
 *  Kumamoto, the tram (line 2) from the station to Tenmonkan and the port,
 *  the city's ferry across to Sakurajima, and the JR local to Senganen.
 *
 *  Joined to the Fukuoka seed at Hakata and to the Kumamoto seed at Kumamoto.
 *
 *  Sources (read December 2026):
 *  - Shinkansen: Ekitan's section pages (ekitan.com/transit/shinkansen/
 *    section/sf-7930/st-7886 and sf-7886/st-7585), unreserved, the same on
 *    every train: Hakata – Kagoshima-Chuo ¥11,420 (fare ¥6,270, charge
 *    ¥5,150), Kumamoto – Kagoshima-Chuo ¥7,440 (fare ¥3,740, charge ¥3,700).
 *    Minutes are the usual Sakura's (101 and 62); a few faster ones take 93
 *    and 54, the Mizuho less; the Tsubame from Kumamoto 62 to 63. The
 *    Sakura, not the Mizuho: the Japan Rail Pass covers the Sakura.
 *    Operating km from ja.wikipedia (Hakata 288.9 km, Kumamoto 118.4 km
 *    along the line).
 *  - Tram: ¥200 a ride since 1 August 2026 (kotsu-city-kagoshima.jp, its
 *    fare page and the notice of 28 July 2026). Stop order from the bureau's
 *    stop list; minutes and km ESTIMATED from the map.
 *  - Sakurajima ferry: ¥250 each way (city.kagoshima.lg.jp, fare page of
 *    14 October 2026), about 15 minutes (kotsu-city-kagoshima.jp/
 *    sakurajima-tabi/), round the clock. The pier is about 5 minutes'
 *    walk from Suizokukan-guchi (japan-guide.com, e4601).
 *  - Senganen: JR Nippo Line, opened March 2025, ¥240, 8 minutes, one or two
 *    trains an hour (NAVITIME; japan-guide.com, e4602). km ESTIMATED.
 *  - Positions: OpenStreetMap (Nominatim); Senganen station APPROXIMATE,
 *    beside the garden.
 *
 *  Not here: the Mizuho, the Tsubame north of Kumamoto, the tram's other
 *  stops and line 1, the City View loop bus (to Shiroyama and round to
 *  Senganen), the Island View bus on Sakurajima (Yunohira has no station),
 *  the airport bus, the ferries to Yakushima. From anywhere but Hakata and
 *  Kumamoto the fare is two tickets, via one of them.
 *
 *  Every number here is a SEED VALUE. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";

const SAKURA = "Kyushu Shinkansen · Sakura";
/** From Kumamoto the Tsubame, calling everywhere, takes as long as the usual
 *  Sakura (62 to 63 minutes) for the same unreserved fare. Its own line name
 *  also means Hakata – Kagoshima-Chuo is never priced as two tickets via
 *  Kumamoto: a change there costs the transfer penalty, so the through edge
 *  wins (the Hakone ships' rule). */
const SAKURA_TSUBAME = "Kyushu Shinkansen · Sakura or Tsubame";
const TRAM = "Kagoshima tram · Line 2";
const NIPPO = "JR Nippo Line";
const FERRY = "Sakurajima Ferry";
const c = "kagoshima-city";

export const stations: Station[] = [
  { id: "kagoshima-chuo", name: "Kagoshima-Chuo", nameJa: "鹿児島中央", cityId: c, lat: 31.5837, lon: 130.5418, lines: [SAKURA, SAKURA_TSUBAME, NIPPO] },
  { id: "kagoshima-chuo-ekimae", name: "Kagoshima-Chuo-Ekimae (tram)", nameJa: "鹿児島中央駅前", cityId: c, lat: 31.5843, lon: 130.5428, lines: [TRAM] },
  { id: "tenmonkan-dori", name: "Tenmonkan-dori", nameJa: "天文館通", cityId: c, lat: 31.5906, lon: 130.5549, lines: [TRAM] },
  { id: "kagoshima-shiyakusho-mae", name: "Shiyakusho-mae", nameJa: "市役所前", cityId: c, lat: 31.5968, lon: 130.5579, lines: [TRAM] },
  { id: "suizokukan-guchi", name: "Suizokukan-guchi", nameJa: "水族館口", cityId: c, lat: 31.5991, lon: 130.5598, lines: [TRAM] },
  { id: "kagoshima-ferry", name: "Kagoshima Port (Sakurajima Ferry)", nameJa: "桜島フェリーターミナル", cityId: c, lat: 31.5965, lon: 130.5628, lines: [FERRY] },
  { id: "sakurajima-port", name: "Sakurajima Port", nameJa: "桜島港", cityId: c, lat: 31.5941, lon: 130.5982, lines: [FERRY] },
  { id: "senganen", name: "Senganen", nameJa: "仙巌園", cityId: c, lat: 31.6160, lon: 130.5758, lines: [NIPPO] },
];

const e = (partial: Omit<Edge, "mode"> & { mode?: Edge["mode"] }): Edge => ({ mode: "rail", stops: 1, ...partial });
const tram = (from: string, to: string, km: number, minutes: number, stops = 1) =>
  bothWays(e({ from, to, line: TRAM, operator: "kagoshima-tram", km, minutes, stops }));
const BIG_BAGS = "Unreserved. A case over 160 cm (length, width and height added up) needs a seat with space for big bags, booked ahead.";

export const edges: Edge[] = [
  ...bothWays(e({ from: "hakata", to: "kagoshima-chuo", line: SAKURA, operator: "jr-kyushu", km: 288.9, minutes: 101, stops: 8, fareJpy: 11420, note: BIG_BAGS })),
  ...bothWays(e({ from: "kumamoto", to: "kagoshima-chuo", line: SAKURA_TSUBAME, operator: "jr-kyushu", km: 170.5, minutes: 62, stops: 4, fareJpy: 7440, note: BIG_BAGS })),
  ...bothWays(e({ from: "kagoshima-chuo", to: "senganen", line: NIPPO, operator: "jr-kyushu", km: 5.3, minutes: 8, stops: 2, fareJpy: 240 })),
  ...bothWays(e({ from: "kagoshima-chuo", to: "kagoshima-chuo-ekimae", line: "walk", mode: "walk", km: 0.2, minutes: 3 })),
  ...tram("kagoshima-chuo-ekimae", "tenmonkan-dori", 2.0, 9, 4),
  ...tram("tenmonkan-dori", "kagoshima-shiyakusho-mae", 0.9, 5, 3),
  ...tram("kagoshima-shiyakusho-mae", "suizokukan-guchi", 0.3, 2),
  ...bothWays(e({ from: "suizokukan-guchi", to: "kagoshima-ferry", line: "walk", mode: "walk", km: 0.4, minutes: 5 })),
  ...bothWays(e({ from: "kagoshima-ferry", to: "sakurajima-port", line: FERRY, mode: "ferry", operator: "sakurajima-ferry", km: 3.5, minutes: 15, fareJpy: 250,
    note: "Runs round the clock, less often at night." })),
];
