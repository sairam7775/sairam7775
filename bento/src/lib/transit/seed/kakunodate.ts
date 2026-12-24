/** Kakunodate, hand-seeded: the Akita Shinkansen (the Komachi) from Tokyo
 *  and from Sendai to Kakunodate, the samurai town.
 *
 *  Joined to the Tokyo seed at Tokyo and to the Sendai seed at Sendai.
 *
 *  Sources (read December 2026):
 *  - Tokyo – Kakunodate, the Komachi: ¥17,460 with a reserved seat (fare
 *    ¥9,900, charge ¥7,560; every seat reserved), 594.1 km (Ekitan,
 *    ekitan.com/transit/fare/sf-2590/st-801).
 *  - Sendai – Kakunodate: ¥9,130 with a reserved seat (fare ¥4,620,
 *    charge ¥4,510), 242.3 km (Ekitan, sf-1021/st-801).
 *  - The reserved fares are the normal season's (jr-group.jp/komachi-ryokin/,
 *    October 2026). Ekitan gives the day's own: ¥200 less on JR's quiet days.
 *  - Minutes and stops from one train, the Komachi 3 (coupled to the
 *    Hayabusa 3 as far as Morioka): Tokyo 07:32, Ueno, Omiya, Sendai
 *    09:05, Morioka, Tazawako, Kakunodate 10:39 (JR East timetable,
 *    timetables.jreast.co.jp/2612/train/110/111131.html). The Sendai edge
 *    has its own line name, so a ride from Tokyo isn't priced as two
 *    tickets added together.
 *  - Positions: OpenStreetMap (Nominatim).
 *
 *  Not here: the JR Tazawako Line's local trains, the Akita Nairiku Line,
 *  Morioka.
 *
 *  Every number here is a SEED VALUE. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";

const KOMACHI = "Akita Shinkansen · Komachi";
const KOMACHI_SENDAI = "Akita Shinkansen · Komachi (Sendai–Kakunodate)";

export const stations: Station[] = [
  { id: "kakunodate", name: "Kakunodate", nameJa: "角館", cityId: "kakunodate", lat: 39.5917, lon: 140.5710, lines: [KOMACHI, KOMACHI_SENDAI] },
];

const note = "All seats reserved; the price varies a little with the season.";
export const edges: Edge[] = [
  ...bothWays({ from: "tokyo", to: "kakunodate", line: KOMACHI, mode: "rail", operator: "jr-east", km: 594.1, minutes: 187, stops: 6, fareJpy: 17460, note }),
  ...bothWays({ from: "sendai", to: "kakunodate", line: KOMACHI_SENDAI, mode: "rail", operator: "jr-east", km: 242.3, minutes: 94, stops: 3, fareJpy: 9130, note }),
];
