/** Asahikawa, Biei and Furano, hand-seeded: the Lilac and Kamui from
 *  Sapporo, the Furano Line local through Biei and Naka-Furano, the Nemuro
 *  Line local from Takikawa, and the buses to the zoo, the Blue Pond and
 *  Shirogane Onsen, and Shin Furano Prince (Ningle Terrace).
 *
 *  One exact edge per station pair, each with its own line name, as for
 *  the Hokuto (sapporo.ts, noboribetsu.ts): no journey is priced as several
 *  tickets and no existing journey changes. A change from one Furano Line
 *  pair to another at Biei or Naka-Furano is waiting for the next train
 *  (NEXT_TRAIN_CHANGES in graph.ts), so the through edges stay the answer.
 *
 *  Sources, read 22 and 23 December 2026 (the review's src-abf/):
 *  - Trains: Ekitan route pages for 22 December 2026, the larger time of the
 *    daytime runs read each way. Lilac or Kamui Sapporo – Asahikawa ¥5,440
 *    (fare ¥3,080 and reserved seat ¥2,360), 85 minutes both ways, five
 *    stops; Sapporo – Takikawa ¥3,700, 52 and 53; Nemuro Line Takikawa –
 *    Furano ¥1,380, 59 both ways (about every two to three hours); Furano
 *    Line: Asahikawa – Biei ¥680, 34; Biei – Furano ¥800, 44 and 37;
 *    Asahikawa – Furano ¥1,380, 80 and 77 (the through train, its stop at
 *    Biei included); Asahikawa – Naka-Furano ¥1,380, 68 and 66; Biei –
 *    Naka-Furano ¥680, 32 and 26; Naka-Furano – Furano ¥320, 11 and 10.
 *    IC cards aren't accepted on the Furano Line (JR Hokkaido's FAQ).
 *  - Through fares are in fares.ts (Takikawa ¥4,760; New Chitose –
 *    Asahikawa ¥6,340). Sapporo – Biei is left as two tickets, ¥6,120: JR's
 *    through ticket is dearer, ¥6,320. Sapporo – Furano through Asahikawa
 *    (¥6,760 through) isn't listed: its row would share the Lilac ride with
 *    the New Chitose row, which the table can't hold (Codex), so it counts
 *    as ¥6,820; the quicker Takikawa route is the usual answer anyway.
 *  - Asahikawa Denkikido 41 and 47, Asahikawa Station – Asahiyama Zoo, about
 *    40 minutes, every 30, ¥670 (the zoo's access page).
 *  - Dohoku Bus 39 and 42, Biei Station – Shirogane Blue Pond entrance 22
 *    minutes (25 back), ¥800; Biei – Shirogane Onsen ¥900, 26 minutes (28
 *    back), its own edge (Dohoku's fare table, dohokubus.com/files/
 *    biei_shirogane.pdf, as Codex read it); the pond – onsen hop alone isn't
 *    priced; ten a day; on the regular timetable the last leaves Biei at
 *    17:15 and the pond at 18:05 (asahikawa-concierge.com, from Dohoku's
 *    timetable of 1 October 2026); fewer late buses on 31 December and a
 *    special timetable on 1 January (Dohoku's notice, as Codex read it).
 *  - Furano Bus, Furano Station – Shin Furano Prince Hotel: the year-round
 *    Lavender bus, ¥260, 17 minutes there and 20 back, the last back on its
 *    regular timetable at 15:55 (furanobus.jp; the fare as Codex read it
 *    from NAVITIME). The winter ski area line (flat ¥500, 1 December – 31
 *    March) leaves the hotel for the station only at 12:00; after 15:55 only
 *    the winter shuttle, suspended 31 December – 2 January (the Furano
 *    tourism association's notice, as Codex read it). Dohoku's year-end
 *    notices: on 31 December and 2 January its buses stop leaving the
 *    route's origin at 17:00, so the last back leaves Shirogane Onsen at
 *    16:32 and the Blue Pond at 16:35 (NAVITIME's stop timetable, as Codex
 *    read it). The winter shuttles: Evening and Night (Furano tourism).
 *  - Read 25 December 2026 (the review's src-hkd2/). Bibaushi, for
 *    Shikisai-no-oka: Biei ¥320, 7 minutes; Furano ¥680, 30 there and 28
 *    back; Asahikawa ¥800, 43 (Ekitan). Bibaushi – Naka-Furano is WORKED
 *    OUT, not read: 16.7 km, in the fare band of a ¥470 ride of 18.3 km,
 *    about 21 minutes.
 *  - Dohoku Bus, timetable of 1 November 2025, every day: 70 and 81 from
 *    stop 8 at Asahikawa Station to Nagayama 2-jo 6-chome (Otokoyama), ¥330;
 *    the sheet prints 2-jo 4, one stop short. 62, 63 and 663 from 1-jo 8,
 *    six minutes' walk from the station, to Nagayama 6-jo 4-chome (the
 *    Ramen Village), ¥330, back to 1-jo 7. New Year has its own timetable.
 *    The Cheese Factory's bus (Furano Bus, Goryo Line) isn't seeded: three a
 *    day, at times that leave no visit.
 *  Positions: Wikidata for the stations; the bus stops beside the places
 *  they serve, APPROXIMATE; Shin Furano Prince APPROXIMATE.
 *
 *  Every number here is a SEED VALUE. */
import type { Edge, Station } from "../types";

const LILAC = "JR Limited Express Lilac or Kamui (Sapporo–Asahikawa)";
const LILAC_TAKIKAWA = "JR Limited Express Lilac or Kamui (Sapporo–Takikawa)";
const NEMURO = "JR Nemuro Line · Local (Takikawa–Furano)";
const FURANO_AB = "JR Furano Line · Local (Asahikawa–Biei)";
const FURANO_BF = "JR Furano Line · Local (Biei–Furano)";
const FURANO_AF = "JR Furano Line · Local (Asahikawa–Furano)";
const FURANO_AN = "JR Furano Line · Local (Asahikawa–Naka-Furano)";
const FURANO_BN = "JR Furano Line · Local (Biei–Naka-Furano)";
const FURANO_NF = "JR Furano Line · Local (Naka-Furano–Furano)";
const ZOO_BUS = "Asahikawa Denkikido · Asahiyama Zoo Line (41, 47)";
const SHIROGANE_BUS = "Dohoku Bus · Shirogane Line (39, 42)";
const FURANO_ABB = "JR Furano Line · Local (Asahikawa–Bibaushi)";
const FURANO_BB = "JR Furano Line · Local (Biei–Bibaushi)";
const FURANO_BBF = "JR Furano Line · Local (Bibaushi–Furano)";
const FURANO_BBN = "JR Furano Line · Local (Bibaushi–Naka-Furano)";
const NAGAYAMA_2 = "Dohoku Bus · to Nagayama 2-jo (70, 81)";
const NAGAYAMA_6 = "Dohoku Bus · Nagayama 6-jo Line (62, 63, 663)";
const PRINCE_BUS = "Furano Bus · to Shin Furano Prince Hotel";
const RESERVED = "All seats reserved; the price is with a reserved seat.";
const NO_IC = "IC cards aren't accepted on the Furano Line: buy a ticket or pay on board.";

export const stations: Station[] = [
  { id: "asahikawa", name: "Asahikawa", nameJa: "旭川", cityId: "asahikawa", lat: 43.763, lon: 142.359, lines: [LILAC, FURANO_AB, FURANO_AF, FURANO_AN, FURANO_ABB, ZOO_BUS, NAGAYAMA_2] },
  { id: "takikawa", name: "Takikawa", nameJa: "滝川", cityId: null, lat: 43.5551, lon: 141.9012, lines: [LILAC_TAKIKAWA, NEMURO] },
  { id: "biei", name: "Biei", nameJa: "美瑛", cityId: "biei", lat: 43.5911, lon: 142.4617, lines: [FURANO_AB, FURANO_BF, FURANO_BN, FURANO_BB, SHIROGANE_BUS] },
  { id: "naka-furano", name: "Naka-Furano", nameJa: "中富良野", cityId: "furano", lat: 43.406, lon: 142.421, lines: [FURANO_AN, FURANO_BN, FURANO_NF, FURANO_BBN] },
  { id: "furano", name: "Furano", nameJa: "富良野", cityId: "furano", lat: 43.3469, lon: 142.3913, lines: [NEMURO, FURANO_BF, FURANO_AF, FURANO_NF, FURANO_BBF, PRINCE_BUS] },
  { id: "asahiyama-zoo-bus", name: "Asahiyama Zoo bus stop", nameJa: "旭山動物園", cityId: "asahikawa", lat: 43.7681, lon: 142.4798, lines: [ZOO_BUS] },
  { id: "shirogane-blue-pond-bus", name: "Shirogane Blue Pond entrance", nameJa: "白金青い池入口", cityId: "biei", lat: 43.4936, lon: 142.614, lines: [SHIROGANE_BUS] },
  { id: "shirogane-onsen-bus", name: "Shirogane Onsen", nameJa: "白金温泉", cityId: "biei", lat: 43.4739, lon: 142.6382, lines: [SHIROGANE_BUS] },
  { id: "shin-furano-prince-bus", name: "Shin Furano Prince Hotel", nameJa: "新富良野プリンスホテル", cityId: "furano", lat: 43.3285, lon: 142.3505, lines: [PRINCE_BUS] },
  // Positions from OpenStreetMap.
  { id: "bibaushi", name: "Bibaushi", nameJa: "美馬牛", cityId: "biei", lat: 43.5376, lon: 142.4474, lines: [FURANO_ABB, FURANO_BB, FURANO_BBF, FURANO_BBN] },
  { id: "nagayama-2jo6-bus", name: "Nagayama 2-jo 6-chome", nameJa: "永山2条6丁目", cityId: "asahikawa", lat: 43.7945, lon: 142.4081, lines: [NAGAYAMA_2] },
  { id: "ichijo-8-bus", name: "1-jo 8-chome (Asahikawa city centre)", nameJa: "1条8丁目", cityId: "asahikawa", lat: 43.7655, lon: 142.3599, lines: [NAGAYAMA_6] },
  { id: "nagayama-6jo4-bus", name: "Nagayama 6-jo 4-chome", nameJa: "永山6条4丁目", cityId: "asahikawa", lat: 43.787, lon: 142.408, lines: [NAGAYAMA_6] },
];

const e = (partial: Omit<Edge, "mode"> & { mode?: Edge["mode"] }): Edge => ({ mode: "rail", stops: 1, ...partial });
/** One pair: `there` minutes from `from`, `back` minutes the other way. */
const pair = (from: string, to: string, line: string, km: number, there: number, back: number, stops: number, fareJpy: number, note?: string, mode: Edge["mode"] = "rail", operator = "jr-hokkaido"): Edge[] => [
  e({ from, to, line, mode, operator, km, minutes: there, stops, fareJpy, note }),
  e({ from: to, to: from, line, mode, operator, km, minutes: back, stops, fareJpy, note }),
];

export const edges: Edge[] = [
  ...pair("sapporo", "asahikawa", LILAC, 136.8, 85, 85, 5, 5440, RESERVED),
  ...pair("sapporo", "takikawa", LILAC_TAKIKAWA, 83.5, 52, 53, 3, 3700, RESERVED),
  ...pair("takikawa", "furano", NEMURO, 54.6, 59, 59, 6, 1380, "About every two to three hours: check the connection with the express at Takikawa, and the last train back."),
  ...pair("asahikawa", "biei", FURANO_AB, 23.8, 34, 34, 8, 680, `${NO_IC} Between Sapporo and Biei, either way, buy two paper tickets, Sapporo – Asahikawa and Asahikawa – Biei (¥6,120 with the express): cheaper than one through ticket (¥6,320).`),
  ...pair("biei", "furano", FURANO_BF, 31.0, 44, 37, 6, 800, NO_IC),
  ...pair("asahikawa", "furano", FURANO_AF, 54.8, 80, 77, 15, 1380, NO_IC),
  ...pair("asahikawa", "naka-furano", FURANO_AN, 47.3, 68, 66, 12, 1380, NO_IC),
  ...pair("biei", "naka-furano", FURANO_BN, 23.5, 32, 26, 3, 680, NO_IC),
  ...pair("naka-furano", "furano", FURANO_NF, 7.5, 11, 10, 2, 320, NO_IC),
  ...pair("asahikawa", "bibaushi", FURANO_ABB, 30.6, 43, 43, 9, 800, NO_IC),
  ...pair("biei", "bibaushi", FURANO_BB, 6.8, 7, 7, 1, 320, NO_IC),
  ...pair("bibaushi", "furano", FURANO_BBF, 24.2, 30, 28, 5, 680, NO_IC),
  ...pair("bibaushi", "naka-furano", FURANO_BBN, 16.7, 21, 21, 3, 470, NO_IC),
  ...pair("asahikawa", "nagayama-2jo6-bus", NAGAYAMA_2, 6.8, 26, 34, 14, 330, "From stop 8 in front of the station. Every 30 to 90 minutes in the day; the last direct bus back passes at about 19:28. New Year has its own timetable.", "bus", "dohoku-bus"),
  e({ from: "asahikawa", to: "ichijo-8-bus", line: "walk", mode: "walk", km: 0.45, minutes: 6 }),
  e({ from: "ichijo-8-bus", to: "asahikawa", line: "walk", mode: "walk", km: 0.45, minutes: 6 }),
  e({ from: "ichijo-8-bus", to: "nagayama-6jo4-bus", line: NAGAYAMA_6, mode: "bus", operator: "dohoku-bus", km: 6.2, minutes: 25, stops: 13, fareJpy: 330, note: "From stop 18, every 30 to 60 minutes. New Year has its own timetable." }),
  e({ from: "nagayama-6jo4-bus", to: "ichijo-8-bus", line: NAGAYAMA_6, mode: "bus", operator: "dohoku-bus", km: 6.2, minutes: 30, stops: 13, fareJpy: 330, note: "It stops at 1-jo 7, the next block. The last back leaves Nagayama 6-jo 4 at 20:34 at weekends, 20:35 on weekdays. New Year has its own timetable." }),
  ...pair("asahikawa", "asahiyama-zoo-bus", ZOO_BUS, 11.3, 40, 40, 20, 670, "From stop 6 in front of the station, about every 30 minutes.", "bus", "asahikawa-denkikido"),
  ...pair("biei", "shirogane-blue-pond-bus", SHIROGANE_BUS, 17, 22, 25, 10, 800, "About ten a day; on the regular timetable the last leaves Biei at 17:15 and the Blue Pond at 18:05. On 31 December and 2 January neither the 17:15 nor the 18:05 runs: the last back leaves the Blue Pond at 16:35. 1 January has a special timetable.", "bus", "dohoku-bus"),
  ...pair("biei", "shirogane-onsen-bus", SHIROGANE_BUS, 19.6, 26, 28, 11, 900, "About ten a day; check the last bus back. On 31 December and 2 January the last back leaves Shirogane Onsen at 16:32. 1 January has a special timetable.", "bus", "dohoku-bus"),
  e({ from: "shirogane-blue-pond-bus", to: "shirogane-onsen-bus", line: SHIROGANE_BUS, mode: "bus", operator: "dohoku-bus", km: 2.6, minutes: 4, stops: 1 }),
  e({ from: "shirogane-onsen-bus", to: "shirogane-blue-pond-bus", line: SHIROGANE_BUS, mode: "bus", operator: "dohoku-bus", km: 2.6, minutes: 3, stops: 1 }),
  ...pair("furano", "shin-furano-prince-bus", PRINCE_BUS, 5, 17, 20, 8, 260, "The Lavender bus, all year; the last back to the station leaves the hotel at 15:55. Later in winter, only the Evening and Night shuttles, on dated timetables: neither runs 31 December – 2 January, and the Evening Shuttle not on 30 and 31 January.", "bus", "furano-bus"),
];
