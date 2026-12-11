/** Shirakawa-go, hand-seeded: the highway bus from Kanazawa. No train goes
 *  there. Everything in the village is on foot from the bus terminal.
 *
 *  Sources (read December 2026):
 *  - Times, fares and which buses need a booking: the timetable at
 *    japan-guide.com/bus/shirakawago.html ("as of December 1, 2026"); the
 *    ¥2,900 fare from that date also at watabi.org, and "予約制" on every
 *    Kanazawa bus on hokutetsu.co.jp/highway-bus/takayama.
 *  - Position of the terminal: OpenStreetMap (© OpenStreetMap
 *    contributors, ODbL). The km is a straight line, and the fare is exact,
 *    so nothing is priced from it.
 *
 *  Not here: the buses from Takayama (not in Bento's network yet), Nagoya
 *  and Toyama, and those on to Gokayama.
 *
 *  Every number here is a SEED VALUE: check after each timetable change.
 *  No ODPT data, no Google Maps data. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";

const BUS = "Shirakawa-go Highway Bus";

export const stations: Station[] = [
  { id: "shirakawa-go", name: "Shirakawa-go Bus Terminal", nameJa: "白川郷バスターミナル", cityId: "shirakawa-go", lat: 36.262, lon: 136.9069, lines: [BUS] },
];

export const edges: Edge[] = [
  // 75 to 85 minutes, by whether it calls at Gokayama: the longer. About
  // ten a day each way.
  ...bothWays({ from: "kanazawa", to: "shirakawa-go", line: BUS, mode: "bus", operator: "nohi-bus", km: 42.1, minutes: 85, stops: 1, fareJpy: 2900,
    note: "Every seat is reserved and buses fill up: book both ways, from a month ahead. There are about ten a day, the last one back leaves in the early evening, and one or two a day don't stop here. In Kanazawa it goes from the west side of the station." }),
];
