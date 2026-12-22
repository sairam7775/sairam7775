/** Noboribetsu, hand-seeded: the Hokuto stop at JR Noboribetsu, the Donan
 *  bus up to Noboribetsu Onsen, and the stop for Date Jidaimura.
 *
 *  The Hokuto is one exact edge per station pair, each with its own line
 *  name, as in sapporo.ts, so no journey is priced as several tickets and
 *  no existing journey changes.
 *
 *  Sources, read 22 December 2026 (saved in the review's src-nbt/):
 *  - Hokuto times: Ekitan route pages for 22 December 2026, the larger of
 *    the named daytime runs each way: Hokuto 8 (Sapporo 09:45, Minami-
 *    Chitose 10:16, Noboribetsu 10:59/11:00, Toya 11:38, Shin-Hakodate-
 *    Hokuto 13:19, Hakodate 13:35), Hokuto 14 (Sapporo 13:26, Noboribetsu
 *    14:41), Hokuto 5, 6 and 7 the other way (Hakodate 10:05, Toya 11:58,
 *    Noboribetsu 12:41/12:42, Minami-Chitose 13:28, Sapporo 14:01).
 *  - Fares: the same pages, with the reserved seat every Hokuto has needed
 *    since March 2024: Sapporo ¥4,890, Minami-Chitose ¥3,270, Hakodate
 *    ¥7,790, Shin-Hakodate-Hokuto ¥7,130, Toya ¥3,060 (¥1,380 fare and a
 *    ¥1,680 seat). The through fares from New Chitose and from the
 *    Shinkansen are in fares.ts.
 *  - The Suzuran to Higashi-Muroran also stops here from Sapporo, at the
 *    same fare (78 minutes down, 74 up); the Hokuto's times are used.
 *  - Donan Bus (donanbus.co.jp/map/noboribetsu_ashiyu/ and …ashiyu2/): JR
 *    Noboribetsu Station front to Noboribetsu Onsen, ¥450, 27 minutes each
 *    way. The park entrance stop, 登別時代村前 (not the hospital stop
 *    before it), from its own timetable rows: 6 minutes from the station
 *    (10:25 → 10:31) and 15 back (9:15 → 9:30), 7 from the onsen and 8
 *    back; every ride on the line is ¥450 (the fare table, donanbus.co.jp
 *    …三角表-快速-登別駅線.pdf).
 *  Positions: Wikidata for JR Noboribetsu; the onsen terminal (Wikidata's
 *  Noboribetsu Onsen) and the Date Jidaimura stop (the park's position)
 *  APPROXIMATE.
 *
 *  Every number here is a SEED VALUE. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";

const SAPPORO = "JR Limited Express Hokuto (Sapporo–Noboribetsu)";
const MINAMI_CHITOSE = "JR Limited Express Hokuto (Minami-Chitose–Noboribetsu)";
const HAKODATE = "JR Limited Express Hokuto (Noboribetsu–Hakodate)";
const SHH = "JR Limited Express Hokuto (Noboribetsu–Shin-Hakodate-Hokuto)";
const TOYA = "JR Limited Express Hokuto (Noboribetsu–Toya)";
const ONSEN_BUS = "Donan Bus · Noboribetsu Onsen Line";
const DATE_BUS = "Donan Bus · to Date Jidaimura";
const DATE_ONSEN_BUS = "Donan Bus · Date Jidaimura – Noboribetsu Onsen";
const RESERVED = "All seats reserved since March 2024; the price is with a reserved seat.";
const c = "noboribetsu";

export const stations: Station[] = [
  { id: "noboribetsu", name: "Noboribetsu", nameJa: "登別", cityId: c, lat: 42.4521, lon: 141.1804, lines: [SAPPORO, MINAMI_CHITOSE, HAKODATE, SHH, TOYA, ONSEN_BUS, DATE_BUS] },
  { id: "noboribetsu-onsen-bus", name: "Noboribetsu Onsen bus terminal", nameJa: "登別温泉", cityId: c, lat: 42.4951, lon: 141.1441, lines: [ONSEN_BUS, DATE_ONSEN_BUS] },
  { id: "date-jidaimura-bus", name: "Date Jidaimura bus stop", nameJa: "登別時代村前", cityId: c, lat: 42.4639, lon: 141.1607, lines: [DATE_BUS, DATE_ONSEN_BUS] },
];

const e = (partial: Omit<Edge, "mode"> & { mode?: Edge["mode"] }): Edge => ({ mode: "rail", stops: 1, ...partial });
/** One Hokuto pair: `there` minutes from `from`, `back` minutes the other way. */
const hokuto = (from: string, to: string, line: string, km: number, there: number, back: number, stops: number, fareJpy: number, note = RESERVED): Edge[] => [
  e({ from, to, line, operator: "jr-hokkaido", km, minutes: there, stops, fareJpy, note }),
  e({ from: to, to: from, line, operator: "jr-hokkaido", km, minutes: back, stops, fareJpy, note }),
];

export const edges: Edge[] = [
  ...hokuto("sapporo", "noboribetsu", SAPPORO, 111.7, 75, 79, 5, 4890, `${RESERVED} The Suzuran to Higashi-Muroran also stops at Noboribetsu, at the same fare.`),
  ...hokuto("minami-chitose", "noboribetsu", MINAMI_CHITOSE, 67.7, 43, 46, 3, 3270),
  ...hokuto("hakodate", "noboribetsu", HAKODATE, 207.0, 156, 159, 10, 7790),
  ...hokuto("shin-hakodate-hokuto", "noboribetsu", SHH, 189.1, 133, 143, 8, 7130),
  ...hokuto("noboribetsu", "toya", TOYA, 53.2, 44, 43, 3, 3060),
  ...bothWays(e({ from: "noboribetsu", to: "noboribetsu-onsen-bus", line: ONSEN_BUS, mode: "bus", operator: "donan-bus", minutes: 27, stops: 6, fareJpy: 450,
    note: "From the station front. IC cards aren't accepted; pay in cash or by Visa touch on some buses." })),
  e({ from: "noboribetsu", to: "date-jidaimura-bus", line: DATE_BUS, mode: "bus", operator: "donan-bus", minutes: 6, stops: 2, fareJpy: 450 }),
  e({ from: "date-jidaimura-bus", to: "noboribetsu", line: DATE_BUS, mode: "bus", operator: "donan-bus", minutes: 15, stops: 2, fareJpy: 450 }),
  e({ from: "noboribetsu-onsen-bus", to: "date-jidaimura-bus", line: DATE_ONSEN_BUS, mode: "bus", operator: "donan-bus", minutes: 7, stops: 4, fareJpy: 450 }),
  e({ from: "date-jidaimura-bus", to: "noboribetsu-onsen-bus", line: DATE_ONSEN_BUS, mode: "bus", operator: "donan-bus", minutes: 8, stops: 4, fareJpy: 450 }),
];
