/** Hikone, hand-seeded: the Special Rapid from Kyoto up the JR Biwako Line,
 *  and the Hikari from Nagoya to Maibara with the Biwako Line on, to the
 *  castle town on Lake Biwa.
 *
 *  Joined to the Kansai seed at Kyoto and to the Takayama seed at Nagoya.
 *
 *  Sources (read December 2026):
 *  - Kyoto – Hikone, the Special Rapid (新快速): ¥1,170, 61.7 km, 48
 *    minutes (Ekitan, ekitan.com/transit/fare/sf-5198/st-5877). Stops from
 *    JR West's timetable for the Special Rapid leaving Hikone at 10:55:
 *    Notogawa, Omi-Hachiman, Yasu, Moriyama, Kusatsu, Minami-Kusatsu,
 *    Ishiyama, Otsu, Yamashina, Kyoto 11:43 (timetable.jr-odekake.net,
 *    train-timetable/173891, from station-timetable/2769013001). Kyoto
 *    14:30 → Hikone 15:18 the other way, the same 10 stops.
 *  - Nagoya – Maibara, the Hikari: ¥3,100 with an unreserved seat (fare
 *    ¥1,340, charge ¥1,760), 79.9 km (Ekitan, sf-4455/st-5971). Down, the
 *    Hikari 663: Nagoya 22:12, Gifu-Hashima, Maibara 22:39, 27 minutes
 *    (timetables.jreast.co.jp/2612/train/060/062511.html). Up, the Hikari
 *    646: Maibara 10:57, Gifu-Hashima, Nagoya 11:25, 28 minutes
 *    (timetable.jr-odekake.net/train-timetable/82111, from
 *    station-timetable/2811005002). Hikari leave Maibara for Nagoya at :57
 *    every hour in the day.
 *  - Maibara – Hikone: ¥190, 6.0 km, 5 minutes, one stop (Ekitan,
 *    sf-5971/st-5877; the 10:55 Special Rapid above calls at Maibara
 *    10:50).
 *  - Positions: OpenStreetMap (Nominatim).
 *
 *  Not here: the Hikari's through tickets from Tokyo (one ticket to Hikone
 *  is ¥12,100; Bento adds the Nozomi to Nagoya, the Hikari and the local,
 *  ¥12,970), the Kodama, the Ohmi Railway, the Omi-Hachiman and
 *  Nagahama stops, the lake boats.
 *
 *  Every number here is a SEED VALUE. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";

export const BIWAKO = "JR Biwako Line · Special Rapid";
export const HIKARI = "Tokaido Shinkansen · Hikari (Nagoya–Maibara)";

export const stations: Station[] = [
  // ---- Outside Bento's cities: where the Hikari meets the Biwako Line.
  { id: "maibara", name: "Maibara", nameJa: "米原", cityId: null, lat: 35.3148, lon: 136.29, lines: [HIKARI, BIWAKO] },
  // ---- Hikone
  { id: "hikone", name: "Hikone", nameJa: "彦根", cityId: "hikone", lat: 35.2722, lon: 136.2639, lines: [BIWAKO] },
];

const hikari = (from: string, to: string, minutes: number): Edge =>
  ({ from, to, line: HIKARI, mode: "rail", operator: "jr-central", km: 79.9, minutes, stops: 2, fareJpy: 3100,
    note: "Unreserved; a reserved seat costs more. Not every Hikari stops at Maibara." });

export const edges: Edge[] = [
  ...bothWays({ from: "kyoto", to: "hikone", line: BIWAKO, mode: "rail", operator: "jr-west", km: 61.7, minutes: 48, stops: 10, fareJpy: 1170,
    note: "No seat reservations; the A-Seat car costs extra." }),
  hikari("nagoya", "maibara", 27),
  hikari("maibara", "nagoya", 28),
  ...bothWays({ from: "maibara", to: "hikone", line: BIWAKO, mode: "rail", operator: "jr-west", km: 6.0, minutes: 5, stops: 1, fareJpy: 190 }),
];
