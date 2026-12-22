/** Okayama, hand-seeded: the Sanyo Shinkansen from Shin-Osaka, Kyoto,
 *  Tokyo and Himeji (Nozomi) and on to Hiroshima and Hakata (Sakura), the
 *  tram (Higashiyama line) from the station to Shiroshita and Kenchodori,
 *  for the castle, the garden and the museums, and the JR Kibi Line to
 *  Kibitsu.
 *
 *  Joined to the Kansai–Sanyo seed at Shin-Osaka, Kyoto, Himeji and
 *  Hiroshima, to Tokyo's at Tokyo and to Fukuoka's at Hakata.
 *
 *  Sources (read December 2026):
 *  - Shinkansen: Ekitan's section pages (ekitan.com/transit/shinkansen/
 *    section/, Okayama st-6489), unreserved, the same on every train:
 *    Shin-Osaka ¥5,610 (fare ¥3,080, charge ¥2,530), Kyoto ¥7,140 (¥3,740 +
 *    ¥3,400), Tokyo ¥16,600 (¥10,670 + ¥5,930), Himeji ¥3,280 (¥1,520 +
 *    ¥1,760), Hiroshima ¥5,610 (¥3,080 + ¥2,530), Hakata ¥12,100 (¥7,480 +
 *    ¥4,620). Minutes are the usual train's from its timetable list: the
 *    Nozomi 45 from Shin-Osaka, 60 from Kyoto, 197 from Tokyo, 19 from
 *    Himeji; the Sakura 40 to Hiroshima and 108 to Hakata. Operating km
 *    from the Sanyo Shinkansen's (Shin-Osaka 0, Himeji 91.7, Okayama 180.3,
 *    Hiroshima 341.6, Hakata 622.3), Tokyo – Shin-Osaka 552.6.
 *  - West of Okayama, the Sakura, which the Japan Rail Pass covers, not the
 *    Nozomi, which it doesn't. It is also its own line name: a change at
 *    Okayama between the two pays the transfer penalty, so Shin-Osaka –
 *    Hiroshima and – Hakata stay the one-ticket Nozomi they were, never two
 *    tickets via Okayama (the Hakone ships' rule).
 *  - Tram: ¥160 a ride in the central zone since 1 October 2025
 *    (okayama-kido.co.jp/tram/route-map/); about 5 minutes to Shiroshita
 *    (okayama-castle.jp, japan-guide.com e5703). Kenchodori's minutes and
 *    all km ESTIMATED.
 *  - JR Kibi Line (Momotaro Line): Okayama – Kibitsu ¥210, 14 to 15
 *    minutes, 8.4 km (Ekitan and Yahoo! transit search pages).
 *  - Positions: OpenStreetMap (Nominatim); Okayama station from the map.
 *
 *  Not here: the Hikari, Kodama and Mizuho, the tram's Seikibashi line and
 *  the rest of the Higashiyama line, buses (Korakuen and the Yumeji museum
 *  have bus stops), Kurashiki, and the trains and ferries to Naoshima. From
 *  anywhere else the fare is two tickets, via one of these.
 *
 *  Every number here is a SEED VALUE. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";
import { NOZOMI_UNRESERVED } from "../nozomi-note";

const NOZOMI = "Sanyo Shinkansen · Nozomi";
const THROUGH = "Tokaido–Sanyo Shinkansen · Nozomi";
const SAKURA = "Sanyo Shinkansen · Sakura";
const TRAM = "Okayama tram · Higashiyama Line";
const KIBI = "JR Kibi Line";
const c = "okayama-city";

export const stations: Station[] = [
  { id: "okayama", name: "Okayama", nameJa: "岡山", cityId: c, lat: 34.6661, lon: 133.9178, lines: [NOZOMI, THROUGH, SAKURA, KIBI] },
  { id: "okayama-ekimae", name: "Okayama-Ekimae (tram)", nameJa: "岡山駅前", cityId: c, lat: 34.6656, lon: 133.9198, lines: [TRAM] },
  { id: "shiroshita", name: "Shiroshita", nameJa: "城下", cityId: c, lat: 34.6656, lon: 133.9298, lines: [TRAM] },
  { id: "kenchodori", name: "Kenchodori", nameJa: "県庁通り", cityId: c, lat: 34.6620, lon: 133.9304, lines: [TRAM] },
  { id: "kibitsu", name: "Kibitsu", nameJa: "吉備津", cityId: c, lat: 34.6744, lon: 133.8461, lines: [KIBI] },
];

const e = (partial: Omit<Edge, "mode"> & { mode?: Edge["mode"] }): Edge => ({ mode: "rail", stops: 1, ...partial });
const tram = (from: string, to: string, km: number, minutes: number, stops = 1) =>
  bothWays(e({ from, to, line: TRAM, operator: "okayama-tram", km, minutes, stops }));
const BIG_CASE = "A case over 160 cm (length, width and height added up) needs a seat with space for big bags, booked ahead.";
const BIG_BAGS = `Unreserved. ${BIG_CASE}`;
const NOZOMI_NOTE = `${NOZOMI_UNRESERVED} ${BIG_CASE}`;

export const edges: Edge[] = [
  ...bothWays(e({ from: "shin-osaka", to: "okayama", line: NOZOMI, operator: "jr-west", km: 180.3, minutes: 45, stops: 3, fareJpy: 5610, note: NOZOMI_NOTE })),
  ...bothWays(e({ from: "himeji", to: "okayama", line: NOZOMI, operator: "jr-west", km: 88.6, minutes: 19, stops: 1, fareJpy: 3280, note: NOZOMI_NOTE })),
  ...bothWays(e({ from: "kyoto", to: "okayama", line: THROUGH, operator: "jr-west", km: 219.3, minutes: 60, stops: 4, fareJpy: 7140, note: NOZOMI_NOTE })),
  ...bothWays(e({ from: "tokyo", to: "okayama", line: THROUGH, operator: "jr-central", km: 732.9, minutes: 197, stops: 7, fareJpy: 16600, note: NOZOMI_NOTE })),
  // The same fare as from Tokyo (Yahoo, 18 December 2026).
  ...bothWays(e({ from: "shinagawa", to: "okayama", line: THROUGH, operator: "jr-central", km: 726.1, minutes: 190, stops: 6, fareJpy: 16600, note: NOZOMI_NOTE })),
  ...bothWays(e({ from: "okayama", to: "hiroshima", line: SAKURA, operator: "jr-west", km: 161.3, minutes: 40, stops: 2, fareJpy: 5610, note: BIG_BAGS })),
  ...bothWays(e({ from: "okayama", to: "hakata", line: SAKURA, operator: "jr-west", km: 442.0, minutes: 108, stops: 6, fareJpy: 12100, note: BIG_BAGS })),
  ...bothWays(e({ from: "okayama", to: "kibitsu", line: KIBI, operator: "jr-west", km: 8.4, minutes: 15, stops: 6, fareJpy: 210 })),
  ...bothWays(e({ from: "okayama", to: "okayama-ekimae", line: "walk", mode: "walk", km: 0.2, minutes: 3 })),
  ...tram("okayama-ekimae", "shiroshita", 1.1, 5, 3),
  ...tram("shiroshita", "kenchodori", 0.4, 2),
];
