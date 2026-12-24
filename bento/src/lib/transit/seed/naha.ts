/** Naha, hand-seeded: the Yui Rail (Okinawa Urban Monorail) from Naha
 *  Airport to Shuri, the stations Naha's places use. The line goes on to
 *  Tedako-Uranishi; not seeded yet.
 *
 *  Order, km and standard minutes are the operator's own station pages'
 *  fare tables (yui-rail.co.jp/routemap/<station>/, read 23 December 2026);
 *  each edge's minutes are the published times between neighbours, and
 *  every pair among these stations adds up to its published time. Fares
 *  are the distance band in fares.ts ("yui-rail"), checked against the
 *  published table for every pair. Positions from Wikidata.
 *
 *  Okinawa is reached from the rest of Japan by air (and an overnight
 *  ferry from Kagoshima). No flight to Naha is seeded yet: it comes with
 *  the flight-or-ground chooser, so until then a route to Naha has no
 *  train in Bento's data. */
import type { Edge, Station } from "../types";
import { YKB_AIRPORT, YKB_AIRPORT_CASTLE, YKB_KENCHO, YKB_KENCHO_CASTLE } from "./okinawa-north";

const YUI = "Yui Rail (Okinawa Monorail)";
const BUS_2 = "Naha Bus 2 (Shikina–Kainan Line)";

export const stations: Station[] = [
  { id: "naha-airport", name: "Naha Airport", nameJa: "那覇空港", cityId: "naha", lat: 26.2069, lon: 127.6522, lines: [YUI, YKB_AIRPORT, YKB_AIRPORT_CASTLE] },
  { id: "asahibashi", name: "Asahibashi", nameJa: "旭橋", cityId: "naha", lat: 26.2119, lon: 127.675, lines: [YUI] },
  { id: "kenchomae", name: "Kenchomae", nameJa: "県庁前", cityId: "naha", lat: 26.2144, lon: 127.679, lines: [YUI, BUS_2, YKB_KENCHO, YKB_KENCHO_CASTLE] },
  { id: "miebashi", name: "Miebashi", nameJa: "美栄橋", cityId: "naha", lat: 26.2192, lon: 127.684, lines: [YUI] },
  { id: "makishi", name: "Makishi", nameJa: "牧志", cityId: "naha", lat: 26.2172, lon: 127.693, lines: [YUI] },
  { id: "omoromachi", name: "Omoromachi", nameJa: "おもろまち", cityId: "naha", lat: 26.2227, lon: 127.6985, lines: [YUI] },
  { id: "shuri", name: "Shuri", nameJa: "首里", cityId: "naha", lat: 26.2192, lon: 127.7255, lines: [YUI] },
  { id: "shikinaen-mae", name: "Shikinaen-mae", nameJa: "識名園前", cityId: "naha", lat: 26.2053, lon: 127.7145, lines: [BUS_2] },
];

/** Neighbours in order: [from, to, km, minutes]. */
const RUNS: [string, string, number, number][] = [
  ["naha-airport", "asahibashi", 5.4, 11],
  ["asahibashi", "kenchomae", 0.6, 2],
  ["kenchomae", "miebashi", 0.7, 1],
  ["miebashi", "makishi", 1.0, 2],
  ["makishi", "omoromachi", 1.3, 3],
  ["omoromachi", "shuri", 3.9, 8],
];

/** Naha Bus line 2 to Shikina-en, from the operator's own fare search and
 *  timetables (daiichibus.jp/map, read 24 December 2026): ¥280 anywhere on
 *  the line, 12 stops each way; the slowest bus from 9:00 to 18:00 takes 27
 *  minutes there and 24 back (most take 17 to 22). Paid on boarding, no
 *  change given (its page on riding the numbered city lines). The Kenchomae
 *  bus stop is about 250 m from the Yui Rail station. Line 14 makes the same
 *  ride about hourly at most; from Shuri it goes round by the city centre,
 *  some 30 stops, so there is no edge there. Positions: OpenStreetMap; km
 *  approximate. */
const PAY = "Pay ¥280 as you board, at the front; the box gives no change.";
const shikinaBus = (from: string, to: string, minutes: number, note: string): Edge =>
  ({ from, to, line: BUS_2, mode: "bus", operator: "naha-bus", km: 5, minutes, stops: 12, fareJpy: 280, note });

export const edges: Edge[] = [
  shikinaBus("kenchomae", "shikinaen-mae", 27, `From the Kenchomae bus stop (県庁前, toward Kainan), a few minutes' walk from the station; every 15 to 65 minutes by day. ${PAY}`),
  shikinaBus("shikinaen-mae", "kenchomae", 24, `From the stop toward Shikina (識名向け); every 15 to 65 minutes by day. ${PAY}`),
  ...RUNS.flatMap(([from, to, km, minutes]) => [
  { from, to, line: YUI, mode: "rail" as const, operator: "yui-rail", km, minutes, stops: 1 },
  { from: to, to: from, line: YUI, mode: "rail" as const, operator: "yui-rail", km, minutes, stops: 1 },
]),
];
