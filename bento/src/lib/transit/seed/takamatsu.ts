/** Takamatsu, hand-seeded: the JR Marine Liner from Okayama across the Seto
 *  Ohashi bridge, the JR Kotoku Line to Ritsurin Garden and Yashima, the
 *  shuttle bus up Yashima, and Shikoku Kisen's ferry to Naoshima.
 *
 *  Joined to the Okayama seed at Okayama and the Naoshima seed at Miyanoura.
 *
 *  Sources (read December 2026):
 *  - Okayama – Takamatsu: the rapid Marine Liner, ¥1,660 (ticket and IC),
 *    53 minutes, 71.8 km, no change (Ekitan, ekitan.com/transit/fare/
 *    sf-6489/st-7200); 55 minutes in other published times, the larger
 *    kept. Its first car is double-deck with Green and reserved seats
 *    (jr-odekake.net/railroad/train/marineliner/). Operator JR Shikoku: JR West runs Okayama – Kojima, but one JR
 *    ticket covers the ride, exact on the edge.
 *  - JR Kotoku Line, locals: Takamatsu – Ritsurin-koen Kitaguchi ¥240, 5
 *    minutes, 3.2 km; Takamatsu – Yashima ¥280, 16 minutes, 9.5 km (Ekitan,
 *    sf-7200/st-7308 and st-7297); Ritsurin-koen Kitaguchi – Yashima ¥280,
 *    9 to 12 minutes (NAVITIME, Jorudan), the larger kept, km by
 *    difference. Each pair has its own exact edge. Takamatsu – Yashima
 *    direct (16 minutes) beats the way through Ritsurin-koen Kitaguchi
 *    (5 + 12), so it is never priced as two tickets; a test pins it.
 *  - Yashima summit shuttle (Kotoden Bus): JR Yashima – Yashima-sanjo ¥340,
 *    18 minutes up (fare table of 1 October 2026 and timetable of 18 July
 *    2026, kotoden.co.jp/publichtm/bus/rosen/yashima/). Six a day from JR
 *    Yashima on weekdays, more at weekends and in school holidays.
 *  - Ferry: Takamatsu Port – Miyanoura ¥680, about 50 minutes out and 60
 *    back, one edge each way, five a day each way; the port is about 5
 *    minutes' walk from JR Takamatsu (shikokukisen.com/takamatsu-miyanoura/).
 *  - Positions: OpenStreetMap (Nominatim); the ferry terminal APPROXIMATE.
 *
 *  Km for the bus and the ferry are ESTIMATED from the map.
 *
 *  Not here: Kotoden's trains (Ritsurin-koen, Kotoden-Yashima, Yakuri,
 *  Kotohira), the shuttle's stops at Kotoden-Yashima and Shikoku-mura and
 *  its weekend run from Takamatsu Station, the high-speed boat to Naoshima
 *  (¥1,590, 30 minutes, three a day), the ferries to Megijima, Shodoshima
 *  and Teshima, the airport bus, the Sunrise Seto. From anywhere but
 *  Okayama the fare is two tickets, via Okayama.
 *
 *  Every number here is a SEED VALUE. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";

const MARINE = "JR Marine Liner";
const KOTOKU = "JR Kotoku Line";
const SHUTTLE = "Yashima summit shuttle";
/** Its own name, not the Uno boat's: Uno → Miyanoura → Takamatsu is two
 *  boats and two tickets, a change at Naoshima. */
const FERRY = "Shikoku Kisen ferry (Takamatsu)";
const c = "takamatsu-city";
const FERRY_NOTE = "Five a day each way, about 50 minutes to Naoshima and 60 back. No reservations: buy the ticket at the port.";

export const stations: Station[] = [
  { id: "takamatsu", name: "Takamatsu", nameJa: "高松", cityId: c, lat: 34.3507, lon: 134.0469, lines: [MARINE, KOTOKU] },
  { id: "takamatsu-port", name: "Takamatsu Port (ferries)", nameJa: "高松港", cityId: c, lat: 34.3540, lon: 134.0475, lines: [FERRY] },
  { id: "ritsurin-koen-kitaguchi", name: "Ritsurin-koen Kitaguchi", nameJa: "栗林公園北口", cityId: c, lat: 34.3340, lon: 134.0417, lines: [KOTOKU] },
  { id: "yashima", name: "Yashima", nameJa: "屋島", cityId: c, lat: 34.3366, lon: 134.1092, lines: [KOTOKU, SHUTTLE] },
  { id: "yashima-sanjo", name: "Yashima-sanjo (summit)", nameJa: "屋島山上", cityId: c, lat: 34.3582, lon: 134.1023, lines: [SHUTTLE] },
];

const e = (partial: Omit<Edge, "mode"> & { mode?: Edge["mode"] }): Edge => ({ mode: "rail", stops: 1, ...partial });

export const edges: Edge[] = [
  ...bothWays(e({ from: "okayama", to: "takamatsu", line: MARINE, operator: "jr-shikoku", km: 71.8, minutes: 55, stops: 6, fareJpy: 1660,
    note: "Rapid across the Seto Ohashi bridge. Unreserved, except the double-deck first car (Green and reserved seats, extra)." })),
  ...bothWays(e({ from: "takamatsu", to: "ritsurin-koen-kitaguchi", line: KOTOKU, operator: "jr-shikoku", km: 3.2, minutes: 5, stops: 1, fareJpy: 240 })),
  ...bothWays(e({ from: "takamatsu", to: "yashima", line: KOTOKU, operator: "jr-shikoku", km: 9.5, minutes: 16, stops: 4, fareJpy: 280 })),
  ...bothWays(e({ from: "ritsurin-koen-kitaguchi", to: "yashima", line: KOTOKU, operator: "jr-shikoku", km: 6.3, minutes: 12, stops: 3, fareJpy: 280 })),
  ...bothWays(e({ from: "yashima", to: "yashima-sanjo", line: SHUTTLE, mode: "bus", operator: "kotoden-bus", km: 6.0, minutes: 18, fareJpy: 340,
    note: "About once an hour on weekdays, the last down from the summit before 17:00; more at weekends and in school holidays. Check the timetable." })),
  ...bothWays(e({ from: "takamatsu", to: "takamatsu-port", line: "walk", mode: "walk", km: 0.4, minutes: 5 })),
  e({ from: "takamatsu-port", to: "miyanoura", line: FERRY, mode: "ferry", operator: "shikoku-kisen", km: 13.5, minutes: 50, fareJpy: 680, note: FERRY_NOTE }),
  e({ from: "miyanoura", to: "takamatsu-port", line: FERRY, mode: "ferry", operator: "shikoku-kisen", km: 13.5, minutes: 60, fareJpy: 680, note: FERRY_NOTE }),
];
