/** Kurashiki, hand-seeded: the JR Sanyo Line from Okayama. The Bikan
 *  quarter is a walk from the station, so every place is filed at it.
 *
 *  Joined to the Okayama seed at Okayama.
 *
 *  Sources (read December 2026):
 *  - Okayama – Kurashiki: ¥330, 16 to 17 minutes, 15.9 km, no change
 *    (Ekitan's fare page ekitan.com/transit/fare/sf-6489/st-6581, Yahoo!
 *    transit). The fare is exact on the edge, as the Kibi Line's is.
 *  - Position: OpenStreetMap (Nominatim).
 *
 *  Not here: Shin-Kurashiki and the Shinkansen calling there, the Hakubi
 *  Line beyond, Kojima and the Mizushima line. From anywhere but Okayama
 *  the fare is two tickets, via Okayama (a little high: JR sells one
 *  ticket from Shin-Osaka, but a through fare never joins a Shinkansen to
 *  another train, transit.md).
 *
 *  Every number here is a SEED VALUE. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";

const SANYO = "JR Sanyo Line";

export const stations: Station[] = [
  { id: "kurashiki", name: "Kurashiki", nameJa: "倉敷", cityId: "kurashiki", lat: 34.6011, lon: 133.7661, lines: [SANYO] },
];

export const edges: Edge[] = [
  ...bothWays({ from: "okayama", to: "kurashiki", line: SANYO, mode: "rail", operator: "jr-west", km: 15.9, minutes: 17, stops: 4, fareJpy: 330 }),
];
