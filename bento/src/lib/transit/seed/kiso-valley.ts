/** The Kiso Valley, hand-seeded: Nakatsugawa and Nagiso on the Chuo Line, and
 *  the buses to the post towns between them, Magome and Tsumago. Joined to
 *  the Takayama seed at Nagoya and to Matsumoto's and Nagano's.
 *
 *  Sources (read 27 December 2026):
 *  - The Shinano, unreserved: Nakatsugawa – Matsumoto ¥3,860 (108.2 km),
 *    – Nagano ¥5,350 (170.9 km) (Ekitan, sf-4436/st-3726, sf-3646/st-4436);
 *    Nagoya – Nakatsugawa ¥2,540 (jr-group.jp/shinano-ryokin.html; ¥1,340
 *    and the ¥1,200 charge). Down, the Shinano 5: Nagoya 09:00, Nakatsugawa
 *    09:50, Matsumoto 11:05; up, the 6 (Matsumoto 09:52, in at 11:05) and
 *    the 8 (Nagano 10:00, in at 12:05, Nagoya 13:01).
 *  - The rapid Nagoya – Nakatsugawa, ¥1,340, 73 to 80 minutes, about every
 *    half hour, and the local to Nagiso, ¥330, 18 minutes, 19.0 km (Ekitan,
 *    sf-4455/st-4436, sf-4436/st-3649).
 *  - Nakatsugawa – Magome: Kita Ena's Magome line (kitaena.co.jp/timetable,
 *    from 1 October 2025), ¥800, 25 minutes.
 *  - Nagiso – Tsumago – Magome: the town of Nagiso's buses
 *    (town.nagiso.nagano.jp/0000000015.html, tsumago.jp/access, from 1 April
 *    2026). Tsumago ¥300 from Nagiso, ¥1,000 from Magome, and ¥1,000 all the
 *    way, not ¥1,300: its own edge. How to pay and the step: tsumago.jp's
 *    "How to ride".
 *  - Their times, and the four days of the New Year notice, are in
 *    engine/timed-rides.ts.
 *  - Positions: OpenStreetMap. Tsumago's stop has no name there: the pair of
 *    stops 200 m north of the village. The buses' km ESTIMATED from the map.
 *
 *  The hub is Nakatsugawa: half-hourly trains from Nagoya and an hourly bus
 *  to Magome, where Nagiso has a train every hour or two. A stay in Tsumago
 *  goes on to Nagiso, which the notes on the way in say.
 *
 *  Not here: the few Shinanos that stop at Nagiso, the coach to the
 *  motorway stop below Magome, the seasonal 8:40 and 9:25 over the pass, the
 *  stop at the pass, and Narai, an hour up the line (its own city later).
 *
 *  Every number here is a SEED VALUE. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";
import { SHINANO } from "./matsumoto";

const c = "kiso-valley";
const RAPID = "JR Chuo Line · Rapid (Nagoya–Nakatsugawa)";
const LOCAL = "JR Chuo Line · Local (Nakatsugawa–Nagiso)";
const KITAENA = "Kita Ena Bus (Nakatsugawa–Magome)";
const TOWN_BUS = "Nagiso Town Bus (Nagiso–Tsumago–Magome)";

export const stations: Station[] = [
  { id: "nakatsugawa", name: "Nakatsugawa", nameJa: "中津川", cityId: c, lat: 35.5006, lon: 137.5028, lines: [SHINANO, RAPID, LOCAL, KITAENA] },
  { id: "nagiso", name: "Nagiso", nameJa: "南木曽", cityId: c, lat: 35.5988, lon: 137.6084, lines: [LOCAL, TOWN_BUS] },
  { id: "magome-bus", name: "Magome (bus)", nameJa: "馬籠", cityId: c, lat: 35.5247, lon: 137.5653, lines: [KITAENA, TOWN_BUS] },
  { id: "tsumago-bus", name: "Tsumago (bus)", nameJa: "妻籠", cityId: c, lat: 35.5790, lon: 137.5949, lines: [TOWN_BUS] },
];

const SEATS = "Unreserved; a reserved seat costs ¥330 more. From 25 December to 5 January every seat is reserved.";
const STAY = "Staying in Tsumago? Change here for the local train to Nagiso, then take the bus or a taxi, about 10 minutes.";
const TOWN_NOTE = "Pay the driver in cash as you get off, or with a paper ticket: Tsumago's tourist office sells them by card. No IC cards, and no ¥2,000, ¥5,000 or ¥10,000 notes. There's a step at the door.";

const shinano = (from: string, to: string, minutes: number, km: number, stops: number, fareJpy: number): Edge =>
  ({ from, to, line: SHINANO, mode: "rail", operator: "jr-central", km, minutes, stops, fareJpy, note: to === "nakatsugawa" ? `${SEATS} ${STAY}` : SEATS });
const town = (from: string, to: string, minutes: number, km: number, fareJpy: number): Edge =>
  ({ from, to, line: TOWN_BUS, mode: "bus", operator: "nagiso-town", km, minutes, fareJpy, note: TOWN_NOTE });

export const edges: Edge[] = [
  shinano("nagoya", "nakatsugawa", 50, 79.9, 3, 2540),
  shinano("nakatsugawa", "nagoya", 56, 79.9, 3, 2540),
  shinano("nakatsugawa", "matsumoto", 75, 108.2, 3, 3860),
  shinano("matsumoto", "nakatsugawa", 73, 108.2, 3, 3860),
  shinano("nakatsugawa", "nagano", 129, 170.9, 5, 5350),
  shinano("nagano", "nakatsugawa", 125, 170.9, 5, 5350),
  { from: "nagoya", to: "nakatsugawa", line: RAPID, mode: "rail", operator: "jr-central", km: 79.9, minutes: 77, stops: 15, fareJpy: 1340, note: STAY },
  { from: "nakatsugawa", to: "nagoya", line: RAPID, mode: "rail", operator: "jr-central", km: 79.9, minutes: 77, stops: 15, fareJpy: 1340 },
  ...bothWays({ from: "nakatsugawa", to: "nagiso", line: LOCAL, mode: "rail", operator: "jr-central", km: 19, minutes: 18, stops: 3, fareJpy: 330 }),
  ...bothWays({ from: "nakatsugawa", to: "magome-bus", line: KITAENA, mode: "bus", operator: "kitaena", km: 13, minutes: 25, fareJpy: 800 }),
  town("nagiso", "tsumago-bus", 7, 4, 300),
  town("tsumago-bus", "nagiso", 9, 4, 300),
  town("magome-bus", "tsumago-bus", 26, 9, 1000),
  town("tsumago-bus", "magome-bus", 28, 9, 1000),
  town("magome-bus", "nagiso", 35, 13, 1000),
  town("nagiso", "magome-bus", 35, 13, 1000),
];
