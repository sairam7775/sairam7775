/** Matsumoto, hand-seeded: the Azusa from Shinjuku and the Shinano from
 *  Nagoya, both on the Chuo Line, to the castle town.
 *
 *  Joined to the Tokyo seed at Shinjuku and to the Takayama seed at Nagoya.
 *
 *  Sources (read December 2026):
 *  - Shinjuku – Matsumoto, the Azusa: ¥6,730 (fare ¥4,180, limited
 *    express charge ¥2,550), 225.1 km (Ekitan, ekitan.com/transit/fare/
 *    sf-2334/st-3726). Minutes and stops from the Azusa 1: Shinjuku 07:00,
 *    Tachikawa, Hachioji, Otsuki, Kofu, Nirasaki, Kobuchizawa, Chino,
 *    Kami-Suwa, Okaya, Shiojiri, Matsumoto 09:38 (JR East timetable,
 *    timetables.jreast.co.jp/2612/train/005/008041.html). Every seat can be
 *    reserved; a seat-unassigned ticket uses any empty one.
 *  - Nagoya – Matsumoto, the Shinano: ¥5,630 with an unreserved seat (fare
 *    ¥3,430, charge ¥2,200; a reserved seat ¥330 more), 188.1 km (Ekitan,
 *    sf-4455/st-3726). The Shinano 5: Nagoya 09:00, Chikusa, Tajimi,
 *    Nakatsugawa, Kiso-Fukushima, Shiojiri, Matsumoto 11:05 (JR East
 *    timetable, timetables.jreast.co.jp/2612/train/015/019991.html). From
 *    25 December to 5 January it runs with every seat reserved (same page).
 *  - Positions: OpenStreetMap (Nominatim).
 *
 *  Not here: the Town Sneaker loop buses, the Alpico Kamikochi Line, the
 *  Oito Line, the Shinano on to Nagano.
 *
 *  Every number here is a SEED VALUE. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";

export const AZUSA = "JR Chuo Line · Azusa";
export const SHINANO = "JR Chuo Line · Shinano";

export const stations: Station[] = [
  { id: "matsumoto", name: "Matsumoto", nameJa: "松本", cityId: "matsumoto", lat: 36.2307, lon: 137.9642, lines: [AZUSA, SHINANO, "JR Shinonoi Line · Shinano (Matsumoto–Nagano)"] },
];

export const edges: Edge[] = [
  ...bothWays({ from: "shinjuku", to: "matsumoto", line: AZUSA, mode: "rail", operator: "jr-east", km: 225.1, minutes: 158, stops: 11, fareJpy: 6730,
    note: "Every seat can be reserved; a seat-unassigned ticket lets you take any empty one." }),
  ...bothWays({ from: "nagoya", to: "matsumoto", line: SHINANO, mode: "rail", operator: "jr-central", km: 188.1, minutes: 125, stops: 6, fareJpy: 5630,
    note: "Unreserved; a reserved seat costs ¥330 more. From 25 December to 5 January every seat is reserved." }),
];
