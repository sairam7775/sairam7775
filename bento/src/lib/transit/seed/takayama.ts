/** Takayama, hand-seeded: the Hida from Nagoya, the Shinkansen to Nagoya,
 *  the highway buses to Shirakawa-go and Kanazawa, and the bus to the folk
 *  village.
 *
 *  Joined to the other seeds at Tokyo, Kyoto, Shin-Osaka, Shirakawa-go and
 *  Kanazawa. Nagoya is only a place to change.
 *
 *  Sources (read December 2026):
 *  - Nagoya – Takayama ¥5,610 unreserved, and the through fares from Tokyo
 *    (¥15,290) and Shin-Osaka (¥11,110): jr-group.jp/hida-ryokin, as of
 *    October 2026. From Kyoto (¥10,450) and Hiroshima (¥17,500), the
 *    Shinkansen minutes and km: Ekitan. From Himeji (¥13,080): Yahoo. The Hida's "about 2 hours 30": Ekitan.
 *  - Buses: the timetable at japan-guide.com/bus/shirakawago.html ("as of
 *    December 1, 2026"); the folk village bus, nouhibus.co.jp's
 *    takayama_city_line page and its fare notice of March 2025.
 *  - Positions: OpenStreetMap (© OpenStreetMap contributors, ODbL). The
 *    buses' km are straight lines; every bus fare is exact.
 *
 *  Not here: the Hida on to Toyama, the few that run from Osaka, the bus
 *  from Shinjuku, and the buses to Matsumoto, Kamikochi and Okuhida.
 *
 *  Every number here is a SEED VALUE: check after each March timetable
 *  change. No ODPT data, no Google Maps data. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";
import { NOZOMI_UNRESERVED } from "../nozomi-note";

const NOZOMI = "Tokaido Shinkansen · Nozomi";
const SANYO = "Tokaido–Sanyo Shinkansen · Nozomi";
const HIDA = "Hida";
const DIRECT = "Takayama–Kanazawa Highway Bus";
const VILLAGE = "Takayama–Shirakawa-go Highway Bus";
const SARUBOBO = "Sarubobo Bus";

export const stations: Station[] = [
  // ---- Outside Bento's cities: where the Shinkansen meets the Hida.
  { id: "nagoya", name: "Nagoya", nameJa: "名古屋", cityId: null, lat: 35.1706, lon: 136.8816, lines: [NOZOMI, SANYO, HIDA, "JR Chuo Line · Shinano", "Tokaido Shinkansen · Hikari (Nagoya–Maibara)"] },
  // ---- Takayama
  { id: "takayama", name: "Takayama", nameJa: "高山", cityId: "takayama", lat: 36.1411, lon: 137.2513, lines: [HIDA, DIRECT, VILLAGE, SARUBOBO] },
  // Approximate: the museum's position, a minute from the stop.
  { id: "hida-no-sato", name: "Hida no Sato (bus)", nameJa: "飛騨の里", cityId: "takayama", lat: 36.1315, lon: 137.2357, lines: [SARUBOBO] },
];

const e = (partial: Omit<Edge, "mode"> & { mode?: Edge["mode"] }): Edge => ({ mode: "rail", stops: 1, ...partial });

const THROUGH = `${NOZOMI_UNRESERVED} The fare shown assumes one JR ticket with a change at Nagoya. If both trains are JR, buy one ticket for the whole way. A Shinkansen ticket on its own costs more.`;

export const edges: Edge[] = [
  // ---- The Shinkansen to Nagoya carries the rest of the through fare to
  // Takayama, so the two add up to what one ticket costs; on its own it
  // would be priced too low, but Nagoya is only a place to change. The
  // direct Nozomi past Nagoya stays the faster way between its ends.
  // Kyoto – Nagoya is 34 to 36 minutes; 38 keeps Shin-Osaka – Nagoya one
  // ride at its own fare, not two by way of Kyoto.
  ...bothWays(e({ from: "tokyo", to: "nagoya", line: NOZOMI, operator: "jr-central", km: 366, minutes: 100, stops: 3, fareJpy: 9680, note: THROUGH })),
  // Shinagawa – Nagoya is 93 minutes or so; 94 keeps Tokyo's own train the
  // way to Tokyo.
  ...bothWays(e({ from: "shinagawa", to: "nagoya", line: NOZOMI, operator: "jr-central", km: 359.2, minutes: 94, stops: 2, fareJpy: 9680, note: THROUGH })),
  ...bothWays(e({ from: "kyoto", to: "nagoya", line: NOZOMI, operator: "jr-central", km: 147.6, minutes: 38, stops: 1, fareJpy: 4840, note: THROUGH })),
  ...bothWays(e({ from: "shin-osaka", to: "nagoya", line: NOZOMI, operator: "jr-central", km: 186.6, minutes: 50, stops: 2, fareJpy: 5500, note: THROUGH })),
  // Through Shin-Osaka, so that the rides on either side of it aren't
  // priced apart; slow enough to leave Tokyo's own way there alone.
  ...bothWays(e({ from: "himeji", to: "nagoya", line: SANYO, operator: "jr-central", km: 278.3, minutes: 84, stops: 4, fareJpy: 7470, note: THROUGH })),
  ...bothWays(e({ from: "hiroshima", to: "nagoya", line: SANYO, operator: "jr-central", km: 528.2, minutes: 139, stops: 6, fareJpy: 11890, note: THROUGH })),

  // ---- The Hida, about ten a day. Nagoya – Gifu 30.3 km, Gifu – Takayama
  // 136.4.
  ...bothWays(e({ from: "nagoya", to: "takayama", line: HIDA, operator: "jr-central", km: 166.7, minutes: 150, stops: 5, fareJpy: 5610,
    note: "About ten a day. Seats can be reserved for a little more, and all are reserved at the busiest holidays. The river gorges are the best part of the ride." })),

  // ---- Highway buses. Shirakawa-go in 50 minutes, some with a seat
  // booking and some first come. Kanazawa direct in 130 to 140; its own
  // line, as one ticket (¥4,400) costs less than the two halves.
  ...bothWays(e({ from: "takayama", to: "shirakawa-go", line: VILLAGE, mode: "bus", operator: "nohi-bus", km: 33.7, minutes: 50, fareJpy: 2900,
    note: "About half the buses need a seat booking, from a month ahead; the rest are first come, first served. The last one from Shirakawa-go to Takayama leaves at 17:30." })),
  ...bothWays(e({ from: "takayama", to: "kanazawa", line: DIRECT, mode: "bus", operator: "nohi-bus", km: 72.7, minutes: 140, fareJpy: 4400,
    note: "Every seat is reserved: book ahead, from a month before. Most stop at Shirakawa-go on the way." })),

  // ---- The Sarubobo Bus, about every half hour, ¥210. It runs in a loop,
  // so the ride back is longer: 15 or 16 minutes, up to 35 by way of the
  // festival hall.
  e({ from: "takayama", to: "hida-no-sato", line: SARUBOBO, mode: "bus", operator: "nohi-city-bus", km: 1.8, minutes: 10, stops: 4, fareJpy: 210 }),
  e({ from: "hida-no-sato", to: "takayama", line: SARUBOBO, mode: "bus", operator: "nohi-city-bus", km: 1.8, minutes: 16, stops: 5, fareJpy: 210 }),
];
