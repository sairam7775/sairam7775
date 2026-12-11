/** Kobe, hand-seeded: the JR Kobe Line from Osaka, Kyoto and Himeji, the
 *  Shinkansen from Tokyo to Shin-Kobe, and the way to Arima Onsen.
 *
 *  Joined to the other seeds at Osaka, Kyoto, Himeji and Tokyo. Central
 *  Kobe is small: from Sannomiya and Motomachi, most of it is on foot.
 *
 *  Sources (read December 2026):
 *  - Osaka – Sannomiya (¥420, 21 to 25 minutes) and Kyoto – Sannomiya
 *    (¥1,110, 53 minutes, 73.4 km): Ekitan. Other JR rides are priced from
 *    the band table; km from ja.wikipedia's operating km.
 *  - Tokyo – Shin-Kobe (160 minutes, ¥14,420 unreserved): japan-guide.com,
 *    e3554. Arima Onsen (30 to 40 minutes, ¥720): e3558.
 *  - Positions: OpenStreetMap (© OpenStreetMap contributors, ODbL).
 *
 *  Not here: the Hankyu and Hanshin lines from Osaka (cheaper, a little
 *  slower), the City Loop bus, the buses to Arima, Mount Rokko's cable car
 *  and ropeway, the Port Liner to Kobe Airport, and the Shinkansen between
 *  Shin-Kobe and anywhere but Tokyo.
 *
 *  Every number here is a SEED VALUE: check after each March timetable
 *  change. No ODPT data, no Google Maps data. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";

const RAPID = "JR Kobe Line · Special Rapid";
const LOCAL = "JR Kobe Line · Local";
const NOZOMI = "Tokaido–Sanyo Shinkansen · Nozomi";
const SUBWAY = "Kobe Subway Seishin-Yamate Line";
const ARIMA = "Kobe Subway and Shintetsu Line";

export const stations: Station[] = [
  { id: "sannomiya", name: "Sannomiya", nameJa: "三ノ宮", cityId: "kobe", lat: 34.6949, lon: 135.1951, lines: [RAPID, LOCAL, SUBWAY, ARIMA] },
  { id: "motomachi", name: "Motomachi", nameJa: "元町", cityId: "kobe", lat: 34.6896, lon: 135.1872, lines: [LOCAL] },
  { id: "kobe", name: "Kobe", nameJa: "神戸", cityId: "kobe", lat: 34.6793, lon: 135.1783, lines: [LOCAL] },
  { id: "shin-kobe", name: "Shin-Kobe", nameJa: "新神戸", cityId: "kobe", lat: 34.7072, lon: 135.1969, lines: [NOZOMI, SUBWAY, ARIMA] },
  { id: "nada", name: "Nada", nameJa: "灘", cityId: "kobe", lat: 34.7058, lon: 135.2162, lines: [LOCAL] },
  { id: "jr-sumiyoshi", name: "Sumiyoshi (JR Kobe Line)", nameJa: "住吉", cityId: "kobe", lat: 34.7196, lon: 135.2625, lines: [LOCAL] },
  { id: "arima-onsen", name: "Arima Onsen", nameJa: "有馬温泉", cityId: "kobe", lat: 34.7993, lon: 135.2466, lines: [ARIMA] },
];

const e = (partial: Omit<Edge, "mode"> & { mode?: Edge["mode"] }): Edge => ({ mode: "rail", stops: 1, ...partial });

export const edges: Edge[] = [
  // ---- Special Rapid, every 15 minutes, IC card, no reservation. Osaka –
  // Himeji (62 minutes) is its own edge in kansai-sanyo.ts; the two halves
  // here add up to a little more, so it stays the way between its ends.
  ...bothWays(e({ from: "osaka", to: "sannomiya", line: RAPID, operator: "jr-west", km: 30.6, minutes: 23, stops: 3, fareJpy: 420, note: "IC card, no reservation. Every 15 minutes." })),
  ...bothWays(e({ from: "kyoto", to: "sannomiya", line: RAPID, operator: "jr-west", km: 73.4, minutes: 53, stops: 7, fareJpy: 1110, note: "IC card, no reservation. One train, no change." })),
  ...bothWays(e({ from: "sannomiya", to: "himeji", line: RAPID, operator: "jr-west", km: 57.3, minutes: 41, stops: 6 })),

  // ---- Local, along the city.
  ...bothWays(e({ from: "sannomiya", to: "motomachi", line: LOCAL, operator: "jr-west", km: 0.8, minutes: 2 })),
  ...bothWays(e({ from: "motomachi", to: "kobe", line: LOCAL, operator: "jr-west", km: 1.7, minutes: 3 })),
  ...bothWays(e({ from: "sannomiya", to: "nada", line: LOCAL, operator: "jr-west", km: 2.3, minutes: 4 })),
  ...bothWays(e({ from: "nada", to: "jr-sumiyoshi", line: LOCAL, operator: "jr-west", km: 4.5, minutes: 6, stops: 2 })),

  // ---- The Shinkansen, and the subway down from it (its fare wasn't
  // confirmed, so it is unpriced).
  ...bothWays(e({ from: "tokyo", to: "shin-kobe", line: NOZOMI, operator: "jr-central", km: 552.6, minutes: 160, stops: 6, fareJpy: 14420, note: "Unreserved. A reserved seat costs a little more, and is required for a case over 160 cm." })),
  ...bothWays(e({ from: "shin-kobe", to: "sannomiya", line: SUBWAY, operator: "kobe-subway", km: 1.3, minutes: 2 })),

  // ---- Arima Onsen: three trains counted as one ride, the longest time.
  ...bothWays(e({ from: "sannomiya", to: "arima-onsen", line: ARIMA, operator: "shintetsu", km: 22.5, minutes: 40, stops: 12, fareJpy: 720, note: "Change at Tanigami and again at Arimaguchi. A direct bus, about once an hour, is another way." })),
  ...bothWays(e({ from: "shin-kobe", to: "arima-onsen", line: ARIMA, operator: "shintetsu", km: 21.2, minutes: 38, stops: 11, fareJpy: 720, note: "Change at Tanigami and again at Arimaguchi. A direct bus, about once an hour, is another way." })),
];
