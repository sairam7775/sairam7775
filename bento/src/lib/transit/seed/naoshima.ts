/** Naoshima, hand-seeded: the JR Uno Line from Okayama to Uno, the walk to
 *  the port, Shikoku Kisen's ferry across to Miyanoura, the town bus to
 *  Honmura and Tsutsuji-so, and Benesse Art Site's free shuttle on to the
 *  museums.
 *
 *  Joined to the Okayama seed at Okayama.
 *
 *  Sources (read December 2026):
 *  - JR Okayama – Uno: ¥590, 32.8 km; 57 minutes on a through train, about
 *    50 with a change at Chayamachi (Yahoo! transit). The through train's,
 *    the larger, is stored.
 *  - Uno – Miyanoura: Shikoku Kisen (shikokukisen.com/uno-miyanoura/), ¥370
 *    since 1 February 2026, the ferry about 20 minutes (13 sailings a day
 *    each way), the passenger boat about 15 (a few a day, the same fare,
 *    ¥730 late at night). The ferry is stored. The terminal is about 5
 *    minutes' walk from Uno station.
 *  - Town bus: ¥100 a ride (its timetable of 1 April 2025, town.naoshima.
 *    lg.jp), Miyanoura to Nokyo-mae (Honmura) 5 to 6 minutes, on to
 *    Tsutsuji-so 8. Km ESTIMATED from the map.
 *  - Benesse's shuttle: free, Tsutsuji-so – Benesse House Museum – Lee Ufan
 *    Museum – Chichu, every 20 minutes on busy days (benesse-artsite.jp/
 *    access/naoshima/). It doesn't run on the museums' closing days, Mondays
 *    (its timetable, stay/FreeBus_timetable_jp.pdf). Minutes and km
 *    ESTIMATED from the map.
 *  - Positions: OpenStreetMap (Nominatim); Uno's ferry terminal and the
 *    Benesse House stop APPROXIMATE.
 *
 *  Not here: the boats from Takamatsu (¥680 ferry, ¥1,590 high-speed, about
 *  60 minutes; Takamatsu isn't seeded yet) and to Honmura, the Ryobi bus
 *  from Okayama to Uno, and the bus's other stops. Boats and buses run to a
 *  timetable, a few an hour at most; the island bus is small and fills on
 *  weekend afternoons.
 *
 *  Every number here is a SEED VALUE. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";

const UNO = "JR Uno Line";
const FERRY = "Shikoku Kisen ferry";
const BUS = "Naoshima town bus";
const SHUTTLE = "Benesse Art Site shuttle";
const c = "naoshima";

export const stations: Station[] = [
  { id: "uno", name: "Uno", nameJa: "宇野", cityId: null, lat: 34.4939, lon: 133.9537, lines: [UNO] },
  { id: "uno-port", name: "Uno Port", nameJa: "宇野港", cityId: null, lat: 34.4925, lon: 133.9560, lines: [FERRY] },
  { id: "miyanoura", name: "Miyanoura Port", nameJa: "宮浦港", cityId: c, lat: 34.4564, lon: 133.9741, lines: [FERRY, BUS] },
  { id: "nokyo-mae", name: "Nokyo-mae (Honmura)", nameJa: "農協前", cityId: c, lat: 34.4608, lon: 133.9975, lines: [BUS] },
  { id: "tsutsuji-so", name: "Tsutsuji-so", nameJa: "つつじ荘", cityId: c, lat: 34.4463, lon: 133.9973, lines: [BUS, SHUTTLE] },
  { id: "benesse-house", name: "Benesse House Museum", nameJa: "ベネッセハウス ミュージアム", cityId: c, lat: 34.4466, lon: 133.9925, lines: [SHUTTLE] },
  { id: "lee-ufan", name: "Lee Ufan Museum", nameJa: "李禹煥美術館", cityId: c, lat: 34.4491, lon: 133.9887, lines: [SHUTTLE] },
  { id: "chichu", name: "Chichu Art Museum", nameJa: "地中美術館", cityId: c, lat: 34.4478, lon: 133.9848, lines: [SHUTTLE] },
];

const e = (partial: Omit<Edge, "mode"> & { mode?: Edge["mode"] }): Edge => ({ mode: "rail", stops: 1, ...partial });
const shuttle = (from: string, to: string, km: number, minutes: number) =>
  bothWays(e({ from, to, line: SHUTTLE, mode: "bus", operator: "benesse-shuttle", km, minutes, fareJpy: 0, note: "Free. Doesn't run on the days Chichu and Lee Ufan close, usually Mondays: check the timetable." }));

export const edges: Edge[] = [
  ...bothWays(e({ from: "okayama", to: "uno", line: UNO, operator: "jr-west", km: 32.8, minutes: 57, stops: 13, fareJpy: 590 })),
  ...bothWays(e({ from: "uno", to: "uno-port", line: "walk", mode: "walk", km: 0.3, minutes: 5 })),
  ...bothWays(e({ from: "uno-port", to: "miyanoura", line: FERRY, mode: "ferry", operator: "shikoku-kisen", km: 6.5, minutes: 20, fareJpy: 370,
    note: "About 13 sailings a day each way; check the timetable. A few faster passenger boats, the same fare." })),
  ...bothWays(e({ from: "miyanoura", to: "nokyo-mae", line: BUS, mode: "bus", operator: "naoshima-bus", km: 3.0, minutes: 6, stops: 7 })),
  ...bothWays(e({ from: "nokyo-mae", to: "tsutsuji-so", line: BUS, mode: "bus", operator: "naoshima-bus", km: 2.5, minutes: 8, stops: 5 })),
  ...shuttle("tsutsuji-so", "benesse-house", 0.6, 3),
  ...shuttle("benesse-house", "lee-ufan", 0.6, 3),
  ...shuttle("lee-ufan", "chichu", 0.5, 3),
];
