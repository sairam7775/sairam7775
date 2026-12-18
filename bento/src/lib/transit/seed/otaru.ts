/** Otaru, hand-seeded: the Rapid Airport on from Sapporo to Minami-Otaru
 *  and Otaru, and the Chuo Bus and ropeway up Tenguyama.
 *
 *  Joined to the Sapporo seed at Sapporo, whose Rapid Airport line this
 *  continues: some airport trains run through from New Chitose to Otaru,
 *  so the line name is the same and the airport to Otaru is one ride.
 *
 *  Sources, read 18 December 2026:
 *  - The train: Ekitan route pages for 22 December 2026, Rapid Airport 35
 *    (Sapporo 10:00, Minami-Otaru 10:37, Otaru 10:41; nine stops to
 *    ten stops to Minami-Otaru: Soen, Kotoni, Teine, Inaho, Hoshioki, Hoshimi,
 *    Zenibako, Asari, Otaru-Chikko, Minami-Otaru) and Rapid Airport 64 (Otaru 10:17, Minami-Otaru
 *    10:20, Sapporo 10:58), the larger time each way. A through train from
 *    New Chitose takes 83 minutes to Otaru and 80 back (Ekitan); the
 *    graph's 81 both ways is the stretches' sum, the stop at Sapporo not
 *    modelled. Fares (Ekitan fare
 *    pages): Sapporo – Minami-Otaru ¥800, 32.2 km; Minami-Otaru – Otaru
 *    ¥210, 1.6 km; the through fares are in fares.ts. JR Hokkaido's airport
 *    page (jrhokkaido.co.jp/global/english/travel/airport.html) says only
 *    some airport trains go on to Otaru.
 *  - The bus: Chuo Bus route 9 from Otaru Station's terminal, bay 4, about
 *    17 minutes, ¥240 (tenguyama.ckk.chuo-bus.co.jp/access/). Chuo Bus's
 *    own timetable on NAVITIME (transfer.navitime.biz/chuo-bus/, read by
 *    the Codex review; it refuses automated reads here) has 20 minutes up
 *    and 17 down with 12 stops between, and the last bus down at 16:37 on
 *    1 January and 17:47 on 31 December and 2 and 3 January. The winter
 *    timetable (chuo-bus.co.jp/feature/dia-winter2026/pdf/otaru_E.pdf)
 *    says many buses don't run from 31 December to 3 January. The walk
 *    from the JR station to bay 4 is ESTIMATED.
 *  - The ropeway: 735 m, about 5 minutes, every 12 minutes
 *    (tenguyama.ckk.chuo-bus.co.jp/ropeway/). Summer ¥1,200 one way or
 *    ¥2,000 return, winter only the ¥2,000 return
 *    (tenguyama.ckk.chuo-bus.co.jp/hours-and-fees/). The return is charged
 *    on the ride up and the ride down is ¥0, so a day pays it once whether
 *    or not it comes back down between two stops: never half a ticket each.
 *  Positions: Wikidata for the two JR stations; the bus bay, the ropeway's
 *  foot and summit APPROXIMATE.
 *
 *  Not here: the city buses to the herring mansion and the aquarium, JR on
 *  to Yoichi, the Otaru – Sapporo highway buses.
 *
 *  Every number here is a SEED VALUE. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";

const AIRPORT = "JR Rapid Airport";
const BUS = "Chuo Bus · Tenguyama Ropeway Line (9)";
const ROPEWAY = "Otaru Tenguyama Ropeway";
const c = "otaru";

export const stations: Station[] = [
  { id: "otaru", name: "Otaru", nameJa: "小樽", cityId: c, lat: 43.1978, lon: 140.9939, lines: [AIRPORT] },
  { id: "minami-otaru", name: "Minami-Otaru", nameJa: "南小樽", cityId: c, lat: 43.1871, lon: 141.0077, lines: [AIRPORT] },
  { id: "otaru-ekimae-bus", name: "Otaru Station bus terminal", nameJa: "小樽駅前ターミナル", cityId: c, lat: 43.1972, lon: 140.9945, lines: [BUS] },
  { id: "tenguyama-sanroku", name: "Tenguyama Ropeway (foot)", nameJa: "天狗山ロープウエイ山麓駅", cityId: c, lat: 43.1738, lon: 140.9752, lines: [BUS, ROPEWAY] },
  { id: "tenguyama-sancho", name: "Tenguyama (summit)", nameJa: "天狗山山頂駅", cityId: c, lat: 43.1690, lon: 140.9705, lines: [ROPEWAY] },
];

const e = (partial: Omit<Edge, "mode"> & { mode?: Edge["mode"] }): Edge => ({ mode: "rail", stops: 1, ...partial });

export const edges: Edge[] = [
  e({ from: "sapporo", to: "minami-otaru", line: AIRPORT, operator: "jr-hokkaido", km: 32.2, minutes: 38, stops: 10, fareJpy: 800,
    note: "Board a train for Otaru: some airport trains end at Sapporo or Teine." }),
  e({ from: "minami-otaru", to: "sapporo", line: AIRPORT, operator: "jr-hokkaido", km: 32.2, minutes: 38, stops: 10, fareJpy: 800 }),
  ...bothWays(e({ from: "minami-otaru", to: "otaru", line: AIRPORT, operator: "jr-hokkaido", km: 1.6, minutes: 4, stops: 1, fareJpy: 210 })),
  ...bothWays(e({ from: "otaru", to: "otaru-ekimae-bus", line: "walk", mode: "walk", operator: null, km: 0.1, minutes: 3 })),
  e({ from: "otaru-ekimae-bus", to: "tenguyama-sanroku", line: BUS, mode: "bus", operator: "chuo-bus", minutes: 20, stops: 13, fareJpy: 240,
    note: "From bay 4, two or three an hour; fewer from 31 December to 3 January." }),
  e({ from: "tenguyama-sanroku", to: "otaru-ekimae-bus", line: BUS, mode: "bus", operator: "chuo-bus", minutes: 17, stops: 13, fareJpy: 240,
    note: "Check the time of the last bus down before going up, above all from 31 December to 3 January." }),
  e({ from: "tenguyama-sanroku", to: "tenguyama-sancho", line: ROPEWAY, operator: "tenguyama-ropeway", minutes: 5, stops: 1, fareJpy: 2000,
    note: "Every 12 minutes. The ¥2,000 return covers the ride down; in summer a one-way ticket is ¥1,200." }),
  e({ from: "tenguyama-sancho", to: "tenguyama-sanroku", line: ROPEWAY, operator: "tenguyama-ropeway", minutes: 5, stops: 1, fareJpy: 0,
    note: "On the return bought for the ride up." }),
];
