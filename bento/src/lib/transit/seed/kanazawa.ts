/** Kanazawa, hand-seeded: the Shinkansen from Tokyo, the limited express
 *  and Shinkansen from Kyoto and Osaka, and the loop bus round the sights.
 *
 *  Joined to the other seeds at Tokyo, Kyoto and Osaka. Since March 2024
 *  no train runs through from Kyoto: the Thunderbird ends at Tsuruga,
 *  where the Shinkansen starts.
 *
 *  Sources (read December 2026):
 *  - Operating km: ja.wikipedia 北陸新幹線 (Tokyo – Kanazawa 450.5, – Tsuruga
 *    575.6) and サンダーバード (Osaka – Tsuruga 136.9, less 42.8 to Kyoto).
 *  - Tokyo – Kanazawa: ¥14,600 reserved in the normal season (jr-group.jp/
 *    hakutaka-ryokin/, October 2026; ¥200 less on quiet days). Down, the
 *    Kagayaki 515: Tokyo 18:24, Kanazawa 20:51; up, the Kagayaki 504:
 *    Kanazawa 08:10, Tokyo 10:37: 147 minutes each (ekitan.com/transit/
 *    shinkansen/section/sf-2590/st-6223, 24 December 2026).
 *  - Through fares from Kyoto (¥7,720) and Osaka (¥9,410), both reserved:
 *    jr-group.jp/thunderbird-ryokin/ and two more sites that agree; the
 *    Tsuruga – Kanazawa ride alone ¥5,480 and the minutes via Tsuruga:
 *    tabidachi.travel.
 *  - Loop bus stops, times and fare: hokutetsu.co.jp/tourism-bus/castle-town/
 *    (from 1 April 2026). Its km are straight lines between the stops: no
 *    figure is published, and the flat fare doesn't depend on them.
 *  - Positions: OpenStreetMap (© OpenStreetMap contributors, ODbL).
 *
 *  Not here: the other city and JR buses (more frequent, same streets),
 *  Komatsu Airport, and buses to Shirakawa-go and Takayama.
 *
 *  Every number here is a SEED VALUE: check after each March timetable
 *  change. No ODPT data, no Google Maps data. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";

const SHINKANSEN = "Hokuriku Shinkansen";
const THUNDERBIRD = "Thunderbird";
const RIGHT = "Kanazawa Loop Bus · Right Loop";
const LEFT = "Kanazawa Loop Bus · Left Loop";

export const stations: Station[] = [
  // ---- Outside Bento's cities: where the Thunderbird meets the Shinkansen.
  { id: "tsuruga", name: "Tsuruga", nameJa: "敦賀", cityId: null, lat: 35.645, lon: 136.0781, lines: [THUNDERBIRD, SHINKANSEN] },
  // ---- Kanazawa
  { id: "kanazawa", name: "Kanazawa", nameJa: "金沢", cityId: "kanazawa", lat: 36.578, lon: 136.648, lines: [SHINKANSEN, "Hokuriku Shinkansen (Nagano–Kanazawa)", RIGHT, LEFT] },
  { id: "musashigatsuji", name: "Musashigatsuji (bus)", nameJa: "武蔵ヶ辻・近江町市場", cityId: "kanazawa", lat: 36.5719, lon: 136.6559, lines: [RIGHT, LEFT] },
  // A bus calls here twice, going out and coming back, at different kerbs,
  // and ends at the station. Each is two stops with a walk between, or a
  // route could ride through the end of the line.
  { id: "musashigatsuji-back", name: "Musashigatsuji (bus for the station)", nameJa: "武蔵ヶ辻・近江町市場", cityId: "kanazawa", lat: 36.5714, lon: 136.6551, lines: [RIGHT, LEFT] },
  { id: "kanazawa-bus", name: "Kanazawa Station (bus)", nameJa: "金沢駅東口", cityId: "kanazawa", lat: 36.5782, lon: 136.6488, lines: [RIGHT, LEFT] },
  { id: "hashibacho", name: "Hashibacho (bus)", nameJa: "橋場町", cityId: "kanazawa", lat: 36.5719, lon: 136.6642, lines: [RIGHT, LEFT] },
  { id: "kenrokuen-shita", name: "Kenrokuen-shita (bus)", nameJa: "兼六園下・金沢城", cityId: "kanazawa", lat: 36.5652, lon: 136.6636, lines: [RIGHT, LEFT] },
  { id: "hirosaka", name: "Hirosaka (bus)", nameJa: "広坂・21世紀美術館", cityId: "kanazawa", lat: 36.5617, lon: 136.6583, lines: [RIGHT, LEFT] },
  { id: "korinbo", name: "Korinbo (bus)", nameJa: "香林坊", cityId: "kanazawa", lat: 36.562, lon: 136.6548, lines: [RIGHT, LEFT] },
  { id: "minami-cho", name: "Minami-cho (bus)", nameJa: "南町・尾山神社", cityId: "kanazawa", lat: 36.5677, lon: 136.6542, lines: [RIGHT, LEFT] },
  { id: "hirokoji", name: "Hirokoji (bus)", nameJa: "広小路", cityId: "kanazawa", lat: 36.5565, lon: 136.6499, lines: [LEFT] },
  { id: "honda-machi", name: "Honda-machi (bus)", nameJa: "本多町", cityId: "kanazawa", lat: 36.5582, lon: 136.6591, lines: [LEFT] },
];

const e = (partial: Omit<Edge, "mode"> & { mode?: Edge["mode"] }): Edge => ({ mode: "rail", stops: 1, ...partial });

/** One way round: each stop in order, with the minutes and km from the one
 *  before. */
const loop = (line: string, [first, ...rest]: [string, number, number][], stops: Record<string, number> = {}): Edge[] => {
  let from = first[0];
  return rest.map(([to, minutes, km]) => {
    const edge = e({ from, to, line, mode: "bus", operator: "hokutetsu-bus", minutes, km, stops: stops[`${from}>${to}`] ?? 1 });
    from = to;
    return edge;
  });
};

export const edges: Edge[] = [
  // ---- Hokuriku Shinkansen, Tokyo – Kanazawa, by the Kagayaki: Ueno,
  // Omiya, Nagano, Toyama, Kanazawa. Timed by the faster train, as Tokyo –
  // Nagano is. It doesn't run around midday; the Hakutaka does, in 2 hours
  // 53 to 3 hours 13 (Ekitan).
  ...bothWays(e({ from: "tokyo", to: "kanazawa", line: SHINKANSEN, operator: "jr-east", km: 450.5, minutes: 147, stops: 5, fareJpy: 14600,
    note: "By the Kagayaki, where every seat is reserved. Around midday only the slower Hakutaka runs, in about three hours." })),

  // ---- Kyoto and Osaka, changing at Tsuruga. Each train
  // carries its own reserved fare, regular season (Kyoto ¥3,420, ¥200 less on
  // 20 January 2027 by Ekitan sf-5198/st-5620; Osaka ¥4,700), and the one
  // ticket's total is in `TWO_TRAIN_FARES`. Thunderbird: 51–55 minutes from
  // Kyoto, and 28 more from Osaka (the difference between the two cities'
  // fastest journeys). Tsuruga – Kanazawa: 41 at the fastest; 60 allows
  // for the all-stations Tsurugi, an estimate.
  ...bothWays(e({ from: "kyoto", to: "tsuruga", line: THUNDERBIRD, operator: "jr-west", km: 94.1, minutes: 55, stops: 1, fareJpy: 3420,
    note: "All seats are reserved. Buy one ticket for this train and the Shinkansen together, changing at Tsuruga: the two bought apart cost more." })),
  ...bothWays(e({ from: "osaka", to: "tsuruga", line: THUNDERBIRD, operator: "jr-west", km: 136.9, minutes: 83, stops: 3, fareJpy: 4700,
    note: "All seats are reserved. Buy one ticket for this train and the Shinkansen together, changing at Tsuruga: the two bought apart cost more." })),
  ...bothWays(e({ from: "tsuruga", to: "kanazawa", line: SHINKANSEN, operator: "jr-west", km: 125.1, minutes: 60, stops: 6, fareJpy: 5480 })),

  // ---- The loop bus, each way round, ¥220 a ride. The right loop comes
  // every 15 minutes, the left every 20. Where the timetable has two stops
  // of one name, the later. Back to the station isn't printed: as out.
  ...loop(RIGHT, [["kanazawa", 0, 0], ["musashigatsuji", 5, 1], ["hashibacho", 8, 0.8], ["kenrokuen-shita", 5, 0.8], ["hirosaka", 3, 0.6], ["korinbo", 3, 0.4], ["minami-cho", 2, 0.7], ["musashigatsuji-back", 2, 0.5], ["kanazawa-bus", 6, 1]],
    { "musashigatsuji>hashibacho": 4 }),
  ...loop(LEFT, [["kanazawa", 0, 0], ["musashigatsuji", 6, 1], ["minami-cho", 2, 0.5], ["korinbo", 2, 0.7], ["hirokoji", 5, 0.8], ["honda-machi", 4, 0.9], ["hirosaka", 4, 0.4], ["kenrokuen-shita", 4, 0.6], ["hashibacho", 3, 0.8], ["musashigatsuji-back", 2, 0.8], ["kanazawa-bus", 6, 1]],
    { "korinbo>hirokoji": 2, "hirokoji>honda-machi": 2 }),
  // The walks between the two halves of each, estimated. The second counts
  // the wait as well: whoever takes it is changing buses.
  ...bothWays(e({ from: "kanazawa-bus", to: "kanazawa", line: "walk", mode: "walk", km: 0.1, minutes: 3 })),
  ...bothWays(e({ from: "musashigatsuji-back", to: "musashigatsuji", line: "walk", mode: "walk", km: 0.1, minutes: 8 })),
];
