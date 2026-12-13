/** Matsushima, hand-seeded: the JR Senseki Line from Sendai to
 *  Matsushima-Kaigan, the station for the bay and its temples.
 *
 *  Joined to the Sendai seed at Sendai.
 *
 *  Sources (read December 2026):
 *  - Sendai – Matsushima-Kaigan: ¥440 (IC the same), 39 minutes, no
 *    change, 22.7 km (Ekitan, ekitan.com/transit/fare/sf-1021/st-1298).
 *    ¥440 is JR East's band for 20.1 to 25 km, so the edge carries km and
 *    the band prices it. 15 stops: Tsutsujigaoka, Miyaginohara,
 *    Rikuzen-Haranomachi, Nigatake, Kozurushinden, Fukudamachi,
 *    Rikuzen-Takasago, Nakanosakae, Tagajo, Geba, Nishi-Shiogama,
 *    Hon-Shiogama, Higashi-Shiogama, Rikuzen-Hamada, Matsushima-Kaigan
 *    (ja.wikipedia 仙石線). The Senseki Line's Sendai platforms are
 *    underground, a few minutes' walk from the Shinkansen gates.
 *  - Positions: OpenStreetMap (Nominatim).
 *
 *  Not here: the Tohoku Main Line to Matsushima station (25 minutes' walk
 *  from Zuiganji), the Senseki-Tohoku Line rapid trains, the boats from
 *  Shiogama.
 *
 *  Every number here is a SEED VALUE. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";

export const SENSEKI = "JR Senseki Line";
const c = "matsushima";

export const stations: Station[] = [
  { id: "matsushima-kaigan", name: "Matsushima-Kaigan", nameJa: "松島海岸", cityId: c, lat: 38.3678, lon: 141.0590, lines: [SENSEKI] },
];

export const edges: Edge[] = [
  ...bothWays({ from: "sendai", to: "matsushima-kaigan", line: SENSEKI, mode: "rail", operator: "jr-east", km: 22.7, minutes: 39, stops: 15,
    note: "From the underground Senseki Line platforms at Sendai, a few minutes' walk from the Shinkansen gates." }),
];
