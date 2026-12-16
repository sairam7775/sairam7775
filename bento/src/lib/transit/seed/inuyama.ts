/** Inuyama, hand-seeded: the Meitetsu Inuyama Line from Meitetsu Nagoya to
 *  the castle town on the Kiso River.
 *
 *  Joined to the Takayama seed at Nagoya, by the walk between JR Nagoya and
 *  Meitetsu Nagoya.
 *
 *  Sources (read December 2026):
 *  - Meitetsu Nagoya – Inuyama: ¥630, 28.2 km (Ekitan, ekitan.com/transit/
 *    fare/sf-4455/st-3874). Down, the Rapid Limited Express leaving
 *    Meitetsu Nagoya at 10:23, 26 minutes; up, the Limited Express leaving
 *    Inuyama at 10:05, 26 minutes (same pages, ?dt=20261216). Both stop at
 *    Iwakura, Konan, Kashiwamori and Inuyama (Meitetsu's line page,
 *    meitetsu.co.jp/train/station_info/line12/). Cars 1 and 2 are
 *    reserved and need a μ-ticket; the rest need only the fare
 *    (meitetsu.co.jp/train/guidance/first_class_car/).
 *  - The Shinkansen to Nagoya is priced in takayama.ts as part of a JR
 *    through ticket, which Meitetsu isn't in. Bought alone it is ¥10,560
 *    from Tokyo (¥880 more), ¥5,170 from Kyoto (¥330 more) and ¥5,940 from
 *    Osaka or Shin-Osaka (¥440 more than Shin-Osaka's edge) (Ekitan, 17
 *    December 2026). The note
 *    on the Meitetsu edge says so.
 *  - JR Nagoya – Meitetsu Nagoya: a 5-minute walk (the same Ekitan
 *    journeys).
 *  - Positions: OpenStreetMap (Nominatim); Meitetsu Nagoya's ESTIMATED
 *    from the map.
 *
 *  Not here: the Express and Semi-Express (slower, same fare), Inuyama-Yuen
 *  and Shin-Unuma, the Komaki Line, the bus to Meiji-mura.
 *
 *  Every number here is a SEED VALUE. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";

export const INUYAMA_LINE = "Meitetsu Inuyama Line · Limited Express";

export const stations: Station[] = [
  // ---- Outside Bento's cities: Meitetsu's Nagoya terminal, next to JR's.
  { id: "meitetsu-nagoya", name: "Meitetsu Nagoya", nameJa: "名鉄名古屋", cityId: null, lat: 35.1685, lon: 136.8838, lines: [INUYAMA_LINE] },
  // ---- Inuyama
  { id: "inuyama", name: "Inuyama", nameJa: "犬山", cityId: "inuyama", lat: 35.3802, lon: 136.9457, lines: [INUYAMA_LINE] },
];

export const edges: Edge[] = [
  ...bothWays({ from: "nagoya", to: "meitetsu-nagoya", line: "walk", mode: "walk", km: 0.3, minutes: 5 }),
  ...bothWays({ from: "meitetsu-nagoya", to: "inuyama", line: INUYAMA_LINE, mode: "rail", operator: "meitetsu", km: 28.2, minutes: 26, stops: 4, fareJpy: 630,
    note: "Cars 1 and 2 are reserved and need a μ-ticket; the others need only the fare. Meitetsu isn't JR, so its ticket is separate, and a Shinkansen to Nagoya costs up to ¥880 more than shown." }),
];
