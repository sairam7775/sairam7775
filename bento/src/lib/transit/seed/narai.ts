/** Narai, hand-seeded: the post town's station on the Chuo Line, with
 *  Yabuhara (where the walk over the Torii Pass starts) and Kiso-Hirasawa
 *  (the lacquerware town) one stop either side. Joined to Matsumoto's seed at
 *  Matsumoto and to the Kiso Valley's at Nakatsugawa.
 *
 *  Sources (read 31 December 2026):
 *  - Trains: JR East's line timetables for the Chuo and Shinonoi Lines,
 *    January 2027 edition, weekdays and weekends both ways
 *    (timetables.jreast.co.jp/2701/timetable-v/116d1.html, 116d2, 116u1,
 *    116u2). Only local trains stop: every Shinano passes Narai, Yabuhara and
 *    Kiso-Hirasawa. Weekday and weekend times are the same. Yahoo's station
 *    timetables for Narai agree (transit.yahoo.co.jp/timetable/24287/1351
 *    and /1350, from the JR timetable of January 2027).
 *  - Fares and km (Ekitan): Matsumoto – Narai ¥610, 34.4 km (sf-3726/
 *    st-3653); Nakatsugawa – Narai ¥1,340, 73.8 km (sf-4436/st-3653);
 *    Narai – Yabuhara ¥200, 6.6 km (sf-3653/st-3772); Narai – Kiso-Hirasawa
 *    ¥150, 1.8 km (sf-3653/st-3474).
 *  - Minutes: the middle of each way's trains in that timetable. Each
 *    train's own times are in engine/timed-rides.ts.
 *  - Positions: OpenStreetMap (Nominatim).
 *
 *  The hub is Narai itself: nine to eleven trains a day each way that run
 *  through to Matsumoto or Nakatsugawa, often two hours or more apart and up
 *  to about three and a quarter (19:36 to 22:51 towards Matsumoto). From Nagoya the way in is the Shinano to
 *  Nakatsugawa and the local up the valley.
 *
 *  Not here: Kiso-Fukushima and Shiojiri, where a change from the Shinano is
 *  quicker than Bento's way by Nakatsugawa; the trains that stop short at
 *  Kiso-Fukushima, Agematsu or Shiojiri; the local stopping at Nagiso on its
 *  way to Nakatsugawa (Bento changes at Nakatsugawa instead); the
 *  Narakawa community bus.
 *
 *  Every number here is a SEED VALUE. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";

const c = "narai";
const LOCAL = "JR Chuo Line · Local (Matsumoto–Nakatsugawa)";

export const stations: Station[] = [
  { id: "narai", name: "Narai", nameJa: "奈良井", cityId: c, lat: 35.9691, lon: 137.8155, lines: [LOCAL] },
  { id: "yabuhara", name: "Yabuhara", nameJa: "藪原", cityId: c, lat: 35.9309, lon: 137.7848, lines: [LOCAL] },
  { id: "kiso-hirasawa", name: "Kiso-Hirasawa", nameJa: "木曽平沢", cityId: c, lat: 35.9786, lon: 137.8312, lines: [LOCAL] },
];

const FEW = "Local trains only, often two hours or more apart: the Shinano doesn't stop here.";

const local = (from: string, to: string, minutes: number, km: number, stops: number, fareJpy: number): Edge =>
  ({ from, to, line: LOCAL, mode: "rail", operator: "jr-central", km, minutes, stops, fareJpy, note: FEW });

export const edges: Edge[] = [
  local("matsumoto", "narai", 58, 34.4, 10, 610),
  local("narai", "matsumoto", 48, 34.4, 10, 610),
  local("nakatsugawa", "narai", 88, 73.8, 15, 1340),
  local("narai", "nakatsugawa", 94, 73.8, 15, 1340),
  ...bothWays({ from: "narai", to: "yabuhara", line: LOCAL, mode: "rail", operator: "jr-central", km: 6.6, minutes: 6, stops: 1, fareJpy: 200, note: FEW }),
  local("narai", "kiso-hirasawa", 4, 1.8, 1, 150),
  local("kiso-hirasawa", "narai", 4, 1.8, 1, 150),
];
