/** Kinosaki Onsen, hand-seeded: the limited express Kinosaki from Kyoto
 *  along the San'in Line to the hot-spring town.
 *
 *  Joined to the Kansai seed at Kyoto.
 *
 *  Sources (read December 2026):
 *  - Kyoto – Kinosaki Onsen, the Kinosaki: ¥5,170 with a reserved seat
 *    (fare ¥2,640, charge ¥2,530), 158.0 km (Ekitan, ekitan.com/transit/
 *    fare/sf-5198/st-5185). The Kinosaki 5, every day, all seats reserved:
 *    Kyoto 11:25, Nijo, Kameoka, Sonobe, Ayabe, Fukuchiyama, Wadayama,
 *    Yoka, Ebara, Toyooka, Kinosaki Onsen 13:49 (JR West timetable,
 *    timetable.jr-odekake.net/train-timetable/90811).
 *  - Positions: OpenStreetMap (Nominatim).
 *
 *  Not here: the Konotori from Osaka (Osaka journeys go by Kyoto), the
 *  Hamakaze from Kobe, the town's buses.
 *
 *  Every number here is a SEED VALUE. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";

const KINOSAKI = "JR San'in Line · Kinosaki";

export const stations: Station[] = [
  { id: "kinosaki-onsen", name: "Kinosaki Onsen", nameJa: "城崎温泉", cityId: "kinosaki-onsen", lat: 35.6237, lon: 134.8134, lines: [KINOSAKI] },
];

export const edges: Edge[] = [
  ...bothWays({ from: "kyoto", to: "kinosaki-onsen", line: KINOSAKI, mode: "rail", operator: "jr-west", km: 158.0, minutes: 144, stops: 10, fareJpy: 5170,
    note: "All seats reserved." }),
];
