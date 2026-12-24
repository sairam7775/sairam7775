/** Aomori, hand-seeded: the Tohoku Shinkansen (the Hayabusa) to
 *  Shin-Aomori, from Tokyo and from Sendai, the JR Ou Line one stop into
 *  Aomori station by the harbour, and the Nebutan shuttle bus from
 *  Shin-Aomori to the art museum and the Sannai-Maruyama site.
 *
 *  Joined to the Tokyo seed at Tokyo and to the Sendai seed at Sendai.
 *
 *  Sources (read December 2026):
 *  - Tokyo – Shin-Aomori, the Hayabusa: ¥18,110 with a reserved seat (fare
 *    ¥10,780, charge ¥7,330; every seat reserved; Ekitan, ekitan.com/
 *    transit/shinkansen/section/sf-2590/st-992/hayabusa). Fastest 2 h 58,
 *    the Hayabusa 5, calling at Omiya, Sendai and Morioka (JR East
 *    timetable, timetables.jreast.co.jp/2612/train/110/111082.html).
 *    713.7 km: Ekitan's 361.9 km on from Sendai plus Tokyo – Sendai's 351.8.
 *  - Sendai – Shin-Aomori: ¥11,640 with a reserved seat (fare ¥6,600,
 *    charge ¥5,040), 361.9 km (Ekitan, ekitan.com/transit/fare/sf-1021/
 *    st-992). Minutes and stops from the same Hayabusa 5: Sendai 09:50,
 *    Morioka, Shin-Aomori 11:16. Its own line name, so a ride from Tokyo
 *    isn't priced as two tickets added together.
 *  - The reserved fares are the normal season's (jr-group.jp/hayabusa-ryokin/,
 *    October 2026). Ekitan gives the day's own: ¥200 less on JR's quiet days.
 *  - Shin-Aomori – Aomori, JR Ou Line: ¥200, 6 minutes, 3.9 km (Ekitan,
 *    sf-992/st-589); next stations (ja.wikipedia 新青森駅). Exact on the
 *    edge: the jr-east band is the Tokyo area's IC fares.
 *  - Nebutan shuttle bus: ¥300 a ride, ¥800 a day; one way round from
 *    Shin-Aomori east exit stand 3: the art museum 11 minutes, Sannai-
 *    Maruyama 13, the art museum again 15, Shin-Aomori 30; eight a day from
 *    Shin-Aomori, hourly from 10:00 to 17:00, with seven more on set days
 *    (Aomori city's timetable from 1 April 2026, city.aomori.aomori.jp
 *    .../2026_jp.pdf).
 *    The four a day from Aomori station's west exit aren't modelled.
 *    km ESTIMATED from the map.
 *  - Positions: OpenStreetMap (Nominatim); bus stops APPROXIMATE, by the
 *    places they serve.
 *
 *  Not here: the city buses, the Aoimori Railway, the ferries, the
 *  airport bus.
 *
 *  Every number here is a SEED VALUE. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";

const HAYABUSA = "Tohoku Shinkansen · Hayabusa";
const HAYABUSA_NORTH = "Tohoku Shinkansen · Hayabusa (Sendai–Shin-Aomori)";
const OU = "JR Ou Line";
const NEBUTAN = "Nebutan shuttle bus";
const c = "aomori-city";

export const stations: Station[] = [
  { id: "shin-aomori", name: "Shin-Aomori", nameJa: "新青森", cityId: c, lat: 40.8281, lon: 140.6935, lines: [HAYABUSA, HAYABUSA_NORTH, OU] },
  { id: "aomori", name: "Aomori", nameJa: "青森", cityId: c, lat: 40.8289, lon: 140.7336, lines: [OU] },
  { id: "nebutan-shin-aomori", name: "Shin-Aomori East Exit (Nebutan bus)", nameJa: "新青森駅東口（ねぶたん号）", cityId: c, lat: 40.8285, lon: 140.6945, lines: [NEBUTAN] },
  { id: "kenritsu-bijutsukan-mae", name: "Kenritsu Bijutsukan-mae", nameJa: "県立美術館前", cityId: c, lat: 40.8085, lon: 140.7005, lines: [NEBUTAN] },
  { id: "sannai-maruyama-iseki-mae", name: "Sannai-Maruyama Iseki-mae", nameJa: "三内丸山遺跡前", cityId: c, lat: 40.8105, lon: 140.6985, lines: [NEBUTAN] },
];

const e = (partial: Omit<Edge, "mode"> & { mode?: Edge["mode"] }): Edge => ({ mode: "rail", stops: 1, ...partial });
/** One way only: the bus goes round its loop the one way. */
const loop = (from: string, to: string, km: number, minutes: number): Edge =>
  e({ from, to, line: NEBUTAN, mode: "bus", operator: "nebutan", km, minutes, stops: 1,
    note: "One way round the loop; ¥300 a ride, ¥800 for a day. Hourly from Shin-Aomori, 10:00 to 17:00, with extra runs on set days." });

export const edges: Edge[] = [
  ...bothWays(e({ from: "tokyo", to: "shin-aomori", line: HAYABUSA, operator: "jr-east", km: 713.7, minutes: 178, stops: 4, fareJpy: 18110,
    note: "All seats reserved; the price varies a little with the season." })),
  ...bothWays(e({ from: "sendai", to: "shin-aomori", line: HAYABUSA_NORTH, operator: "jr-east", km: 361.9, minutes: 86, stops: 2, fareJpy: 11640,
    note: "All seats reserved; the price varies a little with the season." })),
  ...bothWays(e({ from: "shin-aomori", to: "aomori", line: OU, operator: "jr-east", km: 3.9, minutes: 6, fareJpy: 200 })),
  ...bothWays(e({ from: "shin-aomori", to: "nebutan-shin-aomori", line: "walk", mode: "walk", km: 0.1, minutes: 3 })),
  loop("nebutan-shin-aomori", "kenritsu-bijutsukan-mae", 2.6, 11),
  loop("kenritsu-bijutsukan-mae", "sannai-maruyama-iseki-mae", 0.3, 2),
  loop("sannai-maruyama-iseki-mae", "kenritsu-bijutsukan-mae", 0.3, 2),
  loop("kenritsu-bijutsukan-mae", "nebutan-shin-aomori", 2.6, 15),
];
