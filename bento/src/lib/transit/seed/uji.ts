/** Uji, hand-seeded: the JR Nara Line local from Kyoto to Uji, the town
 *  of Byodoin and green tea.
 *
 *  Joined to the Kansai seed at Kyoto.
 *
 *  Sources (read December 2026):
 *  - Kyoto – Uji (JR), the Nara Line local: ¥240, 24 minutes, 14.9 km
 *    (Ekitan, ekitan.com/transit/fare/sf-5198/st-4944). The local calls at
 *    every station: Tofukuji, Inari, JR Fujinomori, Momoyama, Rokujizo,
 *    Kohata, Obaku, Uji (ja.wikipedia 奈良線). The fare is exact on the
 *    edge.
 *  - Positions: OpenStreetMap (Nominatim).
 *
 *  Not here: the Miyakoji Rapid's stop at Uji, the Keihan Uji Line (its
 *  Uji station is closer to the shrines).
 *
 *  Every number here is a SEED VALUE. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";

const LOCAL = "JR Nara Line · Local";

export const stations: Station[] = [
  { id: "uji", name: "Uji (JR)", nameJa: "宇治", cityId: "uji", lat: 34.8904, lon: 135.8007, lines: [LOCAL] },
];

export const edges: Edge[] = [
  ...bothWays({ from: "kyoto", to: "uji", line: LOCAL, mode: "rail", operator: "jr-west", km: 14.9, minutes: 24, stops: 8, fareJpy: 240 }),
];
