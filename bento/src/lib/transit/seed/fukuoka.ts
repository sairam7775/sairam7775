/** Fukuoka, hand-seeded: the Sanyo Shinkansen to Hakata from Hiroshima,
 *  Shin-Osaka, Kyoto and Tokyo, and the subway's Airport Line from Fukuoka
 *  Airport through Hakata and Tenjin to Nishijin.
 *
 *  Joined to the other seeds at Hiroshima, Shin-Osaka, Kyoto and Tokyo.
 *
 *  Sources (read December 2026):
 *  - From Osaka station the fare is the short JR ride to Shin-Osaka plus
 *    the Nozomi (¥190 over the one ticket JR sells, ¥14,750): a through
 *    fare joining the two would join a ride the Japan Rail Pass covers to
 *    one it doesn't (fares.ts throughFarePairs).
 *  - The Shinkansen: unreserved fares and times from Ekitan's section pages
 *    (ekitan.com/transit/shinkansen/section/…/st-7930): Hiroshima ¥8,570,
 *    most Nozomi 62 to 67 minutes; Shin-Osaka ¥14,750, 2 hours 28 to 2
 *    hours 37; Kyoto ¥15,400, 2 hours 43 to 2 hours 47; Tokyo ¥22,220, 4
 *    hours 57 to 5 hours. Minutes: the usual Nozomi. Km: operating km (Hakata
 *    622.3 from Shin-Osaka, 1,174.9 from Tokyo).
 *  - The subway: station order and operating km from ja.wikipedia
 *    (福岡市地下鉄空港線); fares by distance, subway.city.fukuoka.lg.jp
 *    (fares.ts). Airport to Hakata 5 minutes (japan-guide.com, e4802);
 *    two minutes a stop on from there.
 *  - Positions: OpenStreetMap (© OpenStreetMap contributors, ODbL), read
 *    from the map; Ohorikoen, Tojinmachi and Fukuoka Airport corrected in review
 *    (mapfan.com, ja.wikipedia).
 *
 *  Not here: flights (most visitors from Tokyo fly), the Kyushu Shinkansen
 *  and JR lines on into Kyushu, the subway's other two lines, Nishitetsu's
 *  trains (to Dazaifu, its own city) and the city buses, the ferries.
 *
 *  Every number here is a SEED VALUE: check after each March timetable
 *  change. No ODPT data, no Google Maps data. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";
import { NOZOMI_UNRESERVED } from "../nozomi-note";

const NOZOMI = "Sanyo Shinkansen · Nozomi";
const THROUGH = "Tokaido–Sanyo Shinkansen · Nozomi";
const SUBWAY = "Fukuoka Subway Airport Line";
const c = "fukuoka-city";

export const stations: Station[] = [
  { id: "hakata", name: "Hakata", nameJa: "博多", cityId: c, lat: 33.5897, lon: 130.4207, lines: [NOZOMI, THROUGH, SUBWAY] },
  { id: "fukuoka-airport", name: "Fukuoka Airport", nameJa: "福岡空港", cityId: c, lat: 33.5971, lon: 130.4485, lines: [SUBWAY] },
  { id: "gion-fukuoka", name: "Gion (Fukuoka)", nameJa: "祇園", cityId: c, lat: 33.5948, lon: 130.4148, lines: [SUBWAY] },
  { id: "nakasu-kawabata", name: "Nakasu-Kawabata", nameJa: "中洲川端", cityId: c, lat: 33.5947, lon: 130.4066, lines: [SUBWAY] },
  { id: "tenjin", name: "Tenjin", nameJa: "天神", cityId: c, lat: 33.5913, lon: 130.3989, lines: [SUBWAY] },
  { id: "akasaka-fukuoka", name: "Akasaka (Fukuoka)", nameJa: "赤坂", cityId: c, lat: 33.5891, lon: 130.3917, lines: [SUBWAY] },
  { id: "ohorikoen", name: "Ohorikoen", nameJa: "大濠公園", cityId: c, lat: 33.5900, lon: 130.3789, lines: [SUBWAY] },
  { id: "tojinmachi", name: "Tojinmachi", nameJa: "唐人町", cityId: c, lat: 33.5903, lon: 130.3705, lines: [SUBWAY] },
  { id: "nishijin", name: "Nishijin", nameJa: "西新", cityId: c, lat: 33.5833, lon: 130.3593, lines: [SUBWAY] },
];

const e = (partial: Omit<Edge, "mode"> & { mode?: Edge["mode"] }): Edge => ({ mode: "rail", stops: 1, ...partial });
const NOTE = `${NOZOMI_UNRESERVED} A reserved seat costs a little more. A case over 160 cm (length, width and height added up) needs a seat with space for big bags, booked ahead.`;

const FROM_TOKYO = `${NOZOMI_UNRESERVED} A reserved seat costs a little more. Five hours: flying is usually quicker and often cheaper. A case over 160 cm (length, width and height added up) needs a seat with space for big bags, booked ahead.`;

export const edges: Edge[] = [
  // ---- The Shinkansen to Hakata.
  ...bothWays(e({ from: "hiroshima", to: "hakata", line: NOZOMI, operator: "jr-west", km: 280.7, minutes: 66, stops: 2, fareJpy: 8570, note: NOTE })),
  ...bothWays(e({ from: "shin-osaka", to: "hakata", line: NOZOMI, operator: "jr-west", km: 622.3, minutes: 148, stops: 5, fareJpy: 14750, note: NOTE })),
  ...bothWays(e({ from: "kyoto", to: "hakata", line: THROUGH, operator: "jr-west", km: 661.3, minutes: 164, stops: 6, fareJpy: 15400, note: NOTE })),
  ...bothWays(e({ from: "tokyo", to: "hakata", line: THROUGH, operator: "jr-central", km: 1174.9, minutes: 297, stops: 10, fareJpy: 22220, note: FROM_TOKYO })),
  // The same fare as from Tokyo (Yahoo, 18 December 2026).
  ...bothWays(e({ from: "shinagawa", to: "hakata", line: THROUGH, operator: "jr-central", km: 1168.1, minutes: 290, stops: 9, fareJpy: 22220, note: FROM_TOKYO })),

  // ---- The subway's Airport Line. Km between stations from ja.wikipedia:
  // airport 13.1, Hakata 9.8, Gion 9.1, Nakasu-Kawabata 8.1, Tenjin 7.3,
  // Akasaka 6.5, Ohorikoen 5.4, Tojinmachi 4.6, Nishijin 3.4.
  ...bothWays(e({ from: "fukuoka-airport", to: "hakata", line: SUBWAY, operator: "fukuoka-subway", km: 3.3, minutes: 5, stops: 2 })),
  ...bothWays(e({ from: "hakata", to: "gion-fukuoka", line: SUBWAY, operator: "fukuoka-subway", km: 0.7, minutes: 2 })),
  ...bothWays(e({ from: "gion-fukuoka", to: "nakasu-kawabata", line: SUBWAY, operator: "fukuoka-subway", km: 1.0, minutes: 2 })),
  ...bothWays(e({ from: "nakasu-kawabata", to: "tenjin", line: SUBWAY, operator: "fukuoka-subway", km: 0.8, minutes: 2 })),
  ...bothWays(e({ from: "tenjin", to: "akasaka-fukuoka", line: SUBWAY, operator: "fukuoka-subway", km: 0.8, minutes: 2 })),
  ...bothWays(e({ from: "akasaka-fukuoka", to: "ohorikoen", line: SUBWAY, operator: "fukuoka-subway", km: 1.1, minutes: 2 })),
  ...bothWays(e({ from: "ohorikoen", to: "tojinmachi", line: SUBWAY, operator: "fukuoka-subway", km: 0.8, minutes: 2 })),
  ...bothWays(e({ from: "tojinmachi", to: "nishijin", line: SUBWAY, operator: "fukuoka-subway", km: 1.2, minutes: 2 })),
];
