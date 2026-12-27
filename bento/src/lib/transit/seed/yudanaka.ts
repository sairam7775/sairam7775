/** Yudanaka and Obuse, hand-seeded: the Nagano Electric Railway from Nagano,
 *  and the local bus on to Shibu Onsen and the snow monkeys.
 *
 *  Joined to the Nagano seed at Nagano, by the walk to the private railway's
 *  own station underground.
 *
 *  Sources (read 27 December 2026):
 *  - Trains: the railway's own fare table of 1 December 2025 and its
 *    timetable of 13 March 2021, still the current one (nagaden-net.co.jp/
 *    info/timetable). Nagano – Obuse ¥870, Obuse – Yudanaka ¥760, Nagano –
 *    Yudanaka ¥1,660, and ¥100 for the limited express however far. Minutes
 *    are the limited express's, usual run, each way (Nagano 9:53, Obuse
 *    10:16, Yudanaka 10:37; back 9:54, 10:15, 10:42 the slowest). Seven a
 *    day each way; locals between, about 65 to 80 minutes, with a change at
 *    Shinshu-Nakano. Every daily train's times are in `DEPARTURES`
 *    (engine/timed-rides.ts).
 *  - Nagano's change: about 15 minutes with buying a ticket, the railway's
 *    own figure (nagaden-net.co.jp/info/station/nagano), all of it on the walk.
 *  - Buses: Nagaden Bus lines 20, K and S (nagadenbus.co.jp/local, fares by
 *    stop and the weekday timetables of 1 October and 5 December 2026). The
 *    wait at Yudanaka is in `NEXT_TRAIN_CHANGES`.
 *  - One line name for each pair of stops, each with its own fare, so no
 *    ride is priced in parts.
 *  - Positions: OpenStreetMap. The buses' km ESTIMATED from the map.
 *
 *  Not here: the express bus from Nagano's East Exit to Snow Monkey Park.
 *  Its fare and timetable change with the season (¥3,000 from 5 December to
 *  5 April, seats limited; ¥2,000 from April to early December, as the Shiga Kogen
 *  express), which an edge can't hold: it is in the train's note and the
 *  park's tip. Nor Shiga Kogen, Nozawa Onsen, Shinshu-Nakano or Suzaka.
 *
 *  Every number here is a SEED VALUE. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";

const c = "yudanaka";
const NAGADEN = "Nagano Electric Railway Limited Express (Nagano–Yudanaka)";
const NAGADEN_OBUSE = "Nagano Electric Railway Limited Express (Nagano–Obuse)";
const NAGADEN_OBUSE_YUDANAKA = "Nagano Electric Railway Limited Express (Obuse–Yudanaka)";
const PARK_BUS = "Nagaden Bus (Yudanaka–Snow Monkey Park)";
const SHIBU_BUS = "Nagaden Bus (Yudanaka–Shibu Onsen)";
const SHIBU_PARK_BUS = "Nagaden Bus (Shibu Onsen–Snow Monkey Park)";

export const stations: Station[] = [
  { id: "nagaden-nagano", name: "Nagano (Nagano Electric Railway)", nameJa: "長野（長野電鉄）", cityId: "nagano-city", lat: 36.6440, lon: 138.1871, lines: [NAGADEN, NAGADEN_OBUSE] },
  // The next town but two; its sights are filed under Yudanaka, on the way.
  { id: "obuse", name: "Obuse", nameJa: "小布施", cityId: c, lat: 36.6989, lon: 138.3128, lines: [NAGADEN_OBUSE, NAGADEN_OBUSE_YUDANAKA] },
  { id: "yudanaka", name: "Yudanaka", nameJa: "湯田中", cityId: c, lat: 36.7417, lon: 138.4146, lines: [NAGADEN, NAGADEN_OBUSE_YUDANAKA, PARK_BUS, SHIBU_BUS] },
  { id: "shibu-onsen", name: "Shibu Onsen (bus)", nameJa: "渋温泉", cityId: c, lat: 36.7345, lon: 138.4306, lines: [SHIBU_BUS, SHIBU_PARK_BUS] },
  { id: "snow-monkey-park", name: "Snow Monkey Park (bus)", nameJa: "スノーモンキーパーク", cityId: c, lat: 36.7274, lon: 138.4441, lines: [PARK_BUS, SHIBU_PARK_BUS] },
];

const NOT_JR = "Not JR, so a JR pass doesn't cover it. The station is underground at Nagano, outside JR's gates on the Zenkoji side. About seven limited expresses a day; the slower trains between them take over an hour, most with a change at Shinshu-Nakano, and cost ¥100 less.";
const DIRECT = `${NOT_JR} An express bus also runs from Nagano's East Exit straight to the snow monkeys. In winter it needs a dated ticket sold with the park's, bought online up to the day before or, a limited number, that day at the machine in Aruyo, on the ground floor at the East Exit. You board in the order you queue, so you may wait for the next one; from spring to early December it's the Shiga Kogen line (¥2,000 in 2026). Its times: nagadenbus.co.jp/express/summer/shigakogen/`;
const train = (from: string, to: string, line: string, km: number, minutes: number, stops: number, fareJpy: number, note: string): Edge =>
  ({ from, to, line, mode: "rail", operator: "nagaden", km, minutes, stops, fareJpy, note });
const bus = (from: string, to: string, line: string, km: number, minutes: number, stops: number, fareJpy: number): Edge =>
  ({ from, to, line, mode: "bus", operator: "nagaden-bus", km, minutes, stops, fareJpy });

export const edges: Edge[] = [
  ...bothWays({ from: "nagano", to: "nagaden-nagano", line: "walk", mode: "walk", km: 0.3, minutes: 15 }),
  train("nagaden-nagano", "yudanaka", NAGADEN, 33.1, 45, 5, 1760, DIRECT),
  train("yudanaka", "nagaden-nagano", NAGADEN, 33.1, 46, 5, 1760, DIRECT),
  train("nagaden-nagano", "obuse", NAGADEN_OBUSE, 17.5, 23, 3, 970, NOT_JR),
  train("obuse", "nagaden-nagano", NAGADEN_OBUSE, 17.5, 24, 3, 970, NOT_JR),
  ...bothWays(train("obuse", "yudanaka", NAGADEN_OBUSE_YUDANAKA, 15.6, 22, 2, 860, NOT_JR)),
  bus("yudanaka", "snow-monkey-park", PARK_BUS, 3.8, 10, 9, 390),
  bus("snow-monkey-park", "yudanaka", PARK_BUS, 3.8, 14, 9, 390),
  bus("yudanaka", "shibu-onsen", SHIBU_BUS, 1.9, 4, 4, 250),
  bus("shibu-onsen", "yudanaka", SHIBU_BUS, 1.9, 10, 4, 250),
  bus("shibu-onsen", "snow-monkey-park", SHIBU_PARK_BUS, 1.9, 6, 5, 250),
  bus("snow-monkey-park", "shibu-onsen", SHIBU_PARK_BUS, 1.9, 4, 5, 250),
];
