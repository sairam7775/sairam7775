/** Motobu, hand-seeded: Yanbaru Express Bus's airport line from Naha to the
 *  Churaumi Aquarium's stop (Kinen-koen-mae) and on to Nakijin Castle.
 *
 *  Sources, read 24 December 2026: the airport line's timetables both ways
 *  (valid from 1 November 2025, yanbaru-expressbus.com time-d.pdf and
 *  time-u.pdf) and its fare triangle (251101-fare.pdf); the aquarium's
 *  access page and its bus tables of 1 April 2026, where the 117 and the
 *  Okinawa Airport Shuttle also run (the last 117 leaves at 17:22).
 *
 *  The bus stops at 県庁北口, beside Kenchomae station, so the edge starts at
 *  the Yui Rail station; the airport stop is the domestic terminal's.
 *  Minutes: the slowest bus each way, as yaeyama.ts does (to the aquarium's
 *  stop 125–130 from Kencho-kitaguchi and 135–140 from the airport; back
 *  131–137 and 146–156). One bus runs through to the castle, so Naha has its
 *  own edges there at the through fare; every pair is its own line name.
 *  Stops count the destination; the buses back skip stop 6 (Omoromachi
 *  Ekimae). Positions: the stops from OpenStreetMap; km approximate.
 *
 *  Kouri Island, read 25 December 2026: Tokyo Bus's TK06 (Junglia Express)
 *  from Naha, by its table of 24 July 2026 (tokyobus.jp/okinawa
 *  tk06-timetable2026.pdf), and Yanbaru Express's Three Islands line from
 *  Nakijin's village office, by its sheet of 1 November 2025
 *  (251101-santo.pdf: times and fare triangle). The two Yanbaru lines meet at
 *  the village office, where the island bus waits for the airport line's. The
 *  island loop runs one way: Sorahashi, Tokei-hama, the tower, Sorahashi. The
 *  three weekday buses that run on to the castle aren't stored, nor TK06's
 *  stop at Junglia. The ride back from the tower changes at
 *  Sorahashi, where the bus can stand for up to half an hour.
 *  Okinawa stays a stub on live until flights reach it. */
import type { Edge, Station } from "../types";

export const YKB_KENCHO = "Yanbaru Express · Airport line (Kencho-kitaguchi–Kinen-koen-mae)";
export const YKB_AIRPORT = "Yanbaru Express · Airport line (Naha Airport–Kinen-koen-mae)";
export const YKB_KENCHO_CASTLE = "Yanbaru Express · Airport line (Kencho-kitaguchi–Nakijin Castle)";
export const YKB_AIRPORT_CASTLE = "Yanbaru Express · Airport line (Naha Airport–Nakijin Castle)";
const YKB_NAKIJIN = "Yanbaru Express · Airport line (Kinen-koen-mae–Nakijin Castle)";
const YKB_KENCHO_OFFICE = "Yanbaru Express · Airport line (Kencho-kitaguchi–Nakijin village office)";
const YKB_AIRPORT_OFFICE = "Yanbaru Express · Airport line (Naha Airport–Nakijin village office)";
const YKB_PARK_OFFICE = "Yanbaru Express · Airport line (Kinen-koen-mae–Nakijin village office)";
const YKB_CASTLE_OFFICE = "Yanbaru Express · Airport line (Nakijin Castle–Nakijin village office)";
const TK06_KENCHO = "Tokyo Bus · TK06 Junglia Express (Kokusai-dori Iriguchi–Kouri Island)";
const TK06_AIRPORT = "Tokyo Bus · TK06 Junglia Express (Naha Airport–Kouri Island)";
const ISLANDS = "Yanbaru Express · Three Islands line (Nakijin village office–Sorahashi)";
const ISLANDS_TOKEI = "Yanbaru Express · Three Islands line (Nakijin village office–Tokei-hama)";
const ISLANDS_TOWER = "Yanbaru Express · Three Islands line (Nakijin village office–Kouri Ocean Tower)";
const LOOP_1 = "Yanbaru Express · Three Islands line (Sorahashi–Tokei-hama)";
const LOOP_2 = "Yanbaru Express · Three Islands line (Tokei-hama–Kouri Ocean Tower)";
const LOOP_3 = "Yanbaru Express · Three Islands line (Kouri Ocean Tower–Sorahashi)";
const LOOP_TOWER = "Yanbaru Express · Three Islands line (Sorahashi–Kouri Ocean Tower)";
const LOOP_TOKEI = "Yanbaru Express · Three Islands line (Tokei-hama–Sorahashi)";

export const stations: Station[] = [
  { id: "kinen-koen-mae", name: "Kinen-koen-mae (Ocean Expo Park)", nameJa: "記念公園前", cityId: "motobu", lat: 26.6905, lon: 127.8795, lines: [YKB_KENCHO, YKB_AIRPORT, YKB_NAKIJIN, YKB_PARK_OFFICE] },
  { id: "nakijin-castle-entrance", name: "Nakijin Castle entrance", nameJa: "今帰仁城跡入口", cityId: "motobu", lat: 26.6997, lon: 127.9301, lines: [YKB_KENCHO_CASTLE, YKB_AIRPORT_CASTLE, YKB_NAKIJIN, YKB_CASTLE_OFFICE] },
  { id: "nakijin-village-office", name: "Nakijin village office", nameJa: "今帰仁村役場", cityId: "motobu", lat: 26.6831, lon: 127.9727, lines: [YKB_KENCHO_OFFICE, YKB_AIRPORT_OFFICE, YKB_PARK_OFFICE, YKB_CASTLE_OFFICE, ISLANDS, ISLANDS_TOKEI, ISLANDS_TOWER] },
  { id: "kouri-sorahashi", name: "Sorahashi (Kouri Island)", nameJa: "古宇利島の駅ソラハシ", cityId: "motobu", lat: 26.6963, lon: 128.0192, lines: [TK06_KENCHO, TK06_AIRPORT, ISLANDS, LOOP_1, LOOP_3, LOOP_TOWER, LOOP_TOKEI] },
  { id: "tokei-hama", name: "Tokei-hama / Heart Rock", nameJa: "トケイ浜・ハートロック", cityId: "motobu", lat: 26.7104, lon: 128.0156, lines: [ISLANDS_TOKEI, LOOP_1, LOOP_2, LOOP_TOKEI] },
  { id: "kouri-ocean-tower-stop", name: "Kouri Ocean Tower", nameJa: "古宇利オーシャンタワー", cityId: "motobu", lat: 26.6996, lon: 128.0245, lines: [ISLANDS_TOWER, LOOP_2, LOOP_3, LOOP_TOWER] },
];

/** One way: minutes, stops (the arrivals, the destination included), note. */
type Way = [minutes: number, stops: number, note: string];
const oneWay = (from: string, to: string, line: string, km: number, fareJpy: number, [minutes, stops, note]: Way, operator = "yanbaru-express"): Edge =>
  ({ from, to, line, mode: "bus", operator, km, minutes, stops, fareJpy, note });
const pair = (from: string, to: string, line: string, km: number, fareJpy: number, there: Way, back: Way, operator?: string): Edge[] => [
  oneWay(from, to, line, km, fareJpy, there, operator),
  oneWay(to, from, line, km, fareJpy, back, operator),
];

const FROM_KENCHO = "Board at Kencho-kitaguchi (県庁北口), a few minutes from Kenchomae station. Buses are one to two and a half hours apart: 6:40, 8:40 and 10:20 in the morning. A rest stop on the way.";
const FROM_AIRPORT = "From the domestic terminal's stop 1; the first is at 10:10. A rest stop on the way.";
const BACK_PARK = "The last Yanbaru Express bus to Naha leaves Kinen-koen-mae at 17:15, before the aquarium closes. Other companies' buses run from the same stop, with their own tickets. Traffic can make it late.";
const BACK_CASTLE = "The last Yanbaru Express bus to Naha leaves the entrance stop at 16:58. Traffic can make it late.";
const CASTLE_STOP = "Some buses also call at the castle's own stop (今帰仁城跡), nearer the gate.";
const TO_OFFICE = "Change here for the Three Islands line to Kouri Island, which waits for this bus unless it is very late.";
const FROM_OFFICE = "The last Yanbaru Express bus to Naha leaves the village office at 16:50. Traffic can make it late.";
const TK06_OUT = "Only two a day: 9:10 and 11:00 from Kokusai-dori Iriguchi (in front of Palette Kumoji, beside Kenchomae station). No booking, first come; the price is the same to Junglia. Traffic can make it very late. Or take the Yanbaru Express to Nakijin village office (¥1,800, more buses) and change to the Three Islands line (¥400).";
const TK06_OUT_AIRPORT = "Only one a day, at 11:15 from the domestic terminal's stop 1. No booking, first come. Traffic can make it very late.";
const TK06_BACK = "Only two a day, at 15:35 and 17:05 from Sorahashi. No booking, first come. Traffic can make it very late.";
const TO_KOURI = "Seven a day at weekends, ten on weekdays; the first at 8:05, the last at 17:20, sometimes over two hours apart. Check the times before you go.";
const FROM_KOURI = "Seven a day at weekends, ten on weekdays; the last leaves Sorahashi at 18:10, too late for a Yanbaru Express bus on to the aquarium or Naha: for those take the 16:30.";
const ROUND = "The island bus goes one way round (Sorahashi, Tokei-hama, the tower, Sorahashi), seven a day at weekends and ten on weekdays, sometimes over two hours apart. The last island bus that meets a Yanbaru Express to the aquarium or Naha leaves Tokei-hama at 16:10 and the tower at 16:15.";

export const edges: Edge[] = [
  ...pair("kenchomae", "kinen-koen-mae", YKB_KENCHO, 85, 1900, [130, 23, FROM_KENCHO], [137, 22, BACK_PARK]),
  ...pair("naha-airport", "kinen-koen-mae", YKB_AIRPORT, 90, 2000, [140, 24, FROM_AIRPORT], [156, 23, BACK_PARK]),
  ...pair("kenchomae", "nakijin-castle-entrance", YKB_KENCHO_CASTLE, 91, 2000, [147, 27, `${FROM_KENCHO} ${CASTLE_STOP}`], [154, 26, BACK_CASTLE]),
  ...pair("naha-airport", "nakijin-castle-entrance", YKB_AIRPORT_CASTLE, 96, 2100, [157, 28, `${FROM_AIRPORT} ${CASTLE_STOP}`], [172, 27, BACK_CASTLE]),
  ...pair("kinen-koen-mae", "nakijin-castle-entrance", YKB_NAKIJIN, 6, 300, [17, 4, CASTLE_STOP], [17, 4, CASTLE_STOP]),
  ...pair("kenchomae", "nakijin-village-office", YKB_KENCHO_OFFICE, 96, 1800, [155, 29, `${FROM_KENCHO} ${TO_OFFICE}`], [162, 28, FROM_OFFICE]),
  ...pair("naha-airport", "nakijin-village-office", YKB_AIRPORT_OFFICE, 101, 1900, [165, 30, `${FROM_AIRPORT} ${TO_OFFICE}`], [180, 29, FROM_OFFICE]),
  ...pair("kinen-koen-mae", "nakijin-village-office", YKB_PARK_OFFICE, 11, 450, [25, 6, TO_OFFICE], [25, 6, "The last Yanbaru Express bus leaves the village office at 16:50."]),
  ...pair("nakijin-castle-entrance", "nakijin-village-office", YKB_CASTLE_OFFICE, 5, 250, [8, 2, TO_OFFICE], [8, 2, "The last Yanbaru Express bus leaves the village office at 16:50."]),
  ...pair("kenchomae", "kouri-sorahashi", TK06_KENCHO, 95, 2500, [150, 3, TK06_OUT], [150, 3, TK06_BACK], "tokyo-bus"),
  ...pair("naha-airport", "kouri-sorahashi", TK06_AIRPORT, 95, 2500, [135, 2, TK06_OUT_AIRPORT], [135, 2, TK06_BACK], "tokyo-bus"),
  ...pair("nakijin-village-office", "kouri-sorahashi", ISLANDS, 9, 400, [15, 5, TO_KOURI], [15, 5, FROM_KOURI]),
  oneWay("nakijin-village-office", "tokei-hama", ISLANDS_TOKEI, 11, 500, [20, 6, TO_KOURI]),
  oneWay("nakijin-village-office", "kouri-ocean-tower-stop", ISLANDS_TOWER, 14, 550, [25, 7, TO_KOURI]),
  oneWay("kouri-sorahashi", "tokei-hama", LOOP_1, 2, 200, [5, 1, ROUND]),
  oneWay("tokei-hama", "kouri-ocean-tower-stop", LOOP_2, 2, 200, [5, 1, ROUND]),
  oneWay("kouri-ocean-tower-stop", "kouri-sorahashi", LOOP_3, 1, 200, [5, 1, ROUND]),
  oneWay("kouri-sorahashi", "kouri-ocean-tower-stop", LOOP_TOWER, 4, 200, [10, 2, ROUND]),
  oneWay("tokei-hama", "kouri-sorahashi", LOOP_TOKEI, 3, 200, [10, 2, ROUND]),
];
