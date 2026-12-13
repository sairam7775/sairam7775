/** Sendai, hand-seeded: the Tohoku Shinkansen (the Hayabusa) from Tokyo,
 *  and the Loople Sendai sightseeing bus round the city's sights.
 *
 *  Joined to the Tokyo seed at Tokyo.
 *
 *  Sources (read December 2026):
 *  - Tokyo – Sendai, the Hayabusa: ¥11,630 with a reserved seat (fare
 *    ¥6,270, charge ¥5,360), 1 h 32 (Ekitan, ekitan.com/transit/shinkansen/
 *    section/sf-2590/st-1021/hayabusa). Every Hayabusa seat is reserved;
 *    the charge shown is the regular season's. Operating km 351.8
 *    (ja.wikipedia 東北新幹線).
 *  - Loople Sendai: ¥300 a ride (IC cards and touch payment too), ¥700 for
 *    a day; one way round the loop only, about 70 minutes a lap; every 20
 *    minutes on weekdays, 15 at weekends; first bus 9:00 and last 16:00
 *    from the station's West Exit bus terminal, stand 16
 *    (loople-sendai.jp/about/, timetable of 1 September 2025). Minutes
 *    between stops from that timetable; km ESTIMATED from the map.
 *  - Positions: OpenStreetMap (Nominatim) for the station; the bus stops
 *    APPROXIMATE, by the places they serve.
 *
 *  Not here: the Yamabiko, the subway (its fare table and times are in
 *  PDFs that couldn't be read), the city buses, the JR Senseki Line to
 *  Matsushima, the airport line. Ueno and Omiya to Sendai go by Tokyo.
 *
 *  Every number here is a SEED VALUE. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";

const HAYABUSA = "Tohoku Shinkansen · Hayabusa";
const LOOPLE = "Loople Sendai";
const c = "sendai";

export const stations: Station[] = [
  { id: "sendai", name: "Sendai", nameJa: "仙台", cityId: c, lat: 38.2598, lon: 140.8800, lines: [HAYABUSA, "JR Senseki Line", "Tohoku Shinkansen · Yamabiko (Sendai–Ichinoseki)", "Tohoku Shinkansen · Hayabusa (Sendai–Shin-Aomori)", "Akita Shinkansen · Komachi (Sendai–Kakunodate)"] },
  { id: "loople-sendai-ekimae", name: "Sendai Station West Exit (Loople)", nameJa: "仙台駅前（るーぷる仙台）", cityId: c, lat: 38.2605, lon: 140.8790, lines: [LOOPLE] },
  { id: "zuihoden-mae", name: "Zuihoden-mae", nameJa: "瑞鳳殿前", cityId: c, lat: 38.2512, lon: 140.8680, lines: [LOOPLE] },
  { id: "hakubutsukan-mae", name: "Museum / Kokusai Center (bus)", nameJa: "博物館・国際センター・緑彩館前", cityId: c, lat: 38.2565, lon: 140.8578, lines: [LOOPLE] },
  { id: "sendai-jo-ato", name: "Sendai Castle Site", nameJa: "仙台城跡", cityId: c, lat: 38.2530, lon: 140.8572, lines: [LOOPLE] },
  { id: "kokusai-center-eki-mae", name: "Kokusai Center Sta. / Miyagi Museum of Art", nameJa: "国際センター駅・宮城県美術館前", cityId: c, lat: 38.2610, lon: 140.8565, lines: [LOOPLE] },
  { id: "osaki-hachimangu-mae", name: "Osaki Hachimangu-mae", nameJa: "大崎八幡宮前", cityId: c, lat: 38.2710, lon: 140.8455, lines: [LOOPLE] },
  { id: "mediatheque-mae", name: "Mediatheque-mae", nameJa: "メディアテーク前", cityId: c, lat: 38.2660, lon: 140.8655, lines: [LOOPLE] },
  { id: "jozenji-dori-shiyakusho-mae", name: "Jozenji-dori Shiyakusho-mae", nameJa: "定禅寺通市役所前", cityId: c, lat: 38.2672, lon: 140.8700, lines: [LOOPLE] },
];

const e = (partial: Omit<Edge, "mode"> & { mode?: Edge["mode"] }): Edge => ({ mode: "rail", stops: 1, ...partial });
/** One way only: the loop has no buses the other way. */
const loop = (from: string, to: string, km: number, minutes: number, stops: number): Edge =>
  e({ from, to, line: LOOPLE, mode: "bus", operator: "loople-sendai", km, minutes, stops,
    note: "One way round the loop only; ¥300 a ride, ¥700 for a day. First bus from the station 9:00, last 16:00." });

export const edges: Edge[] = [
  ...bothWays(e({ from: "tokyo", to: "sendai", line: HAYABUSA, operator: "jr-east", km: 351.8, minutes: 92, stops: 2, fareJpy: 11630,
    note: "All seats reserved; the price varies a little with the season." })),
  ...bothWays(e({ from: "sendai", to: "loople-sendai-ekimae", line: "walk", mode: "walk", km: 0.2, minutes: 4 })),
  loop("loople-sendai-ekimae", "zuihoden-mae", 3.0, 13, 3),
  loop("zuihoden-mae", "hakubutsukan-mae", 1.3, 5, 1),
  loop("hakubutsukan-mae", "sendai-jo-ato", 1.2, 5, 1),
  loop("sendai-jo-ato", "kokusai-center-eki-mae", 2.5, 12, 3),
  loop("kokusai-center-eki-mae", "osaki-hachimangu-mae", 2.2, 8, 2),
  loop("osaki-hachimangu-mae", "mediatheque-mae", 2.5, 9, 1),
  loop("mediatheque-mae", "jozenji-dori-shiyakusho-mae", 0.6, 3, 1),
  loop("jozenji-dori-shiyakusho-mae", "loople-sendai-ekimae", 1.8, 12, 2),
];
