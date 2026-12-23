/** Motobu, hand-seeded: Yanbaru Express Bus's airport line from Naha to the
 *  Churaumi Aquarium's stop (Kinen-koen-mae) and on to Nakijin Castle.
 *
 *  Sources, read 24 December 2026: the airport line's timetables both ways
 *  (valid from 1 November 2025, yanbaru-expressbus.com time-d.pdf and
 *  time-u.pdf) and its fare triangle (251101-fare.pdf); the aquarium's
 *  access page (the stop is about 10 minutes' walk from the aquarium).
 *
 *  The bus stops at 県庁北口, beside Kenchomae station, so the edge starts at
 *  the Yui Rail station; the airport stop is the domestic terminal's.
 *  Minutes: the usual daytime run (Kencho-kitaguchi 125 there, 135 back;
 *  the airport 135 there, 150 back; two afternoon runs take 5 minutes more).
 *  Nakijin: 17 minutes on the buses that call at the castle stop (今帰仁城跡),
 *  12 on those that don't; 17 here. Each pair is its own line name, so no
 *  ride is priced as two tickets. Stops count the destination: 23 from
 *  Kencho-kitaguchi, 24 from the airport, 4 to the castle entrance.
 *  Positions: the stops from OpenStreetMap. Okinawa stays a stub on live
 *  until flights reach it. */
import type { Edge, Station } from "../types";

export const YKB_KENCHO = "Yanbaru Express · Airport line (Kencho-kitaguchi–Kinen-koen-mae)";
export const YKB_AIRPORT = "Yanbaru Express · Airport line (Naha Airport–Kinen-koen-mae)";
const YKB_NAKIJIN = "Yanbaru Express · Airport line (Kinen-koen-mae–Nakijin Castle)";

export const stations: Station[] = [
  { id: "kinen-koen-mae", name: "Kinen-koen-mae (Ocean Expo Park)", nameJa: "記念公園前", cityId: "motobu", lat: 26.6905, lon: 127.8795, lines: [YKB_KENCHO, YKB_AIRPORT, YKB_NAKIJIN] },
  { id: "nakijin-castle-entrance", name: "Nakijin Castle entrance", nameJa: "今帰仁城跡入口", cityId: "motobu", lat: 26.6997, lon: 127.9301, lines: [YKB_NAKIJIN] },
];

const e = (partial: Edge): Edge => partial;
/** One pair: `there` minutes from `from`, `back` the other way; `stops` is
 *  the arrivals on the way, the destination included. */
const pair = (from: string, to: string, line: string, km: number, there: number, back: number, fareJpy: number, note: string, stops: number): Edge[] => [
  e({ from, to, line, mode: "bus", operator: "yanbaru-express", km, minutes: there, stops, fareJpy, note }),
  e({ from: to, to: from, line, mode: "bus", operator: "yanbaru-express", km, minutes: back, stops, fareJpy, note }),
];

const LAST_BACK = "The last bus back to Naha leaves Kinen-koen-mae at 17:15, before the aquarium closes. A rest stop on the way; traffic in Naha can make it late.";

export const edges: Edge[] = [
  ...pair("kenchomae", "kinen-koen-mae", YKB_KENCHO, 85, 125, 135, 1900,
    `Board at Kencho-kitaguchi (県庁北口), a few minutes from Kenchomae station; about hourly in the morning and afternoon. ${LAST_BACK}`, 23),
  ...pair("naha-airport", "kinen-koen-mae", YKB_AIRPORT, 90, 135, 150, 2000,
    `From the domestic terminal's stop 1. ${LAST_BACK}`, 24),
  ...pair("kinen-koen-mae", "nakijin-castle-entrance", YKB_NAKIJIN, 6, 17, 17, 300,
    "Some buses also call at the castle's own stop (今帰仁城跡), nearer the gate.", 4),
];
