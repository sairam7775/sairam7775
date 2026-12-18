/** Hakodate, hand-seeded: the Hokkaido Shinkansen (the Hayabusa) to
 *  Shin-Hakodate-Hokuto from Tokyo, Sendai and Shin-Aomori, the Hakodate
 *  Liner into Hakodate station, the city trams to Goryokaku, Yunokawa, the
 *  Motomachi slopes and Yachigashira, the Mount Hakodate ropeway, the
 *  airport shuttle bus, and the flight from Haneda.
 *
 *  Joined to the Tokyo seed at Tokyo and Haneda, to the Sendai seed at
 *  Sendai and to the Aomori seed at Shin-Aomori.
 *
 *  Sources (read December 2026):
 *  - The Hayabusa: JR East's timetable on ordinary days (the 12:09 arrival
 *    of the Hayabusa 5 is for 30 December to 4 January only). Hayabusa 5
 *    reaches Shin-Hakodate-Hokuto at 12:15, so 237 minutes from Tokyo (5
 *    stops), 145 from Sendai (3), 57 from Shin-Aomori (1)
 *    (timetables.jreast.co.jp/2612/timetable-v/003d1.html); the Hayabusa
 *    40 back takes 237, 147 and 57 (timetables.jreast.co.jp/en/2612/
 *    train/125/129721.html). The larger each way.
 *    Fares with a reserved seat (Ekitan, ekitan.com/transit/fare/): Tokyo
 *    ¥24,200 (fare ¥12,870, charge ¥11,330; 862.5 km; sf-2590/st-85),
 *    Sendai ¥18,500 (¥9,460 + ¥9,040; 510.7 km; sf-1021/st-85),
 *    Shin-Aomori ¥8,050 (¥3,520 + ¥4,530; 148.8 km). Each pair has its own
 *    line name, so a through ride is never priced as two tickets added
 *    together. Operator `jr-hokkaido` past Shin-Aomori, `jr-east` on the
 *    through rides (both in the Japan Rail Pass).
 *  - The Hakodate Liner: ¥470, 17.9 km, 19 minutes in, 22 out (Ekitan,
 *    sf-85/st-392 and back); the larger both ways, as a planning time.
 *    Stops are the local's: all four stations between and Hakodate, so 5
 *    (ja.wikipedia はこだてライナー); the rapids stop only at Goryokaku.
 *  - Trams: Hakodate city's fare page and open data (city.hakodate.hokkaido
 *    .jp/docs/2014012100946/, sankakuhyou2025.csv and kyorisankakuhyo2025
 *    .csv, CC BY 2.1 JP): ¥250 to 2 km, ¥270 to 4 km, ¥290 to 7 km, ¥300
 *    beyond, from 1 December 2025, paid on leaving; the km between stops
 *    are the city's. Minutes from the weekday timetable from 10 May 2026
 *    (docs/2014012100939/, jikoku_weekday_20260510.pdf), the larger way
 *    where they differ; stops are the timetable's arrivals between seeded
 *    stops, the last included. Route 2 runs Yunokawa – Yachigashira and
 *    Route 5 Yunokawa – Hakodate-dokku-mae by Suehiro-cho: each is its own
 *    line here, both on the shared stretch to Jujigai, so a ride from
 *    Suehiro-cho to Yachigashira shows its change at Jujigai. Changing
 *    there keeps one fare by the whole distance (the city's rules,
 *    docs/2014012100960/), as Bento prices one operator's run.
 *  - The Mount Hakodate ropeway: ¥1,200 one way, a 3-minute ride every
 *    15 minutes from 10:00, ¥1,800 return (334.co.jp/ropeway/price/);
 *    10 minutes here, a planning allowance for the ride and the wait.
 *    835.06 m long (334.co.jp/ropeway/spec/). 10 minutes' walk from
 *    Jujigai (hakobura.jp/spots/398); the walk's km ESTIMATED from the
 *    map, as are the station walks (0.2 and 0.1 km, 3 minutes with the
 *    wait).
 *  - Airport: Hakodate Taxi's shuttle bus to JR Hakodate Station, ¥700,
 *    about 8.8 km, calling at Yunokawa Onsen, Hakodate Keirin and
 *    Omori-cho on the way (hakotaxi.co.jp/shuttlebus/airport-en.shtml);
 *    about 20 minutes (its timetable there, and hokkaido-airports.com/en/
 *    hakodate/access/bus/).
 *  - The flight, Haneda – Hakodate: nine a day each way, 1 h 20 to 1 h 25
 *    out and 1 h 25 to 1 h 35 back (NAVITIME's timetable, navitime.co.jp/
 *    air/diagram/result?departure=HND&arrival=HKD and back); the larger of
 *    each. ¥15,000 is a typical one-way economy fare on ANA or JAL bought
 *    about four weeks ahead (ANA's return fares for mid-January 2027,
 *    ¥27,760–31,940; JAL's one way from ¥12,670 in February), so always an
 *    estimate (the flights decision).
 *  - Positions: Wikidata (stations, tram stops, the airport, the ropeway's
 *    foot); the summit station and the airport bus stop APPROXIMATE.
 *
 *  Not here: the city buses (to the Trappistine Convent and the botanical
 *  garden), the Hakodate Bus to the airport, the Mount Hakodate bus, the
 *  Seikan ferries, other flights.
 *
 *  Every number here is a SEED VALUE. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";

const HAYABUSA_TOKYO = "Hokkaido Shinkansen · Hayabusa (Tokyo–Shin-Hakodate-Hokuto)";
const HAYABUSA_SENDAI = "Hokkaido Shinkansen · Hayabusa (Sendai–Shin-Hakodate-Hokuto)";
const HAYABUSA_AOMORI = "Hokkaido Shinkansen · Hayabusa (Shin-Aomori–Shin-Hakodate-Hokuto)";
const LINER = "JR Hakodate Line · Hakodate Liner";
const TRAM_2 = "Hakodate City Tram · Route 2 (Yunokawa–Yachigashira)";
const TRAM_5 = "Hakodate City Tram · Route 5 (Yunokawa–Dock-mae)";
const ROPEWAY = "Mount Hakodate Ropeway";
const AIRPORT_BUS = "Hakodate Airport shuttle bus";
const FLIGHT_OUT = "Flight · Haneda–Hakodate";
const FLIGHT_BACK = "Flight · Hakodate–Haneda";
const c = "hakodate";

export const stations: Station[] = [
  { id: "shin-hakodate-hokuto", name: "Shin-Hakodate-Hokuto", nameJa: "新函館北斗", cityId: c, lat: 41.9047, lon: 140.6484, lines: [HAYABUSA_TOKYO, HAYABUSA_SENDAI, HAYABUSA_AOMORI, LINER, "JR Limited Express Hokuto (Shin-Hakodate-Hokuto–Sapporo)", "JR Limited Express Hokuto (Minami-Chitose–Shin-Hakodate-Hokuto)"] },
  { id: "hakodate", name: "Hakodate", nameJa: "函館", cityId: c, lat: 41.7737, lon: 140.7264, lines: [LINER, "JR Limited Express Hokuto (Hakodate–Sapporo)", "JR Limited Express Hokuto (Minami-Chitose–Hakodate)"] },
  { id: "hakodate-ekimae", name: "Hakodate-ekimae (tram)", nameJa: "函館駅前", cityId: c, lat: 41.7723, lon: 140.7278, lines: [TRAM_2, TRAM_5] },
  { id: "jujigai", name: "Jujigai", nameJa: "十字街", cityId: c, lat: 41.7641, lon: 140.7190, lines: [TRAM_2, TRAM_5] },
  { id: "suehiro-cho", name: "Suehiro-cho", nameJa: "末広町", cityId: c, lat: 41.7665, lon: 140.7120, lines: [TRAM_5] },
  { id: "horai-cho", name: "Horai-cho", nameJa: "宝来町", cityId: c, lat: 41.7611, lon: 140.7200, lines: [TRAM_2] },
  { id: "yachigashira", name: "Yachigashira", nameJa: "谷地頭", cityId: c, lat: 41.7532, lon: 140.7160, lines: [TRAM_2] },
  { id: "goryokaku-koen-mae", name: "Goryokaku-koen-mae", nameJa: "五稜郭公園前", cityId: c, lat: 41.7892, lon: 140.7520, lines: [TRAM_2, TRAM_5] },
  { id: "yunokawa-onsen", name: "Yunokawa-onsen", nameJa: "湯の川温泉", cityId: c, lat: 41.7800, lon: 140.7850, lines: [TRAM_2, TRAM_5] },
  { id: "yunokawa", name: "Yunokawa", nameJa: "湯の川", cityId: c, lat: 41.7811, lon: 140.7900, lines: [TRAM_2, TRAM_5] },
  { id: "hakodateyama-sanroku", name: "Mount Hakodate Ropeway (foot)", nameJa: "函館山ロープウェイ山麓駅", cityId: c, lat: 41.7601, lon: 140.7097, lines: [ROPEWAY] },
  { id: "hakodateyama-sancho", name: "Mount Hakodate Ropeway (summit)", nameJa: "函館山ロープウェイ山頂駅", cityId: c, lat: 41.7590, lon: 140.7045, lines: [ROPEWAY] },
  { id: "hakodate-station-bus", name: "Hakodate Station (airport bus)", nameJa: "函館駅前（空港シャトルバス）", cityId: c, lat: 41.7731, lon: 140.7270, lines: [AIRPORT_BUS] },
  { id: "hakodate-airport", name: "Hakodate Airport", nameJa: "函館空港", cityId: c, lat: 41.7700, lon: 140.8219, lines: [AIRPORT_BUS, FLIGHT_OUT, FLIGHT_BACK] },
];

const e = (partial: Omit<Edge, "mode"> & { mode?: Edge["mode"] }): Edge => ({ mode: "rail", stops: 1, ...partial });
const tram = (line: string, from: string, to: string, km: number, minutes: number, stops: number): Edge[] =>
  bothWays(e({ from, to, line, operator: "hakodate-tram", km, minutes, stops,
    note: "Pay when you get off; IC cards work." }));
/** Both routes share the stretch from Yunokawa to Jujigai. */
const trunk = (from: string, to: string, km: number, minutes: number, stops: number): Edge[] =>
  [TRAM_2, TRAM_5].flatMap((line) => tram(line, from, to, km, minutes, stops));
const walk = (from: string, to: string, km: number, minutes: number): Edge[] =>
  bothWays(e({ from, to, line: "walk", mode: "walk", km, minutes }));
const FLIGHT_NOTE = "A typical fare: it changes with the date and the airline.";

export const edges: Edge[] = [
  ...bothWays(e({ from: "tokyo", to: "shin-hakodate-hokuto", line: HAYABUSA_TOKYO, operator: "jr-east", km: 862.5, minutes: 237, stops: 5, fareJpy: 24200,
    note: "All seats reserved; the price varies a little with the season." })),
  ...bothWays(e({ from: "sendai", to: "shin-hakodate-hokuto", line: HAYABUSA_SENDAI, operator: "jr-east", km: 510.7, minutes: 147, stops: 3, fareJpy: 18500,
    note: "All seats reserved; the price varies a little with the season." })),
  ...bothWays(e({ from: "shin-aomori", to: "shin-hakodate-hokuto", line: HAYABUSA_AOMORI, operator: "jr-hokkaido", km: 148.8, minutes: 57, stops: 1, fareJpy: 8050,
    note: "All seats reserved; through the Seikan Tunnel under the strait." })),
  ...bothWays(e({ from: "shin-hakodate-hokuto", to: "hakodate", line: LINER, operator: "jr-hokkaido", km: 17.9, minutes: 22, stops: 5, fareJpy: 470,
    note: "Meets the Shinkansen. The rapids stop only at Goryokaku and are a little quicker." })),
  ...walk("hakodate", "hakodate-ekimae", 0.2, 3),
  ...walk("hakodate", "hakodate-station-bus", 0.1, 3),
  ...trunk("hakodate-ekimae", "jujigai", 1.3, 6, 3),
  ...trunk("hakodate-ekimae", "goryokaku-koen-mae", 3.0, 17, 8),
  ...trunk("goryokaku-koen-mae", "yunokawa-onsen", 3.0, 11, 7),
  ...trunk("yunokawa-onsen", "yunokawa", 0.5, 2, 1),
  ...tram(TRAM_5, "jujigai", "suehiro-cho", 0.6, 3, 1),
  ...tram(TRAM_2, "jujigai", "horai-cho", 0.4, 4, 1),
  ...tram(TRAM_2, "horai-cho", "yachigashira", 1.0, 5, 2),
  ...walk("jujigai", "hakodateyama-sanroku", 0.7, 10),
  ...bothWays(e({ from: "hakodateyama-sanroku", to: "hakodateyama-sancho", line: ROPEWAY, operator: "hakodate-ropeway", km: 0.8, minutes: 10, fareJpy: 1200,
    note: "A 3-minute ride every 15 minutes from 10:00; ¥1,800 return. Stops in high wind and for a few weeks of maintenance each year." })),
  ...bothWays(e({ from: "hakodate-station-bus", to: "hakodate-airport", line: AIRPORT_BUS, mode: "bus", operator: "hakodate-taxi", km: 8.8, minutes: 20, stops: 4, fareJpy: 700 })),
  e({ from: "haneda-t1-t2", to: "hakodate-airport", line: FLIGHT_OUT, mode: "flight", operator: "air", minutes: 85, fareJpy: 15000, note: FLIGHT_NOTE }),
  e({ from: "hakodate-airport", to: "haneda-t1-t2", line: FLIGHT_BACK, mode: "flight", operator: "air", minutes: 95, fareJpy: 15000, note: FLIGHT_NOTE }),
];
