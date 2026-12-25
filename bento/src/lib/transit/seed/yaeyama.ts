/** Ishigaki, Taketomi and Iriomote, hand-seeded: Karry Kanko's airport bus, Azuma
 *  Bus line 9 (the Kabira Resort Line) to Yaima Village and Kabira Bay, the
 *  ferry to Taketomi and the walk to its village.
 *
 *  Sources, read 23 December 2026: karrykanko.com/ishigaki/ (¥550, about 30
 *  minutes); Azuma Bus's line 9 fare triangle (from 1 April 2025) and its
 *  February 2026 timetables both ways; Yaeyama Kanko Ferry's operation page
 *  and Anei Kanko's timetable page and winter PDF (¥970 with the stage 4
 *  fuel surcharge, last sailing back 17:50); takekou.info on the walk from
 *  Taketomi's port to the village. The ferry takes 10–15 minutes on Anei's
 *  winter timetable and 15–20 on its route page: 20 here, for both companies.
 *  Each bus pair is its own line name (as Asahikawa's), so no ride is priced
 *  as two tickets.
 *
 *  Stops: line 9's timetable, counting the destination (16 to Yaima
 *  Village, 22 to Kabira Park). Positions: the port from Wikidata; the
 *  Yaima Village stop from Okinawa's bus-stop data and Taketomi's port at
 *  its passenger terminal (as Codex read them); the airport, the Kabira stop
 *  and Taketomi's village approximate, from the map. No flight into Ishigaki yet: it comes with the
 *  flight-or-ground chooser, so the cities stay stubs on live until then.
 *
 *  Read 25 December 2026: Azuma's lines 3 and 6 from the Bus Terminal to
 *  Tamatorizaki (fares from 1 April 2025, timetable of February 2026); the
 *  ferry to Ohara, ¥2,520 with either company, 45 minutes on Anei's winter
 *  timetable (40–45); Iriomote Island Transport's bus from Ohara Port to
 *  Yubu (from 1 October 2026: ¥450; 26 minutes on the 10:00, 31 back on the
 *  16:39). Boats and buses change in April. Positions from OpenStreetMap,
 *  except the Tamatorizaki stop (approximate); the Yubu bus's and the
 *  ferry's kilometres are estimates. */
import type { Edge, Station } from "../types";

const AIRPORT_BUS = "Karry Kanko · Airport direct bus";
const KABIRA_YAIMA = "Azuma Bus · Kabira Resort Line (9) (port–Yaima Village)";
const KABIRA_FULL = "Azuma Bus · Kabira Resort Line (9) (port–Kabira)";
const KABIRA_YK = "Azuma Bus · Kabira Resort Line (9) (Yaima Village–Kabira)";
const TAMATORI = "Azuma Bus · East coast lines (3 and 6) (Bus Terminal–Tamatorizaki)";
const OHARA_FERRY = "Iriomote (Ohara) ferry (Yaeyama Kanko Ferry or Anei Kanko)";
const YUBU_BUS = "Iriomote Island Transport · Local bus (Ohara Port–Yubu)";
const FERRY = "Taketomi ferry (Yaeyama Kanko Ferry or Anei Kanko)";

export const stations: Station[] = [
  { id: "ishigaki-airport", name: "New Ishigaki Airport", nameJa: "南ぬ島石垣空港", cityId: "ishigaki", lat: 24.3965, lon: 124.2449, lines: [AIRPORT_BUS] },
  { id: "ishigaki-port", name: "Ishigaki Port Ferry Terminal", nameJa: "石垣港離島ターミナル", cityId: "ishigaki", lat: 24.3372, lon: 124.1556, lines: [AIRPORT_BUS, KABIRA_YAIMA, KABIRA_FULL, FERRY, OHARA_FERRY] },
  { id: "ishigaki-bus-terminal", name: "Ishigaki Bus Terminal", nameJa: "バスターミナル", cityId: "ishigaki", lat: 24.3383, lon: 124.157, lines: [TAMATORI] },
  { id: "tamatorizaki-bus", name: "Tamatorizaki", nameJa: "玉取崎", cityId: "ishigaki", lat: 24.4922, lon: 124.2765, lines: [TAMATORI] },
  { id: "yaima-village-bus", name: "Yaima Village entrance", nameJa: "やいま村入口", cityId: "ishigaki", lat: 24.4034, lon: 124.1415, lines: [KABIRA_YAIMA, KABIRA_YK] },
  { id: "kabira-park-bus", name: "Kabira Park", nameJa: "川平公園前", cityId: "ishigaki", lat: 24.4497, lon: 124.1443, lines: [KABIRA_FULL, KABIRA_YK] },
  { id: "taketomi-port", name: "Taketomi Port", nameJa: "竹富港", cityId: "taketomi", lat: 24.3357, lon: 124.0936, lines: [FERRY] },
  { id: "taketomi-village", name: "Taketomi village", nameJa: "竹富集落", cityId: "taketomi", lat: 24.3247, lon: 124.0878, lines: [] },
  { id: "ohara-port", name: "Ohara Port", nameJa: "大原港", cityId: "iriomote", lat: 24.2719, lon: 123.8841, lines: [OHARA_FERRY, YUBU_BUS] },
  { id: "yubu-buffalo-bus", name: "Yubu buffalo cart stop", nameJa: "由布水牛車乗場", cityId: "iriomote", lat: 24.3449, lon: 123.927, lines: [YUBU_BUS] },
];

const e = (partial: Edge): Edge => partial;
/** One pair: `there` minutes from `from`, `back` the other way; `stops` is
 *  the arrivals on the way, the destination included (1 = non-stop). */
const pair = (from: string, to: string, line: string, mode: Edge["mode"], operator: string, km: number, there: number, back: number, fareJpy: number, note?: string, stops = 1): Edge[] => [
  e({ from, to, line, mode, operator, km, minutes: there, stops, fareJpy, note }),
  e({ from: to, to: from, line, mode, operator, km, minutes: back, stops, fareJpy, note }),
];

const LINE9 = "Six a day from the ferry terminal; the last back to it leaves Kabira Park at 17:19 (the 19:19 runs only to the downtown Bus Terminal, arriving 20:05).";

export const edges: Edge[] = [
  ...pair("ishigaki-airport", "ishigaki-port", AIRPORT_BUS, "bus", "karry-kanko", 15, 30, 30, 550, "About every 30 minutes, non-stop; the last leaves the airport at 19:05 and the port at 18:10."),
  ...pair("ishigaki-port", "yaima-village-bus", KABIRA_YAIMA, "bus", "azuma-bus", 13.2, 29, 30, 430, LINE9, 16),
  ...pair("ishigaki-port", "kabira-park-bus", KABIRA_FULL, "bus", "azuma-bus", 22.9, 42, 44, 770, LINE9, 22),
  ...pair("yaima-village-bus", "kabira-park-bus", KABIRA_YK, "bus", "azuma-bus", 9.7, 13, 14, 550, LINE9, 6),
  ...pair("ishigaki-port", "taketomi-port", FERRY, "ferry", "taketomi-ferry", 6, 20, 20, 970,
    "Two companies, the same fare; a ticket is for that company's boats only. The last back leaves at 17:50 on the winter timetable. The fare moves with the fuel surcharge. Rough seas and typhoons cancel sailings: check your company's status and its last boat back before leaving Ishigaki."),
  // About 15–20 minutes on foot (takekou.info); 20 here. Taketomijima
  // Kotsu's bus (¥300 a ride) meets the boats: an access tip, not an edge.
  { from: "taketomi-port", to: "taketomi-village", line: "walk", mode: "walk", km: 1.3, minutes: 20 },
  { from: "taketomi-village", to: "taketomi-port", line: "walk", mode: "walk", km: 1.3, minutes: 20 },
  // The Bus Terminal is about 100 metres from the ferry terminal.
  { from: "ishigaki-port", to: "ishigaki-bus-terminal", line: "walk", mode: "walk", km: 0.1, minutes: 3 },
  { from: "ishigaki-bus-terminal", to: "ishigaki-port", line: "walk", mode: "walk", km: 0.1, minutes: 3 },
  ...pair("ishigaki-bus-terminal", "tamatorizaki-bus", TAMATORI, "bus", "azuma-bus", 28.9, 56, 56, 1000,
    "Few buses. Every day: from the Bus Terminal at 11:20, 15:45 and 18:20, and back from Tamatorizaki at 14:09, 18:19 and 20:20.", 36),
  ...pair("ishigaki-port", "ohara-port", OHARA_FERRY, "ferry", "ohara-ferry", 31, 45, 45, 2520,
    "Two companies, the same fare; a ticket is for that company's boats only. On the winter timetable the last back leaves Ohara at 17:00 (Anei Kanko) or 17:10 (Yaeyama Kanko Ferry). The fare moves with the fuel surcharge. Rough seas and typhoons cancel sailings: check your company's status and its last boat back before leaving Ishigaki."),
  ...pair("ohara-port", "yubu-buffalo-bus", YUBU_BUS, "bus", "iriomote-kotsu", 13, 26, 31, 450,
    "Four a day, and they don't wait for the ferries. Winter timetable: from Ohara Port at 7:38, 10:00, 13:35 and 15:46; back from Yubu at 8:24, 11:03, 14:04 and 16:39. The 16:39 gets in at 17:10, too late for the last boat.", 5),
];
