/** Kumamoto, hand-seeded: the Kyushu Shinkansen (Sakura) from Hakata, and
 *  the tram (line A) from the station past the castle and downtown to
 *  Suizenji Garden.
 *
 *  Joined to the Fukuoka seed at Hakata.
 *
 *  Sources (read December 2026):
 *  - Hakata – Kumamoto: Ekitan (ekitan.com/transit/shinkansen/section/
 *    sf-7930/st-7585): the Sakura, ¥5,310 unreserved (fare ¥2,420, charge
 *    ¥2,890), 38 to 39 minutes; operating km 118.4. The Sakura, not the
 *    Mizuho: the Japan Rail Pass covers the Sakura.
 *  - Tram: a flat ¥200 a ride (japan-guide.com, e4503). Stops by the
 *    stop numbers (A3 Kumamoto-Ekimae, A9 Hanabatacho, A12 Suidocho, A18
 *    Suizenji-Koen) and minutes from the city transport bureau's run times
 *    (kotsu-kumamoto.jp: about 16 minutes to the castle, 34 to Suizenji), as
 *    corrected in review; km ESTIMATED.
 *  - Positions: en.wikipedia and ja.wikipedia (the stations and tram stops);
 *    Kumamoto-Ekimae from the map by eye, APPROXIMATE.
 *
 *  Not here: the Mizuho, the Tsubame north of Kumamoto, line B, the JR Hohi
 *  Line to Suizenji and Aso, buses (to the airport and to Honmyoji, whose
 *  place has no station). The Shinkansen on to Kagoshima-Chuo is in
 *  seed/kagoshima.ts. From anywhere but Hakata and Kagoshima-Chuo the fare
 *  is two tickets, via Hakata (a little high).
 *
 *  Every number here is a SEED VALUE. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";

const SAKURA = "Kyushu Shinkansen · Sakura";
const TRAM = "Kumamoto tram · Line A";
const c = "kumamoto-city";

export const stations: Station[] = [
  { id: "kumamoto", name: "Kumamoto", nameJa: "熊本", cityId: c, lat: 32.7900, lon: 130.6889, lines: [SAKURA] },
  { id: "kumamoto-ekimae", name: "Kumamoto-Ekimae (tram)", nameJa: "熊本駅前", cityId: c, lat: 32.7895, lon: 130.6896, lines: [TRAM] },
  { id: "hanabatacho", name: "Hanabatacho", nameJa: "花畑町", cityId: c, lat: 32.8013, lon: 130.7056, lines: [TRAM] },
  { id: "kumamotojo-mae", name: "Kumamotojo/Shiyakusho-mae", nameJa: "熊本城・市役所前", cityId: c, lat: 32.8032, lon: 130.7072, lines: [TRAM] },
  { id: "torichosuji", name: "Torichosuji", nameJa: "通町筋", cityId: c, lat: 32.8033, lon: 130.7097, lines: [TRAM] },
  { id: "suidocho", name: "Suidocho", nameJa: "水道町", cityId: c, lat: 32.8024, lon: 130.7124, lines: [TRAM] },
  { id: "suizenji-koen", name: "Suizenji-Koen", nameJa: "水前寺公園", cityId: c, lat: 32.7897, lon: 130.7327, lines: [TRAM] },
];

const e = (partial: Omit<Edge, "mode"> & { mode?: Edge["mode"] }): Edge => ({ mode: "rail", stops: 1, ...partial });
const tram = (from: string, to: string, km: number, minutes: number, stops = 1) =>
  bothWays(e({ from, to, line: TRAM, operator: "kumamoto-tram", km, minutes, stops }));

export const edges: Edge[] = [
  ...bothWays(e({ from: "hakata", to: "kumamoto", line: SAKURA, operator: "jr-kyushu", km: 118.4, minutes: 38, stops: 4, fareJpy: 5310,
    note: "Unreserved. A case over 160 cm (length, width and height added up) needs a seat with space for big bags, booked ahead." })),
  ...bothWays(e({ from: "kumamoto", to: "kumamoto-ekimae", line: "walk", mode: "walk", km: 0.1, minutes: 3 })),
  ...tram("kumamoto-ekimae", "hanabatacho", 2.4, 12, 6),
  ...tram("hanabatacho", "kumamotojo-mae", 0.3, 3),
  ...tram("kumamotojo-mae", "torichosuji", 0.3, 2),
  ...tram("torichosuji", "suidocho", 0.3, 2),
  ...tram("suidocho", "suizenji-koen", 2.4, 14, 6),
];
