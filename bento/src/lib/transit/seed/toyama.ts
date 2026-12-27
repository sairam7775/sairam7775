/** Toyama, hand-seeded: the Hokuriku Shinkansen from Tokyo, Nagano,
 *  Kanazawa and Tsuruga (for Kyoto and Osaka), and two tram lines.
 *
 *  Joined to the other seeds at Tokyo, Nagano, Kanazawa and Tsuruga. Each
 *  pair is one edge with its own line name, so no ride is priced in parts
 *  and none of the journeys that pass Toyama is split there.
 *
 *  Sources (read 27 December 2026):
 *  - Fares: ordinary reserved seats in the regular season, ¥200 less on
 *    quiet days. Tokyo ¥13,180, Nagano ¥7,290, Kanazawa ¥3,390
 *    (jr-group.jp/hakutaka-ryokin/ and ekitan.com/transit/shinkansen/
 *    section/); Tsuruga ¥6,580, Kyoto ¥8,820 and Osaka ¥10,290 through on
 *    one ticket (jr-group.jp/tsurugi-ryokin/). Kyoto's is the sum of its
 *    two trains; Osaka's is ¥220 less and is in `TWO_TRAIN_FARES`.
 *  - Minutes, from every train on 27 December 2026 (Ekitan, same pages).
 *    Tokyo: the Kagayaki, 124 to 140, usually 130; the Hakutaka 150 to 169.
 *    Nagano: the Hakutaka, which runs all day, usually 63; the Kagayaki 46,
 *    not around midday. Kanazawa: usually 23, the Kagayaki 19. Tsuruga: the
 *    Tsurugi 25, 82 (sf-6293/st-5198, for 20 January 2027).
 *  - Km: ja.wikipedia 北陸新幹線 (Nagano 117.4, Toyama 286.9, Kanazawa 345.5
 *    and Tsuruga 470.6 from Takasaki); Tokyo 58.6 less than Kanazawa's
 *    450.5.
 *  - Trams: a flat ¥240, by cash or a national IC card (chitetsu.co.jp/
 *    ?page_id=656). Nishicho 12 minutes, on the line for
 *    Minami-Toyama-ekimae, which runs both ways (the glass museum's own
 *    page). Higashi-Iwase 23, about every 15 minutes, and 6.7 km
 *    (toyamashi-kankoukyoukai.jp, the city's Iwase walk; ja.wikipedia
 *    富山港線). Nishicho's km ESTIMATED from the map.
 *  - Positions: OpenStreetMap (© OpenStreetMap contributors, ODbL).
 *
 *  Not here: the Tateyama Kurobe Alpine Route, whose 2027 timetable isn't
 *  published and which is shut from December to mid-April (an edge has no
 *  season); the Kurobe Gorge Railway; the Hida to Takayama; the loop tram
 *  (one way round only); the Ainokaze local trains; a tram running through
 *  from Nishicho to Iwase, counted here as two ¥240 rides.
 *
 *  Every number here is a SEED VALUE: check after each March timetable
 *  change. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";

const c = "toyama-city";
const TOKYO = "Hokuriku Shinkansen (Tokyo–Toyama)";
const NAGANO = "Hokuriku Shinkansen (Nagano–Toyama)";
const KANAZAWA = "Hokuriku Shinkansen (Toyama–Kanazawa)";
/** Named in `TWO_TRAIN_FARES` (fares.ts), which holds Osaka's one ticket. */
const TSURUGA = "Hokuriku Shinkansen (Toyama–Tsuruga)";
const CITY_TRAM = "Toyama tram (Toyama Station–Nishicho)";
const PORT_TRAM = "Toyama tram · Toyamako Line";

export const stations: Station[] = [
  { id: "toyama", name: "Toyama", nameJa: "富山", cityId: c, lat: 36.7018, lon: 137.2135, lines: [TOKYO, NAGANO, KANAZAWA, TSURUGA, CITY_TRAM, PORT_TRAM] },
  { id: "toyama-nishicho", name: "Nishicho (tram)", nameJa: "西町", cityId: c, lat: 36.6885, lon: 137.2156, lines: [CITY_TRAM] },
  { id: "higashi-iwase", name: "Higashi-Iwase (tram)", nameJa: "東岩瀬", cityId: c, lat: 36.7524, lon: 137.2307, lines: [PORT_TRAM] },
];

const shinkansen = (from: string, line: string, operator: string, km: number, minutes: number, stops: number, fareJpy: number, note?: string): Edge[] =>
  bothWays({ from, to: "toyama", line, mode: "rail", operator, km, minutes, stops, fareJpy, ...(note ? { note } : {}) });
const tram = (to: string, line: string, km: number, minutes: number, stops: number): Edge[] =>
  bothWays({ from: "toyama", to, line, mode: "rail", operator: "toyama-chiho", km, minutes, stops, fareJpy: 240 });

export const edges: Edge[] = [
  ...shinkansen("tokyo", TOKYO, "jr-east", 391.9, 130, 4, 13180,
    "By the Kagayaki, where every seat is reserved. Around midday only the slower Hakutaka runs, in about two and a half hours."),
  ...shinkansen("nagano", NAGANO, "jr-west", 169.5, 63, 5, 7290,
    "By the Hakutaka, reserved; an unreserved seat is ¥530 less. The Kagayaki takes about 46 minutes, with every seat reserved."),
  ...shinkansen("kanazawa", KANAZAWA, "jr-west", 58.6, 23, 2, 3390,
    "Reserved; an unreserved seat on the Tsurugi or the Hakutaka is ¥530 less."),
  ...shinkansen("tsuruga", TSURUGA, "jr-west", 183.7, 82, 8, 6580),
  ...tram("toyama-nishicho", CITY_TRAM, 1.9, 12, 7),
  ...tram("higashi-iwase", PORT_TRAM, 6.7, 23, 12),
];
