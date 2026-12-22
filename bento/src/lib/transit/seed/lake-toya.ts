/** Lake Toya, hand-seeded: the Hokuto stop at JR Toya, the Donan bus to
 *  Toyako Onsen, and on to Showa-shinzan, the Usuzan Ropeway's foot.
 *
 *  The Hokuto is one exact edge per station pair, as in sapporo.ts and
 *  noboribetsu.ts (which also holds Noboribetsu–Toya).
 *
 *  Sources, read 22 December 2026 (saved in the review's src-nbt/):
 *  - Hokuto times: Ekitan route pages for 22 December 2026, the larger of
 *    the named daytime runs each way: Hokuto 8 (Sapporo 09:45, Toya
 *    11:38), Hokuto 6 (Minami-Chitose 09:12, Toya 10:38/10:39,
 *    Shin-Hakodate-Hokuto 12:17, Hakodate 12:33), Hokuto 5 (Shin-Hakodate-
 *    Hokuto 09:15, Toya 10:49), Hokuto 3 (Toya 09:34, Minami-Chitose 10:57,
 *    Sapporo 11:29), Hokuto 7 (Hakodate 10:05, Toya 11:58).
 *  - Fares, with the reserved seat: Sapporo ¥6,690, Minami-Chitose ¥5,440,
 *    Hakodate ¥6,250, Shin-Hakodate-Hokuto ¥5,440. Through fares from New
 *    Chitose and the Shinkansen are in fares.ts.
 *  - Donan Bus (donanbus.co.jp/map/toyako_toyakoonsen/ and …toyakoonsen2/,
 *    …toyako_syowashinzan/ and …syowashinzan2/): JR Toya Station to
 *    Toyako Onsen ¥400, 14 to 29 minutes in the timetable rows (29 taken)
 *    and 14 to 22 back (22, as the Codex review read the rows); Toyako
 *    Onsen to Showa-shinzan ¥400, 15 minutes, and 16 back; seven a day
 *    there and six back, the last back at 15:45. The New Year timetable
 *    (donanbus.co.jp …R8.年末年始_胆振管内.pdf, page 2) keeps the 15:05 and
 *    15:45 from Showa-shinzan running from 31 December to 3 January.
 *  Positions: Wikidata for JR Toya; the onsen terminal (Wikidata's
 *  Toyako Onsen) and the Showa-shinzan stop (beside the ropeway)
 *  APPROXIMATE.
 *
 *  Every number here is a SEED VALUE. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";

const SAPPORO = "JR Limited Express Hokuto (Sapporo–Toya)";
const MINAMI_CHITOSE = "JR Limited Express Hokuto (Minami-Chitose–Toya)";
const HAKODATE = "JR Limited Express Hokuto (Toya–Hakodate)";
const SHH = "JR Limited Express Hokuto (Toya–Shin-Hakodate-Hokuto)";
const ONSEN_BUS = "Donan Bus · Toyako Onsen Line";
const SHOWA_BUS = "Donan Bus · Showa-shinzan Line";
const RESERVED = "All seats reserved since March 2024; the price is with a reserved seat.";
const c = "lake-toya";

export const stations: Station[] = [
  { id: "toya", name: "Toya", nameJa: "洞爺", cityId: c, lat: 42.5507, lon: 140.764, lines: [SAPPORO, MINAMI_CHITOSE, HAKODATE, SHH, "JR Limited Express Hokuto (Noboribetsu–Toya)", ONSEN_BUS] },
  { id: "toyako-onsen-bus", name: "Toyako Onsen bus terminal", nameJa: "洞爺湖温泉", cityId: c, lat: 42.5642, lon: 140.8178, lines: [ONSEN_BUS, SHOWA_BUS] },
  { id: "showa-shinzan-bus", name: "Showa-shinzan", nameJa: "昭和新山", cityId: c, lat: 42.5405, lon: 140.8552, lines: [SHOWA_BUS] },
];

const e = (partial: Omit<Edge, "mode"> & { mode?: Edge["mode"] }): Edge => ({ mode: "rail", stops: 1, ...partial });
/** One Hokuto pair: `there` minutes from `from`, `back` minutes the other way. */
const hokuto = (from: string, to: string, line: string, km: number, there: number, back: number, stops: number, fareJpy: number): Edge[] => [
  e({ from, to, line, operator: "jr-hokkaido", km, minutes: there, stops, fareJpy, note: RESERVED }),
  e({ from: to, to: from, line, operator: "jr-hokkaido", km, minutes: back, stops, fareJpy, note: RESERVED }),
];

export const edges: Edge[] = [
  ...hokuto("sapporo", "toya", SAPPORO, 164.9, 113, 115, 8, 6690),
  ...hokuto("minami-chitose", "toya", MINAMI_CHITOSE, 120.9, 86, 83, 6, 5440),
  ...hokuto("hakodate", "toya", HAKODATE, 153.8, 113, 114, 7, 6250),
  ...hokuto("shin-hakodate-hokuto", "toya", SHH, 135.9, 94, 98, 5, 5440),
  e({ from: "toya", to: "toyako-onsen-bus", line: ONSEN_BUS, mode: "bus", operator: "donan-bus", minutes: 29, stops: 5, fareJpy: 400 }),
  e({ from: "toyako-onsen-bus", to: "toya", line: ONSEN_BUS, mode: "bus", operator: "donan-bus", minutes: 22, stops: 5, fareJpy: 400 }),
  e({ from: "toyako-onsen-bus", to: "showa-shinzan-bus", line: SHOWA_BUS, mode: "bus", operator: "donan-bus", minutes: 15, stops: 8, fareJpy: 400,
    note: "About seven a day; check the time of the last bus back before going up the ropeway." }),
  e({ from: "showa-shinzan-bus", to: "toyako-onsen-bus", line: SHOWA_BUS, mode: "bus", operator: "donan-bus", minutes: 16, stops: 8, fareJpy: 400,
    note: "About six a day; in winter the last leaves Showa-shinzan at 15:45, New Year included." }),
];
