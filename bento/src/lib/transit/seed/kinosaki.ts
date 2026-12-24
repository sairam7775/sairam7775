/** Kinosaki Onsen, hand-seeded: the limited express Kinosaki from Kyoto
 *  along the San'in Line to the hot-spring town.
 *
 *  Joined to the Kansai seed at Kyoto.
 *
 *  Sources (read December 2026):
 *  - Kyoto – Kinosaki Onsen, the Kinosaki: ¥5,370 with a reserved seat
 *    (fare ¥2,640, charge ¥2,730), 158.0 km (Ekitan, ekitan.com/transit/
 *    fare/sf-5198/st-5185). The Kinosaki 5, every day, all seats reserved:
 *    Kyoto 11:25, Nijo, Kameoka, Sonobe, Ayabe, Fukuchiyama, Wadayama,
 *    Yoka, Ebara, Toyooka, Kinosaki Onsen 13:49 (JR West timetable,
 *    timetable.jr-odekake.net/train-timetable/90811). Back, the Kinosaki 18,
 *    every day, all seats reserved: Kinosaki Onsen 14:35, Toyooka, Ebara,
 *    Yoka, Wadayama, Fukuchiyama, Ayabe, Sonobe, Kameoka, Nijo, Kyoto 17:06
 *    (train-timetable/183872?date=20261214): 151 minutes.
 *  - The reserved fares are the normal season's (jr-group.jp/kinosaki-ryokin/,
 *    October 2026). Ekitan gives the day's own: ¥200 less on JR's quiet days.
 *  - Positions: OpenStreetMap (Nominatim).
 *
 *  Not here: the Konotori from Osaka (Osaka journeys go by Kyoto), the
 *  Hamakaze from Kobe, the town's buses.
 *
 *  Every number here is a SEED VALUE. */
import type { Edge, Station } from "../types";

const KINOSAKI = "JR San'in Line · Kinosaki";

export const stations: Station[] = [
  { id: "kinosaki-onsen", name: "Kinosaki Onsen", nameJa: "城崎温泉", cityId: "kinosaki-onsen", lat: 35.6237, lon: 134.8134, lines: [KINOSAKI] },
];

const kinosakiEdge = (from: string, to: string, minutes: number): Edge =>
  ({ from, to, line: KINOSAKI, mode: "rail", operator: "jr-west", km: 158.0, minutes, stops: 10, fareJpy: 5370, note: "All seats reserved." });

/** Each way timed by its own train: the Kinosaki 5 out, the Kinosaki 18 back. */
export const edges: Edge[] = [
  kinosakiEdge("kyoto", "kinosaki-onsen", 144),
  kinosakiEdge("kinosaki-onsen", "kyoto", 151),
];
