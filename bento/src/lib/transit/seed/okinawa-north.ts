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
 *  Okinawa stays a stub on live until flights reach it. */
import type { Edge, Station } from "../types";

export const YKB_KENCHO = "Yanbaru Express · Airport line (Kencho-kitaguchi–Kinen-koen-mae)";
export const YKB_AIRPORT = "Yanbaru Express · Airport line (Naha Airport–Kinen-koen-mae)";
export const YKB_KENCHO_CASTLE = "Yanbaru Express · Airport line (Kencho-kitaguchi–Nakijin Castle)";
export const YKB_AIRPORT_CASTLE = "Yanbaru Express · Airport line (Naha Airport–Nakijin Castle)";
const YKB_NAKIJIN = "Yanbaru Express · Airport line (Kinen-koen-mae–Nakijin Castle)";

export const stations: Station[] = [
  { id: "kinen-koen-mae", name: "Kinen-koen-mae (Ocean Expo Park)", nameJa: "記念公園前", cityId: "motobu", lat: 26.6905, lon: 127.8795, lines: [YKB_KENCHO, YKB_AIRPORT, YKB_NAKIJIN] },
  { id: "nakijin-castle-entrance", name: "Nakijin Castle entrance", nameJa: "今帰仁城跡入口", cityId: "motobu", lat: 26.6997, lon: 127.9301, lines: [YKB_KENCHO_CASTLE, YKB_AIRPORT_CASTLE, YKB_NAKIJIN] },
];

/** One way: minutes, stops (the arrivals, the destination included), note. */
type Way = [minutes: number, stops: number, note: string];
const pair = (from: string, to: string, line: string, km: number, fareJpy: number, there: Way, back: Way): Edge[] => [
  { from, to, line, mode: "bus", operator: "yanbaru-express", km, minutes: there[0], stops: there[1], fareJpy, note: there[2] },
  { from: to, to: from, line, mode: "bus", operator: "yanbaru-express", km, minutes: back[0], stops: back[1], fareJpy, note: back[2] },
];

const FROM_KENCHO = "Board at Kencho-kitaguchi (県庁北口), a few minutes from Kenchomae station. Buses are one to two and a half hours apart: 6:40, 8:40 and 10:20 in the morning. A rest stop on the way.";
const FROM_AIRPORT = "From the domestic terminal's stop 1; the first is at 10:10. A rest stop on the way.";
const BACK_PARK = "The last Yanbaru Express bus to Naha leaves Kinen-koen-mae at 17:15, before the aquarium closes. Other companies' buses run from the same stop, with their own tickets. Traffic can make it late.";
const BACK_CASTLE = "The last Yanbaru Express bus to Naha leaves the entrance stop at 16:58. Traffic can make it late.";
const CASTLE_STOP = "Some buses also call at the castle's own stop (今帰仁城跡), nearer the gate.";

export const edges: Edge[] = [
  ...pair("kenchomae", "kinen-koen-mae", YKB_KENCHO, 85, 1900, [130, 23, FROM_KENCHO], [137, 22, BACK_PARK]),
  ...pair("naha-airport", "kinen-koen-mae", YKB_AIRPORT, 90, 2000, [140, 24, FROM_AIRPORT], [156, 23, BACK_PARK]),
  ...pair("kenchomae", "nakijin-castle-entrance", YKB_KENCHO_CASTLE, 91, 2000, [147, 27, `${FROM_KENCHO} ${CASTLE_STOP}`], [154, 26, BACK_CASTLE]),
  ...pair("naha-airport", "nakijin-castle-entrance", YKB_AIRPORT_CASTLE, 96, 2100, [157, 28, `${FROM_AIRPORT} ${CASTLE_STOP}`], [172, 27, BACK_CASTLE]),
  ...pair("kinen-koen-mae", "nakijin-castle-entrance", YKB_NAKIJIN, 6, 300, [17, 4, CASTLE_STOP], [17, 4, CASTLE_STOP]),
];
