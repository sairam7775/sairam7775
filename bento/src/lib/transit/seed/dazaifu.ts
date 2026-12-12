/** Dazaifu, hand-seeded: Nishitetsu's trains from Nishitetsu Fukuoka
 *  (Tenjin) to Futsukaichi, and its short Dazaifu Line on to Dazaifu, with
 *  Tofuromae for the old government office ruins.
 *
 *  Joined to the Fukuoka seed by a walk at Tenjin.
 *
 *  Sources (read December 2026):
 *  - Km: Nishitetsu's operating-km table (nishitetsu.jp, the fare
 *    revision page's 営業キロ程表): Fukuoka (Tenjin) – Tofuromae 13.8,
 *    – Futsukaichi 15.2; Tofuromae – Futsukaichi 1.4; Futsukaichi – Gojo
 *    1.4, Gojo – Dazaifu 1.0 (the line is 2.4 km). Fares by distance from
 *    the 1 April 2026 table (fares.ts): Tenjin – Dazaifu ¥480.
 *  - Times: Tenjin – Futsukaichi 15 to 25 minutes by express or local, then
 *    5 minutes on the Dazaifu Line (japan-guide.com, e4854), the planner
 *    adding five minutes at the change: 30 in all, as the guide says.
 *    Stops: the express (Yakuin, Ohashi, Kasugabaru, Shimo-Ori, Futsukaichi).
 *  - Positions: en.wikipedia (the stations).
 *
 *  Known limit: from Tenjin to Tofuromae the route goes on to Futsukaichi
 *  and back, a few minutes long; the fare is the same (¥420), as a local
 *  train would charge.
 *
 *  Not here: the weekend "Tabito" through train, the Dazaifu Liner bus
 *  from Hakata and Fukuoka Airport, the JR line to Futsukaichi, the
 *  community buses (Kamado Shrine is a bus ride: its place has no station).
 *
 *  Every number here is a SEED VALUE. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";

const MAIN = "Nishitetsu Tenjin Omuta Line";
const BRANCH = "Nishitetsu Dazaifu Line";

export const stations: Station[] = [
  { id: "nishitetsu-fukuoka", name: "Nishitetsu Fukuoka (Tenjin)", nameJa: "西鉄福岡(天神)", cityId: "fukuoka-city", lat: 33.5888, lon: 130.3999, lines: [MAIN] },
  { id: "tofuromae", name: "Tofuromae", nameJa: "都府楼前", cityId: "dazaifu", lat: 33.5119, lon: 130.5076, lines: [MAIN] },
  // ---- Only a place to change.
  { id: "nishitetsu-futsukaichi", name: "Nishitetsu Futsukaichi", nameJa: "西鉄二日市", cityId: null, lat: 33.5020, lon: 130.5176, lines: [MAIN, BRANCH] },
  { id: "dazaifu", name: "Dazaifu", nameJa: "太宰府", cityId: "dazaifu", lat: 33.5190, lon: 130.5314, lines: [BRANCH] },
];

const e = (partial: Omit<Edge, "mode"> & { mode?: Edge["mode"] }): Edge => ({ mode: "rail", stops: 1, ...partial });

export const edges: Edge[] = [
  // The subway's Tenjin and Nishitetsu's Fukuoka station stand side by side.
  ...bothWays(e({ from: "tenjin", to: "nishitetsu-fukuoka", line: "walk", mode: "walk", km: 0.2, minutes: 5 })),
  ...bothWays(e({ from: "nishitetsu-fukuoka", to: "nishitetsu-futsukaichi", line: MAIN, operator: "nishitetsu", km: 15.2, minutes: 20, stops: 5, note: "Every few minutes." })),
  ...bothWays(e({ from: "tofuromae", to: "nishitetsu-futsukaichi", line: MAIN, operator: "nishitetsu", km: 1.4, minutes: 3 })),
  ...bothWays(e({ from: "nishitetsu-futsukaichi", to: "dazaifu", line: BRANCH, operator: "nishitetsu", km: 2.4, minutes: 5, stops: 2, note: "Every 10 to 15 minutes." })),
];
