/** Nagano, hand-seeded: the Shinkansen from Tokyo and from Kanazawa, the
 *  Shinano from Nagoya and from Matsumoto, and the bus from the station up to Zenkoji.
 *
 *  Joined to the Tokyo seed at Tokyo, to the Kanazawa seed at Kanazawa, to
 *  the Takayama seed at Nagoya and to the Matsumoto seed at Matsumoto.
 *
 *  Sources (read December 2026):
 *  - Tokyo – Nagano, the Kagayaki: ¥8,450 in the normal season
 *    (jr-group.jp/hakutaka-ryokin/, October 2026; every seat is reserved,
 *    and ¥200 less on quiet days, which is what Ekitan gave in mid-December),
 *    222.4 km (Ekitan, ekitan.com/transit/fare/sf-2590/st-3646). Down, the Kagayaki 515: Tokyo 18:24, Ueno,
 *    Omiya, Nagano 19:44, 80 minutes (timetables.jreast.co.jp/2612/train/
 *    095/098541.html). Up, the Kagayaki 504: Nagano 09:17, Omiya, Ueno,
 *    Tokyo 10:37, 80 minutes (same site, 098571.html).
 *  - Nagano – Kanazawa, the Hakutaka, which runs all day: 82 to 90 minutes,
 *    most often 87 (all 30 trains on 24 December 2026, ekitan.com/transit/
 *    shinkansen/section/sf-3646/st-6223 and back). ¥9,170 reserved in the
 *    normal season (jr-group.jp, as above), 228.1 km (Ekitan). Stops, all
 *    of them: Iiyama, Joetsumyoko, Itoigawa, Kurobe-Unazukionsen, Toyama,
 *    Shin-Takaoka, Kanazawa. The Kagayaki takes about 65 but doesn't run
 *    around midday. Its own line name, as Tokyo – Nagano has.
 *  - Nagoya – Nagano, the Shinano: ¥7,000 with an unreserved seat (fare
 *    ¥4,580, charge ¥2,420), 250.8 km (Ekitan, sf-4455/st-3646). Down, the
 *    Shinano 5: Nagoya 09:00, Chikusa, Tajimi, Nakatsugawa, Kiso-Fukushima,
 *    Shiojiri, Matsumoto (11:05, on 11:06), Shinonoi, Nagano 11:59, 179
 *    minutes (2612/train/015/019991.html). Up, the Shinano 8: Nagano 10:00,
 *    Shinonoi, Matsumoto (10:50, on 10:51), Shiojiri, Kiso-Fukushima,
 *    Nakatsugawa, Tajimi, Chikusa, Nagoya 13:01, 181 minutes
 *    (2612/train/000/000201.html).
 *  - Matsumoto – Nagano, the same two trains: the fare ¥1,230, 62.7 km
 *    (Ekitan, sf-3726/st-3646), and the unreserved charge ¥1,200, which
 *    Ekitan gives for the Shinano 8's 76.0 km from Nagano to Shiojiri, in
 *    the same 51–100 km band: ¥2,430. Down 54 minutes, from the Shinano 5's
 *    arrival at Matsumoto to Nagano; up 51, from Nagano to the Shinano 8's
 *    departure from Matsumoto. Each counts the minute the train stands at
 *    Matsumoto, as the Kakunodate seed does at Sendai, so a change there is
 *    never quicker than the through train from Nagoya. Its own line name.
 *  - The bus to Zenkoji: from the station's Zenkoji exit, stand 1, to
 *    Zenkoji Daimon, about 15 minutes, ¥190, then 5 minutes on foot to the
 *    main hall (zenkoji.jp/access). The km ESTIMATED from the map.
 *    Stops from Alpico's weekday timetable for route 10: six on the way,
 *    in each direction (alpico.co.jp/traffic, read December 2026).
 *  - Positions: OpenStreetMap (Nominatim).
 *
 *  Not here: the Hakutaka through from Nagano to Tsuruga (a change at
 *  Kanazawa is counted), the Asama, the bus to Togakushi. The Nagano
 *  Electric Railway and the snow monkeys are in yudanaka.ts.
 *
 *  Every number here is a SEED VALUE. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";
import { SHINANO } from "./matsumoto";

export const KAGAYAKI = "Hokuriku Shinkansen · Kagayaki (Tokyo–Nagano)";
export const HOKURIKU_WEST = "Hokuriku Shinkansen (Nagano–Kanazawa)";
export const SHINANO_NORTH = "JR Shinonoi Line · Shinano (Matsumoto–Nagano)";
export const ZENKOJI_BUS = "Zenkoji bus (Nagano station – Zenkoji Daimon)";

const c = "nagano-city";

export const stations: Station[] = [
  { id: "nagano", name: "Nagano", nameJa: "長野", cityId: c, lat: 36.6431, lon: 138.1889, lines: [KAGAYAKI, HOKURIKU_WEST, SHINANO, SHINANO_NORTH, ZENKOJI_BUS, "Hokuriku Shinkansen · Asama / Hakutaka (Takasaki–Nagano)"] },
  { id: "zenkoji-daimon", name: "Zenkoji Daimon (bus)", nameJa: "善光寺大門", cityId: c, lat: 36.6561, lon: 138.1868, lines: [ZENKOJI_BUS] },
];

const kagayaki = (from: string, to: string, minutes: number): Edge =>
  ({ from, to, line: KAGAYAKI, mode: "rail", operator: "jr-east", km: 222.4, minutes, stops: 3, fareJpy: 8450, note: "Every seat is reserved." });
const shinano = (from: string, to: string, minutes: number): Edge =>
  ({ from, to, line: SHINANO, mode: "rail", operator: "jr-central", km: 250.8, minutes, stops: 8, fareJpy: 7000,
    note: "Unreserved; a reserved seat costs more. From 25 December to 5 January every seat is reserved." });
const shinanoNorth = (from: string, to: string, minutes: number): Edge =>
  ({ from, to, line: SHINANO_NORTH, mode: "rail", operator: "jr-east", km: 62.7, minutes, stops: 2, fareJpy: 2430,
    note: "Unreserved; a reserved seat costs more. From 25 December to 5 January every seat is reserved." });

export const edges: Edge[] = [
  kagayaki("tokyo", "nagano", 80),
  kagayaki("nagano", "tokyo", 80),
  ...bothWays({ from: "nagano", to: "kanazawa", line: HOKURIKU_WEST, mode: "rail", operator: "jr-west", km: 228.1, minutes: 87, stops: 7, fareJpy: 9170,
    note: "With a reserved seat, by the Hakutaka, which runs all day. The Kagayaki takes about 65 minutes, but not around midday." }),
  shinano("nagoya", "nagano", 179),
  shinano("nagano", "nagoya", 181),
  shinanoNorth("matsumoto", "nagano", 54),
  shinanoNorth("nagano", "matsumoto", 51),
  ...bothWays({ from: "nagano", to: "zenkoji-daimon", line: ZENKOJI_BUS, mode: "bus", operator: "nagano-bus", km: 1.8, minutes: 15, stops: 7, fareJpy: 190 }),
];
