/** Onomichi, hand-seeded: the Sanyo Shinkansen to Fukuyama from Okayama
 *  and Hiroshima, the JR Sanyo Line on to Onomichi, and the Senkoji
 *  ropeway up the hill behind the town.
 *
 *  Joined to the Okayama seed at Okayama and the corridor at Hiroshima.
 *
 *  Sources (read December 2026):
 *  - Okayama – Fukuyama: ¥2,750 unreserved (fare ¥990, charge ¥1,760),
 *    16 minutes on the Nozomi and Sakura, 23 on the Kodama (Ekitan,
 *    ekitan.com/transit/shinkansen/section/sf-6489/st-6889).
 *  - Hiroshima – Fukuyama: ¥4,510 unreserved (fare ¥1,980, charge ¥2,530),
 *    22 to 23 minutes on the fast trains (Ekitan, sf-6858/st-6889).
 *  - Shinkansen km ESTIMATED: Okayama – Hiroshima's 161.3 split at Fukuyama.
 *  - Fukuyama – Onomichi, JR Sanyo Line: ¥420, 19 to 20 minutes, 20.1 km,
 *    no change, calling at Bingo-Akasaka, Matsunaga and Higashi-Onomichi
 *    (NAVITIME, Yahoo! transit, Ekitan).
 *  - Senkoji ropeway: ¥500 one way, ¥700 return, 3 minutes, every 15
 *    minutes, 9:00 to 17:15, later at busy times; closed 7 to 25 December
 *    2026 for its yearly inspection (mt-senkoji-rw.jp, fare and news pages;
 *    city.onomichi.hiroshima.jp, 1317). The lower station is about 15
 *    minutes' walk from JR Onomichi (the same pages).
 *  - Positions: OpenStreetMap (Nominatim); both ropeway stations
 *    APPROXIMATE, from the map.
 *
 *  Fukuyama has no city (`cityId: null`): a place to change. The line
 *  from Fukuyama to Hiroshima has its own name (the Hakone ships' rule):
 *  Okayama – Hiroshima stays the one direct Sakura edge (40 minutes), since
 *  a change at Fukuyama costs the transfer penalty (16 + 5 + 23).
 *
 *  Not here: Shin-Onomichi and its Kodama, the bus to the ropeway (Nagaeguchi),
 *  the ferries to Mukaishima, the Shimanami Kaido bus, the walking paths
 *  up the hill. From Shin-Osaka the fare is two tickets, the Nozomi to
 *  Okayama and the Sakura on (a documented limit).
 *
 *  Every number here is a SEED VALUE. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";

const SAKURA = "Sanyo Shinkansen · Sakura";
/** Fukuyama – Hiroshima: the Sakura's 23 minutes (the Kodama, calling at
 *  every station, takes 38 to 45). Its own name keeps Okayama – Hiroshima
 *  one ticket. */
const SAKURA_KODAMA = "Sanyo Shinkansen · Sakura (Fukuyama–Hiroshima)";
const SANYO = "JR Sanyo Line";
const ROPEWAY = "Senkoji ropeway";
const c = "onomichi";
const BIG_BAGS = "Unreserved. A case over 160 cm (length, width and height added up) needs a seat with space for big bags, booked ahead.";

export const stations: Station[] = [
  { id: "fukuyama", name: "Fukuyama", nameJa: "福山", cityId: null, lat: 34.4894, lon: 133.3623, lines: [SAKURA, SAKURA_KODAMA, SANYO] },
  { id: "onomichi", name: "Onomichi", nameJa: "尾道", cityId: c, lat: 34.4048, lon: 133.1931, lines: [SANYO] },
  { id: "senkoji-sanroku", name: "Senkoji ropeway (foot)", nameJa: "千光寺山ロープウェイ 山麓駅", cityId: c, lat: 34.4112, lon: 133.2016, lines: [ROPEWAY] },
  { id: "senkoji-sancho", name: "Senkoji ropeway (top)", nameJa: "千光寺山ロープウェイ 山頂駅", cityId: c, lat: 34.4115, lon: 133.1965, lines: [ROPEWAY] },
];

const e = (partial: Omit<Edge, "mode"> & { mode?: Edge["mode"] }): Edge => ({ mode: "rail", stops: 1, ...partial });

export const edges: Edge[] = [
  ...bothWays(e({ from: "okayama", to: "fukuyama", line: SAKURA, operator: "jr-west", km: 58.6, minutes: 16, fareJpy: 2750, note: BIG_BAGS })),
  ...bothWays(e({ from: "fukuyama", to: "hiroshima", line: SAKURA_KODAMA, operator: "jr-west", km: 102.7, minutes: 23, fareJpy: 4510, note: BIG_BAGS })),
  ...bothWays(e({ from: "fukuyama", to: "onomichi", line: SANYO, operator: "jr-west", km: 20.1, minutes: 20, stops: 4, fareJpy: 420 })),
  ...bothWays(e({ from: "onomichi", to: "senkoji-sanroku", line: "walk", mode: "walk", km: 1.1, minutes: 15 })),
  ...bothWays(e({ from: "senkoji-sanroku", to: "senkoji-sancho", line: ROPEWAY, operator: "senkoji-ropeway", km: 0.4, minutes: 3, fareJpy: 500,
    note: "¥500 one way, ¥700 return, every 15 minutes from 9:00 to 17:15. Closes for some days each winter for inspection; the path up on foot takes about 30 minutes." })),
];
