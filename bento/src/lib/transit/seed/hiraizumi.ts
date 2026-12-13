/** Hiraizumi, hand-seeded: the Tohoku Shinkansen (the Yamabiko) from
 *  Sendai to Ichinoseki, and the JR Tohoku Line on to Hiraizumi, the town
 *  of the Oshu Fujiwara's temples.
 *
 *  Joined to the Sendai seed at Sendai.
 *
 *  Sources (read December 2026):
 *  - Sendai – Ichinoseki, the Yamabiko: ¥3,660 with an unreserved seat
 *    (fare ¥1,790, unreserved charge ¥1,870; a reserved seat is ¥2,200),
 *    35 minutes, no change, 93.3 km (Ekitan, ekitan.com/transit/fare/
 *    sf-1021/st-655). Two stops between, Furukawa and Kurikoma-Kogen:
 *    the Yamabiko calls at each station north of Sendai (ja.wikipedia
 *    やまびこ (列車)). Some Hayabusa stop at Ichinoseki too.
 *  - Ichinoseki – Hiraizumi, JR Tohoku Line: ¥210 by ticket (¥209 by IC
 *    card), 8 minutes, 7.2 km (Ekitan, sf-655/st-1234). One stop between,
 *    Yamanome (JR East timetable, timetables.jreast.co.jp/2611/train/070/
 *    071761.html). The fare
 *    is on the edge: JR East's band table is the Tokyo area's IC fares.
 *  - Positions: OpenStreetMap (Nominatim).
 *
 *  Not here: the town's Runrun loop bus (¥200 a ride, ¥550 a day; it runs
 *  only part of the year and its 2026 season has ended, iwatekenkotsu.co.jp
 *  /runrun_0419.html), the Ichinoseki – Hiraizumi line bus, Tokyo's direct
 *  Yamabiko (Tokyo routes go by Sendai).
 *
 *  Every number here is a SEED VALUE. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";

/** Its own name, so a ride from Tokyo isn't taken for one through train. */
const YAMABIKO = "Tohoku Shinkansen · Yamabiko (Sendai–Ichinoseki)";
const TOHOKU = "JR Tohoku Line";

export const stations: Station[] = [
  { id: "ichinoseki", name: "Ichinoseki", nameJa: "一ノ関", cityId: null, lat: 38.9269, lon: 141.1389, lines: [YAMABIKO, TOHOKU] },
  { id: "hiraizumi", name: "Hiraizumi", nameJa: "平泉", cityId: "hiraizumi", lat: 38.9881, lon: 141.1176, lines: [TOHOKU] },
];

export const edges: Edge[] = [
  ...bothWays({ from: "sendai", to: "ichinoseki", line: YAMABIKO, mode: "rail", operator: "jr-east", km: 93.3, minutes: 35, stops: 3, fareJpy: 3660,
    note: "Unreserved seat; a reserved seat costs ¥330 more." }),
  ...bothWays({ from: "ichinoseki", to: "hiraizumi", line: TOHOKU, mode: "rail", operator: "jr-east", km: 7.2, minutes: 8, stops: 2, fareJpy: 210 }),
];
