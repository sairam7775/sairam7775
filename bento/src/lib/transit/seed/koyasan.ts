/** Koyasan, hand-seeded: the Nankai Koya Line from Namba, the cable car up
 *  the mountain, and the bus through the temple town.
 *
 *  Joined to the Kansai seed at Namba. Nobody may walk the road from the
 *  cable car into town, so the bus is the only way on.
 *
 *  Sources (read December 2026):
 *  - Times and fares: japan-guide.com/e/e4904.html (express ¥930 in 100
 *    minutes, cable car ¥500 in 5, bus ¥460 to Senjuinbashi in 10) and
 *    e4901.html (¥610 and 20 minutes to Okunoin, ¥270 and 10 from
 *    Senjuinbashi). Ekitan's ¥1,430 from Namba to Koyasan agrees; the
 *    express's 1 h 40 is also on reihokan.or.jp.
 *  - Km: ja.wikipedia 高野線 (64.5, from Shiomibashi) and 鋼索線 (0.8). The
 *    Namba figure is approximate; every fare here is exact, so nothing is
 *    priced from it. The bus's are straight lines.
 *  - Positions: OpenStreetMap (© OpenStreetMap contributors, ODbL).
 *
 *  Not here: the Koya limited express and the Gran Tenku (a few trains a
 *  day, with a supplement: as edges they would be shown for every hour),
 *  the other stops of the line, and the buses to Daimon.
 *
 *  Every number here is a SEED VALUE: check after each timetable change.
 *  No ODPT data, no Google Maps data. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";

const KOYA = "Nankai Koya Line · Express";
const CABLE = "Nankai Koyasan Cable Car";
const BUS = "Nankai Rinkan Bus";

export const stations: Station[] = [
  // ---- Outside Bento's cities: the foot of the cable car.
  { id: "gokurakubashi", name: "Gokurakubashi", nameJa: "極楽橋", cityId: null, lat: 34.234, lon: 135.5823, lines: [KOYA, CABLE] },
  // ---- Koyasan
  { id: "koyasan", name: "Koyasan", nameJa: "高野山", cityId: "koyasan", lat: 34.2274, lon: 135.577, lines: [CABLE, BUS] },
  { id: "senjuinbashi", name: "Senjuinbashi (bus)", nameJa: "千手院橋", cityId: "koyasan", lat: 34.2133, lon: 135.5858, lines: [BUS] },
  { id: "okunoin-mae", name: "Okunoin-mae (bus)", nameJa: "奥の院前", cityId: "koyasan", lat: 34.2163, lon: 135.6038, lines: [BUS] },
];

const NO_WALKING = "Nobody may walk the road between the cable car and the town: take the bus, or a taxi.";

const e = (partial: Omit<Edge, "mode"> & { mode?: Edge["mode"] }): Edge => ({ mode: "rail", stops: 1, ...partial });

export const edges: Edge[] = [
  ...bothWays(e({ from: "namba", to: "gokurakubashi", line: KOYA, operator: "nankai", km: 63, minutes: 100, stops: 20, fareJpy: 930,
    note: "Most trains need a change at Hashimoto. A few limited expresses a day go straight through: reserve a seat, for an extra charge." })),
  ...bothWays(e({ from: "gokurakubashi", to: "koyasan", line: CABLE, operator: "nankai", km: 0.8, minutes: 5, fareJpy: 500 })),

  // The bus from the cable car to Okunoin by way of the town centre. Ridden
  // through, it costs less than its two halves, so it is its own edge.
  ...bothWays(e({ from: "koyasan", to: "senjuinbashi", line: BUS, mode: "bus", operator: "nankai-rinkan-bus", km: 1.8, minutes: 10, stops: 6, fareJpy: 460, note: NO_WALKING })),
  ...bothWays(e({ from: "senjuinbashi", to: "okunoin-mae", line: BUS, mode: "bus", operator: "nankai-rinkan-bus", km: 1.7, minutes: 10, stops: 6, fareJpy: 270 })),
  ...bothWays(e({ from: "koyasan", to: "okunoin-mae", line: BUS, mode: "bus", operator: "nankai-rinkan-bus", km: 3.5, minutes: 20, stops: 12, fareJpy: 610, note: NO_WALKING })),
];
