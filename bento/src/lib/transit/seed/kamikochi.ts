/** Kamikochi, hand-seeded: Alpico's train and bus up from Matsumoto, joined
 *  to the Matsumoto seed there.
 *
 *  Sources (read 27 December 2026):
 *  - Train and bus: Alpico's own page (visit-nagano.alpico.co.jp/timetable/
 *    kamikochi-matsumoto). Matsumoto – Shin-Shimashima ¥710, about 30
 *    minutes; Shin-Shimashima – Kamikochi ¥3,100 one way, 65 minutes. No
 *    return discount. Every bus needs a reservation both ways. The times of
 *    the 2026 season are in `DEPARTURES` (engine/timed-rides.ts); 2027's
 *    aren't published yet, and the notes say so. Recheck in March. Suica on
 *    the train: holdings.alpico.co.jp/topics/20261215_2.
 *  - The season: 17 April to 15 November every year (same page), in
 *    `NOT_RUNNING`. Private cars are barred all year.
 *  - Positions: OpenStreetMap. The train's and the bus's km ESTIMATED from
 *    the map.
 *
 *  Every sight is on foot from the terminal; the long walks are places of
 *  their own (places/seed/kamikochi.ts).
 *
 *  Not here: the two direct buses a day from Matsumoto (5:30, ¥5,000, and
 *  10:15, ¥4,600; none come back), the stop at Taisho Pond (11 minutes before
 *  the terminal on the way up), the buses from Sawando, Takayama and Tokyo,
 *  and the paths on past Myojin to Tokusawa and Yokoo.
 *
 *  Every number here is a SEED VALUE. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";

const c = "kamikochi";
const TRAIN = "Alpico Kamikochi Line";
const BUS = "Alpico Bus (Shin-Shimashima–Kamikochi)";

export const stations: Station[] = [
  { id: "shin-shimashima", name: "Shin-Shimashima", nameJa: "新島々", cityId: null, lat: 36.1898, lon: 137.8216, lines: [TRAIN, BUS] },
  { id: "kamikochi-terminal", name: "Kamikochi Bus Terminal", nameJa: "上高地バスターミナル", cityId: c, lat: 36.2462, lon: 137.6353, lines: [BUS] },
];

const TRAIN_NOTE = "Not JR, so a JR pass doesn't cover it. From platform 7 at Matsumoto. It takes Suica and other IC cards from 13 March 2027; before that, buy a ticket at the machine with cash.";
const LAST_SEASON = "The times are the 2026 season's; the new ones usually come out in spring, so check them before you book.";
const LIFT = "The bus has no lift or wheelchair space: a wheelchair goes folded in the hold.";
const UP_NOTE = `Book a departure online, from a month ahead: seats left over are sold that day at the station, and you sit where you like. No bus runs from 16 November to 16 April, and private cars can't drive up. ${LIFT} ${LAST_SEASON}`;
const DOWN_NOTE = `Book a departure back when you book the way up: the last bus leaves at 17:55 and can fill. Seats left are sold that day at the terminal. ${LIFT} ${LAST_SEASON}`;

const bus = (from: string, to: string, note: string): Edge => ({ from, to, line: BUS, mode: "bus", operator: "alpico", km: 32, minutes: 65, fareJpy: 3100, note });

export const edges: Edge[] = [
  ...bothWays({ from: "matsumoto", to: "shin-shimashima", line: TRAIN, mode: "rail", operator: "alpico", km: 14.4, minutes: 30, stops: 13, fareJpy: 710, note: TRAIN_NOTE }),
  bus("shin-shimashima", "kamikochi-terminal", UP_NOTE),
  bus("kamikochi-terminal", "shin-shimashima", DOWN_NOTE),
];
