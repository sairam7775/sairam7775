/** Nagoya, hand-seeded: the subway between its sights, the Aonami Line to
 *  the railway museum, two short JR hops, and Linimo to Ghibli Park.
 *
 *  Joined to the other seeds at Nagoya station (takayama.ts), which has the
 *  Shinkansen, the Hida and the Shinano, and so at Meitetsu Nagoya
 *  (inuyama.ts). Those two stations are the city's.
 *
 *  Sources (read 26 December 2026):
 *  - Fares and minutes: Ekitan (ekitan.com/transit/fare/, for 20 January
 *    2027, about 10:00), the longer time where trains differ: Nagoya
 *    (sf-4455) to Sakae st-4174, Nagoyajo st-4229, Higashiyama Koen
 *    st-4553, Fujigaoka st-4593, Kamejima st-4033, Kinjo-futo st-9447,
 *    Kanayama st-4004, Ozone st-3937, Linimo's park station st-9485; and
 *    between the others.
 *  - The subway's km: the line tables on ja.wikipedia. Its fare goes by the
 *    SHORTEST way whatever way is ridden (ja.wikipedia, 名古屋市営地下鉄);
 *    where Bento rides a longer one the fare is in `THROUGH_FARES`.
 *  - Positions: OpenStreetMap (Nominatim); Fushimi, Ozone, Kanayama,
 *    Motoyama, Higashiyama Koen, Kinjo-futo and Linimo's: ja.wikipedia.
 *
 *  Not here: the Sakura-dori Line, the south side of the Meijo loop, JR
 *  Atsuta (¥200 and 8 minutes, then 8 on foot to the shrine: in its tip),
 *  the Me-guru tour bus, Centrair airport and its trains.
 *
 *  Every number here is a SEED VALUE. */
import { bothWays } from "../graph";
import { TO_NAGOYA } from "../nozomi-note";
import type { Edge, Station } from "../types";

const c = "nagoya";
const SANYO = "Tokaido–Sanyo Shinkansen · Nozomi";
const HIGASHIYAMA = "Nagoya Subway Higashiyama Line";
const MEIJO = "Nagoya Subway Meijo Line";
const TSURUMAI = "Nagoya Subway Tsurumai Line";
const MEIKO = "Nagoya Subway Meiko Line";
const AONAMI = "Aonami Line";
const LINIMO = "Linimo";
const JR_KANAYAMA = "JR Tokaido or Chuo Line (Nagoya–Kanayama)";
const JR_OZONE = "JR Chuo Line · Local (Nagoya–Ozone)";

export const stations: Station[] = [
  { id: "kamejima", name: "Kamejima", nameJa: "亀島", cityId: c, lat: 35.1776, lon: 136.8776, lines: [HIGASHIYAMA] },
  { id: "nagoya-fushimi", name: "Fushimi", nameJa: "伏見", cityId: c, lat: 35.1692, lon: 136.8975, lines: [HIGASHIYAMA, TSURUMAI] },
  { id: "nagoya-sakae", name: "Sakae", nameJa: "栄", cityId: c, lat: 35.1700, lon: 136.9088, lines: [HIGASHIYAMA, MEIJO] },
  { id: "motoyama", name: "Motoyama", nameJa: "本山", cityId: c, lat: 35.1639, lon: 136.9636, lines: [HIGASHIYAMA, MEIJO] },
  { id: "higashiyama-koen", name: "Higashiyama Koen", nameJa: "東山公園", cityId: c, lat: 35.1606, lon: 136.9731, lines: [HIGASHIYAMA] },
  { id: "fujigaoka", name: "Fujigaoka", nameJa: "藤が丘", cityId: c, lat: 35.1823, lon: 137.0213, lines: [HIGASHIYAMA, LINIMO] },
  { id: "nagoyajo", name: "Nagoyajo (Nagoya Castle)", nameJa: "名古屋城", cityId: c, lat: 35.1816, lon: 136.9055, lines: [MEIJO] },
  { id: "ozone", name: "Ozone", nameJa: "大曽根", cityId: c, lat: 35.1901, lon: 136.9372, lines: [MEIJO, JR_OZONE] },
  { id: "kamimaezu", name: "Kamimaezu", nameJa: "上前津", cityId: c, lat: 35.1574, lon: 136.9067, lines: [MEIJO, TSURUMAI] },
  { id: "osu-kannon", name: "Osu Kannon", nameJa: "大須観音", cityId: c, lat: 35.1614, lon: 136.8981, lines: [TSURUMAI] },
  { id: "kanayama", name: "Kanayama", nameJa: "金山", cityId: c, lat: 35.1430, lon: 136.9008, lines: [MEIJO, MEIKO, JR_KANAYAMA] },
  { id: "atsuta-jingu-nishi", name: "Atsuta Jingu Nishi", nameJa: "熱田神宮西", cityId: c, lat: 35.1279, lon: 136.9067, lines: [MEIJO] },
  { id: "atsuta-jingu-temmacho", name: "Atsuta Jingu Temma-cho", nameJa: "熱田神宮伝馬町", cityId: c, lat: 35.1208, lon: 136.9104, lines: [MEIJO] },
  { id: "nagoyako", name: "Nagoyako (Nagoya Port)", nameJa: "名古屋港", cityId: c, lat: 35.0931, lon: 136.8819, lines: [MEIKO] },
  { id: "kinjo-futo", name: "Kinjo-futo", nameJa: "金城ふ頭", cityId: c, lat: 35.0488, lon: 136.8491, lines: [AONAMI] },
  // In Nagakute, next to Nagoya; its one sight is filed under Nagoya.
  { id: "ai-chikyuhaku-kinen-koen", name: "Ai-Chikyuhaku Kinen Koen", nameJa: "愛・地球博記念公園", cityId: c, lat: 35.1775, lon: 137.0875, lines: [LINIMO] },
];

const sub = (from: string, to: string, line: string, km: number, minutes: number, stops = 1): Edge[] =>
  bothWays({ from, to, line, mode: "rail", operator: "nagoya-subway", km, minutes, stops });

export const edges: Edge[] = [
  // ---- The Nozomi west, straight through Shin-Osaka, at one ticket's fare
  // (Ekitan, sf-4455/st-6489 and st-7930 and back, read 26 December 2026 for
  // 20 January 2027: 97 and 95 minutes, 200 and 199). Here, not in
  // takayama.ts, so that it joins files a test may leave out one by one.
  ...bothWays({ from: "nagoya", to: "okayama", line: SANYO, mode: "rail", operator: "jr-central", km: 366.9, minutes: 97, stops: 4, fareJpy: 10550, note: TO_NAGOYA }),
  ...bothWays({ from: "nagoya", to: "hakata", line: SANYO, mode: "rail", operator: "jr-central", km: 808.9, minutes: 200, stops: 7, fareJpy: 17830, note: TO_NAGOYA }),
  // ---- Higashiyama Line
  ...sub("kamejima", "nagoya", HIGASHIYAMA, 1.1, 2),
  ...sub("nagoya", "nagoya-fushimi", HIGASHIYAMA, 1.4, 2),
  ...sub("nagoya-fushimi", "nagoya-sakae", HIGASHIYAMA, 1.0, 2),
  ...sub("nagoya-sakae", "motoyama", HIGASHIYAMA, 5.2, 11, 6),
  ...sub("motoyama", "higashiyama-koen", HIGASHIYAMA, 0.9, 2),
  ...sub("higashiyama-koen", "fujigaoka", HIGASHIYAMA, 5.5, 10, 5),
  // ---- Meijo Line, from Motoyama round the north to Temma-cho
  ...sub("motoyama", "ozone", MEIJO, 5.2, 10, 5),
  ...sub("ozone", "nagoyajo", MEIJO, 4.6, 10, 5),
  ...sub("nagoyajo", "nagoya-sakae", MEIJO, 1.3, 3, 2),
  ...sub("nagoya-sakae", "kamimaezu", MEIJO, 1.4, 3, 2),
  ...sub("kamimaezu", "kanayama", MEIJO, 1.6, 4, 2),
  ...sub("kanayama", "atsuta-jingu-nishi", MEIJO, 2.0, 3, 2),
  ...sub("atsuta-jingu-nishi", "atsuta-jingu-temmacho", MEIJO, 1.0, 2),
  // ---- Tsurumai and Meiko Lines
  ...sub("nagoya-fushimi", "osu-kannon", TSURUMAI, 0.8, 2),
  ...sub("osu-kannon", "kamimaezu", TSURUMAI, 1.0, 2),
  ...sub("kanayama", "nagoyako", MEIKO, 6.0, 12, 6),
  // ---- The Aonami Line: the fare table on its own site too (aonamiline.co.jp).
  ...bothWays({ from: "nagoya", to: "kinjo-futo", line: AONAMI, mode: "rail", operator: "aonami", km: 15.2, minutes: 24, stops: 10, fareJpy: 360 }),
  // ---- JR, each named for its stretch so no longer journey is priced in parts.
  ...bothWays({ from: "nagoya", to: "kanayama", line: JR_KANAYAMA, mode: "rail", operator: "jr-central", km: 3.3, minutes: 4, stops: 1, fareJpy: 180 }),
  ...bothWays({ from: "nagoya", to: "ozone", line: JR_OZONE, mode: "rail", operator: "jr-central", km: 9.8, minutes: 12, stops: 5, fareJpy: 210 }),
  // ---- Linimo, the maglev line to the Expo park
  ...bothWays({ from: "fujigaoka", to: "ai-chikyuhaku-kinen-koen", line: LINIMO, mode: "rail", operator: "linimo", km: 7.0, minutes: 13, stops: 6, fareJpy: 400 }),
];
