/** Rides that can't be taken at any hour. The graph says how long a ride
 *  takes, never when it runs: true enough for a train every ten minutes, not
 *  for a flight once a day, the last boat to an island or a country railway. For those, this
 *  says when they leave, and works out when a journey really gets there.
 *
 *  In code, not on the edges: like `FIRST_ARRIVAL_MIN` it is a planning rule,
 *  and the network's tables hold no times. A ride not listed here is taken to
 *  run whenever it is reached.
 *
 *  Times: flights from Ekitan's timetables (December 2026 and January 2027);
 *  the boats from Yaeyama Kanko Ferry's operation page, October to
 *  February (all read 25 December 2026: the sources are in seed/okinawa-flights.ts and seed/yaeyama.ts). Recheck after 31
 *  January 2027, and the boats in April. The Kerama boats: seed/kerama.ts, read 26
 *  December 2026, winter times; recheck them in March.
 *
 *  Only what nothing else covers: a last airport bus isn't here, since a taxi
 *  does the same trip (its note says when the last one goes). */
import { copy } from "@/copy";
import type { Mode, Route } from "@/lib/transit/types";
import type { TravelLeg } from "./types";
import { closedYearlyOn, yearlyRangeWords } from "./closures";
import { AIRPORT_BEFORE_MIN, changeCost } from "@/lib/transit/graph";

/** Minutes after midnight: every departure, where there are few, or only the
 *  last, where there are plenty before it. */
type Departures = { times: number[]; inAt?: number[] } | { last: number };

const at = (...hhmm: string[]) => hhmm.map((t) => Number(t.split(":")[0]) * 60 + Number(t.split(":")[1]));
const few = (...hhmm: string[]): Departures => ({ times: at(...hhmm) });
const last = (hhmm: string): Departures => ({ last: at(hhmm)[0] });
/** Rides of different speeds, "leaves>gets in": the route's minutes are one
 *  train's, so each says when it is really there. */
const trains = (...rows: string[]): Departures => ({ times: at(...rows.map((r) => r.split(">")[0])), inAt: at(...rows.map((r) => r.split(">")[1])) });

/** The same buses at a stop `min` minutes on. */
const plus = (min: number, from: string[]): Departures => ({ times: at(...from).map((t) => t + min) });
const UP_BUSES = ["7:10", "7:40", "8:25", "9:18", "9:20", "10:48", "11:15", "11:53", "12:30", "13:15", "13:33", "15:20", "15:58", "16:25", "17:40", "18:43"];
const DOWN_BUSES = ["6:50", "8:20", "9:21", "9:35", "10:28", "11:05", "11:41", "12:10", "12:26", "13:36", "13:50", "14:23", "15:06", "16:15", "16:51", "17:41", "17:56", "18:55", "19:01"];

/** The dates those buses are published for: the winter timetable (its
 *  notice of October 2026). */
const WINTER_BUSES: [string, string] = ["2026-12-05", "2027-04-05"];
/** The Kiso Valley's: JR's trains until its new timetable in March 2027, and
 *  the buses until the end of their year (seed/kiso-valley.ts). Recheck both
 *  then. */
const KISO_TRAINS: [string, string] = ["2026-03-14", "2027-03-12"];
const KISO_BUSES: [string, string] = ["2026-04-01", "2027-03-31"];
/** Kusatsu Onsen's trains and bus (seed/kusatsu.ts): from JR Bus Kanto's
 *  timetable of 26 December 2026 to 12 March 2027, the last date the JR
 *  train pages' calendars show. The bus page gives no end date: it is
 *  ASSUMED to change with the trains it meets. Recheck both then. */
const KUSATSU_TIMES: [string, string] = ["2026-12-26", "2027-03-12"];
export const PUBLISHED_FOR: Record<string, [string, string]> = {
  "yudanaka>snow-monkey-park": WINTER_BUSES,
  "yudanaka>shibu-onsen": WINTER_BUSES,
  "shibu-onsen>snow-monkey-park": WINTER_BUSES,
  "snow-monkey-park>shibu-onsen": WINTER_BUSES,
  "snow-monkey-park>yudanaka": WINTER_BUSES,
  "shibu-onsen>yudanaka": WINTER_BUSES,
  "nakatsugawa>nagiso": KISO_TRAINS,
  "nagiso>nakatsugawa": KISO_TRAINS,
  "nakatsugawa>magome-bus": KISO_BUSES,
  "magome-bus>nakatsugawa": KISO_BUSES,
  "nagiso>tsumago-bus": KISO_BUSES,
  "tsumago-bus>nagiso": KISO_BUSES,
  "tsumago-bus>magome-bus": KISO_BUSES,
  "magome-bus>tsumago-bus": KISO_BUSES,
  "nagiso>magome-bus": KISO_BUSES,
  "magome-bus>nagiso": KISO_BUSES,
  // Narai's local trains: the same JR timetable (seed/narai.ts). JR East's
  // pages name only the edition they follow (the JR timetable of January
  // 2027), no dates: the end, 12 March 2027, is an assumption tied to JR's
  // usual mid-March revision, carried over from the Kiso Valley's. Recheck
  // in February 2027.
  "matsumoto>narai": KISO_TRAINS,
  "narai>matsumoto": KISO_TRAINS,
  "nakatsugawa>narai": KISO_TRAINS,
  "narai>nakatsugawa": KISO_TRAINS,
  "narai>yabuhara": KISO_TRAINS,
  "yabuhara>narai": KISO_TRAINS,
  "narai>kiso-hirasawa": KISO_TRAINS,
  "kiso-hirasawa>narai": KISO_TRAINS,
  "takasaki>naganohara-kusatsuguchi": KUSATSU_TIMES,
  "naganohara-kusatsuguchi>takasaki": KUSATSU_TIMES,
  "ueno>naganohara-kusatsuguchi": KUSATSU_TIMES,
  "naganohara-kusatsuguchi>ueno": KUSATSU_TIMES,
  "naganohara-kusatsuguchi>kusatsu-onsen-bt": KUSATSU_TIMES,
  "kusatsu-onsen-bt>naganohara-kusatsuguchi": KUSATSU_TIMES,
};
/** Each of those rides' mode, as its edge has it (a test compares them with
 *  the network). Past its dates a bus inside a day is the assumed wait
 *  below and its stop's times are unknown (`busTimesUnknown`,
 *  `lastBusGone`); any other ride keeps its last published times. */
export const PUBLISHED_MODE: Record<string, Mode> = Object.fromEntries([
  ...["yudanaka>snow-monkey-park", "yudanaka>shibu-onsen", "shibu-onsen>snow-monkey-park", "snow-monkey-park>shibu-onsen", "snow-monkey-park>yudanaka", "shibu-onsen>yudanaka",
    "nakatsugawa>magome-bus", "magome-bus>nakatsugawa", "nagiso>tsumago-bus", "tsumago-bus>nagiso", "tsumago-bus>magome-bus", "magome-bus>tsumago-bus", "nagiso>magome-bus", "magome-bus>nagiso",
    "naganohara-kusatsuguchi>kusatsu-onsen-bt", "kusatsu-onsen-bt>naganohara-kusatsuguchi"].map((k) => [k, "bus"]),
  ...["nakatsugawa>nagiso", "nagiso>nakatsugawa", "matsumoto>narai", "narai>matsumoto", "nakatsugawa>narai", "narai>nakatsugawa",
    "narai>yabuhara", "yabuhara>narai", "narai>kiso-hirasawa", "kiso-hirasawa>narai",
    "takasaki>naganohara-kusatsuguchi", "naganohara-kusatsuguchi>takasaki", "ueno>naganohara-kusatsuguchi", "naganohara-kusatsuguchi>ueno"].map((k) => [k, "rail"]),
]);
/** A stop's times past its dates are unknown only for a bus. */
const busOnly = (key: string) => PUBLISHED_MODE[key] === "bus";
/** Assumed: the wait for such a bus on a date with no published times.
 *  Only a bus: a train, boat or flight then keeps its last published
 *  times, said as not confirmed (`followHop`, `unconfirmedLine`). */
const UNKNOWN_BUS_WAIT_MIN = 30;

/** By the two stations the ride runs between, "from>to". */
export const DEPARTURES: Record<string, Departures> = {
  "new-chitose-airport>naha-airport": few("11:30"),
  "naha-airport>new-chitose-airport": few("12:15"),
  "fukuoka-airport>ishigaki-airport": few("12:00"),
  "ishigaki-airport>fukuoka-airport": few("15:20"),
  "kansai-airport>miyako-airport": few("7:40"),
  "miyako-airport>kansai-airport": few("19:45"),
  "haneda-t1-t2>miyako-airport": few("7:50", "10:45", "12:00"),
  "miyako-airport>haneda-t1-t2": few("12:00", "14:55", "16:20"),
  "haneda-t1-t2>ishigaki-airport": few("6:25", "8:10", "11:40", "14:35"),
  "ishigaki-airport>haneda-t1-t2": few("10:50", "12:25", "15:55", "19:30"),
  "kansai-airport>ishigaki-airport": few("7:10", "9:55", "16:10"),
  "ishigaki-airport>kansai-airport": few("10:50", "19:50", "20:00"),
  "miyako-airport>ishigaki-airport": few("8:50", "11:35", "17:45"),
  "ishigaki-airport>miyako-airport": few("8:30", "14:50", "19:05"),
  "haneda-t1-t2>naha-airport": last("20:35"),
  "naha-airport>haneda-t1-t2": last("21:15"),
  "kansai-airport>naha-airport": few("6:55", "7:40", "8:20", "8:45", "9:10", "11:35", "14:55"),
  "naha-airport>kansai-airport": few("7:20", "12:05", "12:20", "18:40", "18:55", "19:35", "20:20"),
  "fukuoka-airport>naha-airport": last("20:45"),
  "naha-airport>fukuoka-airport": last("19:45"),
  "naha-airport>ishigaki-airport": last("19:25"),
  "ishigaki-airport>naha-airport": last("19:05"),
  "naha-airport>miyako-airport": last("18:10"),
  "miyako-airport>naha-airport": last("20:05"),
  // The boats are Yaeyama Kanko Ferry's; Anei Kanko's only add to them.
  "ishigaki-port>taketomi-port": few("7:30", "8:30", "9:30", "10:30", "11:30", "13:30", "14:30", "15:30", "16:00", "17:30"),
  "taketomi-port>ishigaki-port": few("7:50", "8:50", "9:50", "10:50", "11:50", "13:50", "14:50", "15:50", "16:20", "17:50"),
  "ishigaki-port>ohara-port": few("7:30", "9:00", "10:30", "14:00", "15:30", "16:10"),
  "ohara-port>ishigaki-port": few("8:30", "10:00", "11:30", "15:00", "16:30", "17:10"),
  // Queen Zamami leaves Zamami at 16:20, but at 16:00 on 10 January and 20
  // February 2027: 16:00 here, so no date's plan misses it.
  "tomari-north>zamami-port": few("9:00", "15:00"),
  "zamami-port>tomari-north": few("10:00", "16:00"),
  "tomari-north>tokashiki-port": few("9:00", "16:00"),
  "tokashiki-port>tomari-north": few("10:00", "17:00"),
  // The Nagano Electric Railway (timetable of 13 March 2021, still the
  // current one: seed/yudanaka.ts): the limited expresses, and the slower
  // trains that get in before the next express does, most with a change at
  // Shinshu-Nakano. Only what runs every day: not the Nonbiri (13:08 out,
  // 11:20 back, weekends and holidays), and the 6:46 back by its weekend
  // connection. The 8:30 meets the 9:09 express from Suzaka at Shinshu-Nakano.
  "nagaden-nagano>yudanaka": trains("6:15>7:32", "6:41>8:00", "7:05>8:27", "8:01>9:09", "8:30>9:37", "9:53>10:37", "10:26>11:36", "11:33>12:18", "11:48>12:57", "12:44>13:29", "12:57>14:04", "14:27>15:12", "14:41>15:48", "15:32>16:17", "15:41>16:59", "16:46>17:33", "16:48>18:05", "18:00>18:56", "18:50>19:56", "19:40>20:29", "19:58>21:07", "20:40>21:57", "22:14>23:08"),
  "yudanaka>nagaden-nagano": trains("6:21>7:34", "6:46>8:05", "7:15>8:12", "7:43>8:55", "8:10>9:23", "8:39>9:48", "9:19>10:35", "9:54>10:42", "10:19>11:32", "10:50>11:36", "12:00>13:12", "12:31>13:17", "13:11>14:30", "13:50>14:38", "14:16>15:36", "15:34>16:19", "15:59>17:05", "16:45>17:34", "17:15>18:37", "17:51>18:44", "18:15>19:27", "19:15>20:26", "20:11>21:17", "20:40>21:29", "21:17>22:31"),
  "obuse>yudanaka": trains("5:41>6:08", "5:55>6:37", "6:22>7:03", "6:48>7:32", "7:16>8:00", "7:44>8:27", "8:35>9:09", "9:15>9:37", "10:16>10:37", "10:59>11:36", "11:56>12:18", "12:24>12:57", "13:07>13:29", "13:29>14:04", "14:50>15:12", "15:14>15:48", "15:55>16:17", "16:18>16:59", "17:11>17:33", "17:24>18:05", "18:28>18:56", "19:25>19:56", "20:07>20:29", "20:31>21:07", "21:14>21:57", "22:41>23:08"),
  "yudanaka>obuse": trains("6:21>6:59", "6:46>7:29", "7:15>7:44", "7:43>8:21", "8:10>8:48", "8:39>9:14", "9:19>10:02", "9:54>10:15", "10:19>10:59", "10:50>11:12", "12:00>12:36", "12:31>12:53", "13:11>13:55", "13:50>14:12", "14:16>15:00", "15:34>15:55", "15:59>16:32", "16:45>17:10", "17:15>18:01", "17:51>18:16", "18:15>18:54", "19:15>19:52", "20:11>20:44", "20:40>21:01", "21:17>21:58", "22:10>22:41"),
  // Its buses to the snow monkeys, lines 20, K and S (nagadenbus.co.jp, from
  // 5 December 2026, read 27 December): up to 107 minutes apart. Only those
  // that run on weekdays and at weekends both. Recheck in April.
  "yudanaka>snow-monkey-park": few(...UP_BUSES),
  "yudanaka>shibu-onsen": few(...UP_BUSES),
  "shibu-onsen>snow-monkey-park": plus(4, UP_BUSES),
  "snow-monkey-park>shibu-onsen": few(...DOWN_BUSES),
  "snow-monkey-park>yudanaka": few(...DOWN_BUSES),
  "shibu-onsen>yudanaka": plus(4, DOWN_BUSES),
  // Up to Kamikochi and back, by Alpico's train and the bus that meets it
  // (visit-nagano.alpico.co.jp, read 27 December 2026): the 2026 season's
  // times, 17 April to 15 November. 2027's aren't out: the rides' notes say
  // so. Only the trains that meet a bus. Recheck in March.
  "matsumoto>shin-shimashima": trains("6:31>7:01", "7:15>7:49", "8:01>8:31", "8:43>9:14", "9:24>9:54", "10:10>10:40", "10:45>11:15", "11:30>12:00", "12:09>12:39", "12:50>13:20", "13:29>13:59", "14:08>14:38", "14:47>15:17"),
  "shin-shimashima>kamikochi-terminal": trains("7:10>8:15", "8:00>9:05", "8:40>9:45", "9:30>10:35", "10:05>11:10", "10:50>11:55", "11:30>12:35", "12:10>13:15", "12:50>13:55", "13:30>14:35", "14:10>15:15", "14:50>15:55", "15:30>16:35"),
  "kamikochi-terminal>shin-shimashima": trains("7:50>8:55", "9:30>10:35", "10:40>11:45", "11:25>12:30", "12:05>13:10", "12:40>13:45", "13:20>14:25", "14:05>15:10", "14:40>15:45", "15:15>16:20", "16:00>17:05", "16:40>17:45", "17:15>18:20", "17:55>19:00"),
  "shin-shimashima>matsumoto": trains("9:22>9:51", "10:53>11:22", "12:07>12:36", "12:48>13:17", "13:27>13:56", "14:06>14:35", "14:45>15:14", "15:25>15:55", "16:04>16:33", "16:43>17:13", "17:22>17:51", "18:00>18:29", "18:41>19:10", "19:25>19:54"),
  // The Kiso Valley (sources in seed/kiso-valley.ts, read 27 December 2026).
  // The local trains only: a Shinano between them costs more. The way there
  // is timed to when each leaves Nagiso.
  "nakatsugawa>nagiso": trains("7:41>8:11", "8:14>8:34", "10:00>10:19", "12:00>12:19", "13:00>13:19", "14:14>14:34", "15:59>16:18", "16:56>17:16", "17:56>18:16", "18:56>19:16", "20:00>20:19"),
  "nagiso>nakatsugawa": trains("8:26>8:46", "8:48>9:08", "10:07>10:28", "12:33>12:54", "13:26>13:46", "14:25>14:45", "16:26>16:45", "16:58>17:18", "18:04>18:25", "18:31>18:51", "19:30>19:51", "20:30>20:50"),
  // Only the buses that run on weekdays and at weekends both.
  "nakatsugawa>magome-bus": few("9:10", "9:55", "10:45", "11:15", "12:15", "13:15", "14:15", "15:15", "16:15"),
  "magome-bus>nakatsugawa": few("7:00", "9:45", "10:30", "11:20", "11:50", "12:50", "13:50", "14:50", "15:50", "16:50", "18:15"),
  "nagiso>tsumago-bus": few("8:40", "10:10", "10:30", "11:15", "12:10", "12:40", "13:30", "13:50", "14:15", "14:40", "16:35", "18:10"),
  "tsumago-bus>nagiso": few("7:39", "9:44", "9:50", "10:40", "11:21", "11:44", "11:50", "13:00", "13:24", "13:50", "13:51", "15:26", "15:40", "16:10", "16:14", "17:41"),
  "tsumago-bus>magome-bus": few("10:17", "12:47", "14:22", "16:42"),
  "magome-bus>tsumago-bus": few("10:55", "13:25", "15:00", "17:15"),
  "nagiso>magome-bus": few("10:10", "12:40", "14:15", "16:35"),
  "magome-bus>nagiso": few("10:55", "13:25", "15:00", "17:15"),
  // Narai's local trains (JR East's line timetables, January 2027 edition,
  // read 31 December 2026; sources in seed/narai.ts), the same every day.
  // Only trains that run all the way, with no change: those ending at
  // Shiojiri, Kiso-Fukushima or Agematsu are left out. JR's page gives
  // departures only at these small stations, so a train is timed to when it
  // leaves Narai, Yabuhara or Kiso-Hirasawa. Where it waits there (Narai to
  // Yabuhara at 13:11 and 14:14, Kiso-Hirasawa to Narai at 11:10), the wait
  // is in its time: those arrivals err late on purpose. On 26, 27 and 29 to 31 December
  // the 13:26 reaches Matsumoto at 14:20, not 14:14.
  "narai>matsumoto": trains("6:29>7:19", "7:28>8:15", "8:06>8:54", "9:17>10:48", "11:26>12:23", "13:26>14:14", "15:52>16:48", "16:57>17:47", "18:26>19:11", "19:36>20:24", "22:51>23:34"),
  "matsumoto>narai": trains("6:32>7:14", "7:42>8:44", "10:20>11:21", "12:13>13:11", "13:26>14:14", "14:28>15:36", "15:33>16:46", "16:17>17:30", "18:25>19:13", "19:19>20:08", "21:30>22:14"),
  "nakatsugawa>narai": trains("6:03>7:28", "6:43>8:06", "7:41>9:17", "10:00>11:26", "12:00>13:26", "14:14>15:52", "16:56>18:26", "17:56>19:36", "20:00>21:30", "21:30>22:51"),
  "narai>nakatsugawa": trains("7:14>8:46", "8:44>10:28", "11:21>12:54", "13:11>14:45", "15:36>17:18", "16:46>18:25", "17:30>18:51", "19:13>20:50", "22:14>23:35"),
  "narai>yabuhara": trains("7:14>7:20", "8:44>8:50", "11:21>11:27", "13:11>13:23", "14:14>14:27", "15:36>15:42", "16:46>16:52", "17:30>17:36", "19:13>19:19", "20:08>20:14", "22:14>22:20", "23:10>23:16"),
  "yabuhara>narai": trains("6:23>6:29", "7:21>7:28", "8:00>8:06", "9:11>9:17", "11:19>11:26", "13:19>13:26", "15:46>15:52", "16:50>16:57", "18:20>18:26", "19:29>19:36", "21:23>21:30", "22:45>22:51"),
  "narai>kiso-hirasawa": trains("6:29>6:33", "7:28>7:32", "8:06>8:10", "9:17>9:21", "11:26>11:30", "13:26>13:30", "15:52>15:56", "16:57>17:01", "18:26>18:30", "19:36>19:40", "21:30>21:34", "22:51>22:55"),
  "kiso-hirasawa>narai": trains("7:11>7:14", "8:38>8:44", "11:10>11:21", "13:02>13:11", "14:06>14:14", "15:32>15:36", "16:42>16:46", "17:27>17:30", "19:10>19:13", "20:05>20:08", "22:11>22:14", "23:07>23:10"),
  // Kusatsu Onsen (sources in seed/kusatsu.ts, read 1 January 2027). The
  // Agatsuma Line's locals that run right through, each from its own page
  // (JR East, January 2027 edition, train/045/048901 … 030/030641), the same
  // trains on weekdays and at weekends; those ending at Shin-Maebashi aren't
  // here. The Kusatsu-Shima 1 and 3 down, 2 and 4 up, the only two a day
  // each way that run every day (train/045/046961, 046971, 046981, 046991).
  "takasaki>naganohara-kusatsuguchi": trains("7:27>8:49", "8:53>10:19", "10:44>12:05", "11:44>13:19", "13:55>15:25", "17:08>18:35", "18:10>19:32", "19:17>20:43", "20:35>21:58"),
  "naganohara-kusatsuguchi>takasaki": trains("5:22>6:44", "6:04>7:37", "7:05>8:31", "7:38>9:10", "10:08>11:35", "14:21>15:57", "15:50>17:18", "16:39>18:03", "20:33>21:59"),
  "ueno>naganohara-kusatsuguchi": trains("10:00>12:18", "12:10>14:34"),
  "naganohara-kusatsuguchi>ueno": trains("13:07>15:26", "15:43>18:09"),
  // JR Bus Kanto's buses between the station and the terminal (timetable
  // from 26 December 2026), only those that run every day: not those marked
  // to run with extra trains, in set seasons (★, to 31 March) or on school
  // days. Where a weekday and a weekend bus leave at the same time, the
  // later arrival; where two daily buses do, the non-stop one.
  "naganohara-kusatsuguchi>kusatsu-onsen-bt": trains("7:54>8:19", "8:54>9:22", "10:26>10:54", "11:31>11:59", "12:12>12:37", "12:31>12:53", "13:26>13:51", "14:25>14:53", "14:45>15:07", "15:32>15:57", "16:54>17:19", "17:40>18:08", "18:40>19:05", "19:37>20:02", "20:48>21:13"),
  "kusatsu-onsen-bt>naganohara-kusatsuguchi": trains("6:20>6:45", "6:50>7:15", "8:10>8:38", "9:20>9:48", "10:25>10:53", "11:00>11:28", "12:00>12:22", "13:20>13:45", "14:40>15:02", "15:50>16:15", "17:00>17:25", "18:35>19:00", "19:50>20:15"),
  // Alpico's express bus between Nagano Station's East Exit and Ogizawa, for
  // the Alpine Route (seed/tateyama.ts): every bus of its 2026 season
  // timetable, 15 April to 30 November 2026, all daily
  // (alpico.co.jp/traffic/express/nagano_omachi/, read 2 January 2027).
  // 2027's aren't out: the rides' notes say so. Recheck in March.
  "nagano>ogizawa": trains("7:50>9:25", "8:15>10:00", "8:50>10:35", "10:30>12:15", "13:00>14:45", "14:30>16:15"),
  "ogizawa>nagano": trains("10:30>12:20", "12:00>13:50", "13:40>15:30", "14:40>16:30", "15:40>17:30", "17:00>18:50"),
};

/** The Tateyama Kurobe Alpine Route's rides, each way, from Tateyama
 *  Station to Ogizawa and on to Nagano by Alpico's bus (seed/tateyama.ts):
 *  shut from 1 December to 14 April. Its operator plans the 2027 season
 *  from 15 April to 30 November, the same dates as 2026's
 *  (alpen-route.com/_wp/information/154483, read 2 January 2027). The
 *  Chitetsu train to Tateyama Station runs all year and isn't here. */
function alpineRoute(): Record<string, string> {
  const stops = ["tateyama-station", "bijodaira", "murodo", "daikanbo", "kurobedaira", "kurobeko"];
  const pairs: [string, string][] = [...stops.slice(1).map((s, i) => [stops[i], s] as [string, string]), ["kurobe-dam", "ogizawa"], ["ogizawa", "nagano"]];
  return Object.fromEntries(pairs.flatMap(([a, b]) => [[`${a}>${b}`, "12-01..04-14"], [`${b}>${a}`, "12-01..04-14"]]));
}

/** Rides shut for part of every year, as `closedYearly` writes it. Only a
 *  dead end's, or a crossing no other journey takes (the Alpine Route,
 *  whose test keeps it so): the router takes no date, so a ride that other
 *  cities' journeys go by would still be routed over. The bus to Kamikochi
 *  runs from 17 April to 15 November "every year" (visit-nagano.alpico.co.jp,
 *  read 27 December 2026); no car or taxi may go up instead. */
export const NOT_RUNNING: Record<string, string> = {
  "shin-shimashima>kamikochi-terminal": "11-16..04-16",
  "kamikochi-terminal>shin-shimashima": "11-16..04-16",
  ...alpineRoute(),
};

/** A ride of a journey that is shut on its date. It has no departures, so it
 *  is never among the timed rides: no clock sum may meet it. */
export interface ClosedRide {
  mode: string;
  fromName: string;
  toName: string;
  range: string;
}

const shutOn = (from: string, to: string, date: string | undefined): string | null => {
  const range = NOT_RUNNING[`${from}>${to}`];
  return range && date ? closedYearlyOn({ closedYearly: [range] }, date) : null;
};

/** The first ride of a route that is shut on `date`, or null. */
export function closedRideOf(route: Route | null, date?: string): ClosedRide | null {
  for (const l of route?.legs ?? []) {
    const range = shutOn(l.from.id, l.to.id, date);
    if (range) return { mode: l.mode, fromName: l.from.name, toName: l.to.name, range };
  }
  return null;
}
export const closedRideLine = (r: ClosedRide): string => copy.plan.warnings.notRunning(r.mode, r.fromName, r.toName, yearlyRangeWords(r.range));

/** The town of Nagiso's buses from 31 December to 3 January (its notice of
 *  December 2026; tsumago.jp/2026-2027). Kita Ena's, on its holiday
 *  timetable then, are the ones above. */
const KISO_NEW_YEAR: Record<string, Departures> = {
  "nagiso>tsumago-bus": few("10:10", "12:40", "14:15", "15:45"),
  "tsumago-bus>nagiso": few("9:44", "11:21", "13:44", "15:26"),
  "tsumago-bus>magome-bus": few("10:17", "14:22"),
  "magome-bus>tsumago-bus": few("10:55", "15:00"),
  "nagiso>magome-bus": few("10:10", "14:15"),
  "magome-bus>nagiso": few("10:55", "15:00"),
};

/** A date's own departures, where a notice changes them. */
export const DEPARTURES_ON: Record<string, Record<string, Departures>> = {
  // Tokashiki's marathon. The fast boat's last back is 16:00 that day, but
  // the slow ferry leaves at 17:00, so the way back keeps its usual times.
  "2027-02-06": { "tomari-north>tokashiki-port": few("9:00", "15:00") },
  "2026-12-31": KISO_NEW_YEAR,
  "2027-01-01": KISO_NEW_YEAR,
  "2027-01-02": KISO_NEW_YEAR,
  "2027-01-03": KISO_NEW_YEAR,
};

/** How long before it leaves a traveller must be at the quay. Tokashiki's
 *  village asks for the ticket to be bought 30 minutes before (its FAQ);
 *  Zamami's only says to be aboard 10 minutes before, so 30 is cautious.
 *  A boat not listed is taken to be boarded as it leaves. */
const BOARD_BEFORE_MIN: Record<string, number> = {
  "tomari-north>zamami-port": 30,
  "zamami-port>tomari-north": 30,
  "tomari-north>tokashiki-port": 30,
  "tokashiki-port>tomari-north": 30,
};

/** One such ride in a journey. */
export interface TimedRide {
  fromName: string;
  toName: string;
  /** From setting out to being ready to board, a flight's time at the
   *  airport included. */
  readyMin: number;
  /** The part of `readyMin` spent boarding a boat. Unlike an airport's time
   *  it isn't in the route's minutes, so it counts as waiting. */
  boardMin?: number;
  /** Every departure, or only the last (`everyRide` false). */
  leaves: number[];
  /** Beside each departure, the minutes it takes over the route's own
   *  (fewer than none for a quicker one). */
  slowerMin?: number[];
  /** Its line in the leg's directions. */
  line?: string;
  /** A local bus: after the last one a taxi does the same trip. */
  taxi?: true;
  /** The first and last date its times are published for, when they end. */
  dates?: [string, string];
  /** A ride with such dates that is a boat or a flight: a train has none,
   *  a bus is `taxi`. For naming it when its times aren't confirmed. */
  mode?: "ferry" | "flight";
  /** Asked for on a date outside those: timed by its last published times
   *  all the same, which the day says (`unconfirmedLine`). Only a ride of
   *  a day's travel is asked for with a date; a hop's is followed on one. */
  unconfirmed?: true;
  /** Dates with their own times, on a ride asked for with no date
   *  (`travelFromGraph`): read by `onDate`. */
  on?: Record<string, Pick<TimedRide, "leaves" | "slowerMin" | "everyRide">>;
  everyRide: boolean;
}

/** A ride's departures on a date, or its usual ones. */
const departuresOn = (key: string, date?: string): Departures | undefined =>
  (date ? DEPARTURES_ON[date]?.[key] : undefined) ?? DEPARTURES[key];

/** Whether a ride's times are known for a date: its own that day, or its
 *  usual ones within the dates they are published for. */
const timesKnown = (key: string, date: string): boolean => {
  const dates = PUBLISHED_FOR[key];
  return DEPARTURES_ON[date]?.[key] != null || !dates || (date >= dates[0] && date <= dates[1]);
};

/** A listed ride's departures, for a ride of the route's `minutes`. */
const timesOf = (d: Departures, minutes: number): Pick<TimedRide, "leaves" | "slowerMin" | "everyRide"> =>
  ({ everyRide: "times" in d, leaves: "times" in d ? d.times : [d.last], ...("inAt" in d && d.inAt ? { slowerMin: d.inAt.map((x, k) => x - d.times[k] - minutes) } : {}) });

/** The ride as it runs on `date`. */
const onDate = (r: TimedRide, date: string): TimedRide => {
  const own = r.on?.[date];
  return own ? { ...r, slowerMin: undefined, dates: undefined, ...own } : r;
};

/** Whether a ride as it runs on `date` (`onDate`) has no times published
 *  for it. */
const pastItsDates = (r: TimedRide, date: string): boolean => Boolean(r.dates && (date < r.dates[0] || date > r.dates[1]));

/** The rides of a route that can't be taken at any hour, in order.
 *  `beforeMin`: what comes before it sets out; `date`: the day it is made,
 *  for one with its own times. */
export function timedRidesOf(route: Route | null, beforeMin = 0, date?: string): TimedRide[] {
  if (!route) return [];
  const out: TimedRide[] = [];
  // Changes are in the route's minutes and in no leg's: each is counted
  // where it happens (the router's rule: none on or off a walk or a flight).
  const changes = route.legs.map((l, i) => {
    const from = route.legs[i - 1];
    const ground = (x?: { mode: string }) => x != null && x.mode !== "walk" && x.mode !== "flight";
    return ground(from) && ground(l) && from.line !== l.line ? changeCost(l.from.id, from.line, l.line) : 0;
  });
  let min = beforeMin;
  for (const [i, l] of route.legs.entries()) {
    min += changes[i];
    const key = `${l.from.id}>${l.to.id}`;
    const d = departuresOn(key, date);
    const own = date ? [] : Object.entries(DEPARTURES_ON).flatMap(([on, rides]) => (rides[key] ? [[on, timesOf(rides[key], l.minutes)] as const] : []));
    const on = own.length ? Object.fromEntries(own) : null;
    const boardMin = BOARD_BEFORE_MIN[key];
    if (d && !shutOn(l.from.id, l.to.id, date)) out.push({ fromName: l.from.name, toName: l.to.name, readyMin: min + (l.airportMinutes ? AIRPORT_BEFORE_MIN : 0) + (boardMin ?? 0), ...(boardMin ? { boardMin } : {}), ...timesOf(d, l.minutes), ...(on ? { on } : {}), ...(l.mode === "bus" ? { taxi: true as const } : {}), ...(PUBLISHED_FOR[key] && !(date && DEPARTURES_ON[date]?.[key]) ? { dates: PUBLISHED_FOR[key] } : {}), ...(PUBLISHED_FOR[key] && (l.mode === "ferry" || l.mode === "flight") ? { mode: l.mode } : {}), ...(date && !timesKnown(key, date) ? { unconfirmed: true as const } : {}) });
    min += l.minutes + (l.airportMinutes ?? 0);
  }
  return out;
}

/** A ride that has gone by the time the traveller is there. */
export interface MissedRide {
  fromName: string;
  toName: string;
  /** When the last of the day leaves. */
  leavesMin: number;
  /** The latest they could set out and still catch it. */
  setOutBy: number;
}

/** What a departure adds to the route's minutes for being a slower one. */
export const slowerBy = (r: TimedRide, leaves: number) => r.slowerMin?.[r.leaves.indexOf(leaves)] ?? 0;

/** Following a journey's timed rides from when it sets out: the minutes they
 *  add to the route's (waiting, and riding a slower one), or the first one
 *  missed. */
export function followRides(setOut: number, rides: TimedRide[] | undefined): { waitMin: number; missed: MissedRide | null } {
  let waitMin = 0;
  for (const r of rides ?? []) {
    const ready = setOut + waitMin + r.readyMin;
    const end = r.leaves[r.leaves.length - 1];
    if (ready > end) return { waitMin, missed: { fromName: r.fromName, toName: r.toName, leavesMin: end, setOutBy: setOutBy(rides)! } };
    if (!r.everyRide) continue;
    const leaves = r.leaves.find((t) => t >= ready)!;
    waitMin += leaves - ready + (r.boardMin ?? 0) + slowerBy(r, leaves);
  }
  return { waitMin, missed: null };
}

/** What is said of a ride timed by its last published times, on a date
 *  they aren't published for. */
export const unconfirmedLine = (r: Pick<TimedRide, "fromName" | "toName" | "taxi" | "mode">): string =>
  copy.plan.warnings.timesUnconfirmed(r.taxi ? "bus" : r.mode ?? "rail", r.fromName, r.toName);

/** A hop inside a day on `date`, setting out then: when it gets there, the
 *  waits included, and the leg as it is made that day. On a date its times
 *  aren't published for, a bus is the assumed wait and a train, boat or
 *  flight its last published times, each said (`guessed`). A local bus that has
 *  gone is a taxi: no wait, and its fare isn't the bus's. Any other last ride
 *  that has gone is said (`gone`), with no wait: a day's clock can't run into
 *  the next morning. What is said is in the leg's detail too, which a day
 *  is saved with. */
export function followHop(setOut: number, leg: TravelLeg, date: string): { reachMin: number; leg: TravelLeg; gone: string[]; guessed: string[] } {
  const w = copy.plan.warnings;
  const at = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
  let added = 0;
  let made = leg;
  const gone: string[] = [];
  /** What the directions don't already say. */
  const unsaid: string[] = [];
  const guessed: string[] = [];
  for (const listed of leg.timed ?? []) {
    const r = onDate(listed, date);
    if (pastItsDates(r, date)) {
      if (r.taxi) {
        added += UNKNOWN_BUS_WAIT_MIN;
        guessed.push(w.busWaitGuessed(r.fromName, r.toName, UNKNOWN_BUS_WAIT_MIN));
        continue;
      }
      guessed.push(unconfirmedLine(r));
    }
    const f = followRides(setOut + added, [r]);
    if (!f.missed) {
      added += f.waitMin;
      continue;
    }
    if (!r.taxi || !r.line) unsaid.push((r.taxi ? w.lastBusGone : w.lastRideGone)(r.fromName, r.toName, at(f.missed.leavesMin)));
    gone.push((r.taxi ? w.lastBusGone : w.lastRideGone)(r.fromName, r.toName, at(f.missed.leavesMin)));
    if (!r.taxi) continue;
    if (r.line) made = { ...made, detail: made.detail.replace(r.line, () => copy.plan.transit.taxiFor(r.fromName, r.toName, at(f.missed!.leavesMin))), lines: made.lines.map((x) => (x === r.line ? copy.plan.transit.taxiFor(r.fromName, r.toName, at(f.missed!.leavesMin)) : x)) };
    const bus = made.rides?.find((x) => x.fromName === r.fromName && x.toName === r.toName);
    made = { ...made, fareJpy: made.fareJpy - (bus?.fareJpy ?? 0), unpricedRides: (made.unpricedRides ?? 0) + 1, ...(made.rides ? { rides: made.rides.filter((x) => x !== bus) } : {}) };
  }
  const said = [...unsaid, ...guessed];
  return { reachMin: setOut + leg.minutes + added, leg: said.length ? { ...made, detail: [made.detail, ...said].join(". ") } : made, gone, guessed };
}
export const reachBy = (setOut: number, leg: TravelLeg, date: string) => followHop(setOut, leg, date).reachMin;

/** What is said of a hop's rides, other than a bus, timed by times not
 *  published for `date`: for a way the day doesn't show as a hop (the way
 *  back from its last stop). */
export const unconfirmedOf = (leg: TravelLeg | null | undefined, date: string): string[] =>
  (leg?.timed ?? []).map((r) => onDate(r, date)).filter((r) => !r.taxi && pastItsDates(r, date)).map(unconfirmedLine);

/** Whether a local bus runs between two stops whose times aren't published
 *  for `date`. Not a train: it keeps its last published times. */
export const busTimesUnknown = (from: string, to: string, date: string): boolean =>
  busOnly(`${from}>${to}`) && !timesKnown(`${from}>${to}`, date);

/** When the last local bus between two stops leaves, if it has gone by
 *  `ready`; null when it hasn't, or a bus's times aren't published for the
 *  date. A train's are its last published ones then (`backWarnings`
 *  says so). */
export function lastBusGone(from: string, to: string, ready: number, date: string): number | null {
  const key = `${from}>${to}`;
  const own = DEPARTURES_ON[date]?.[key];
  const d = own ?? DEPARTURES[key];
  if (!d || !(own || PUBLISHED_FOR[key]) || (busOnly(key) && !timesKnown(key, date))) return null;
  const last = "times" in d ? d.times[d.times.length - 1] : d.last;
  return ready > last ? last : null;
}

/** When each of a journey's timed rides leaves, setting out then: null from
 *  the first one missed, and for a frequent one (taken as it comes). */
export function ridesTaken(setOut: number, rides: TimedRide[]): (number | null)[] {
  let waitMin = 0;
  let missed = false;
  return rides.map((r) => {
    const ready = setOut + waitMin + r.readyMin;
    const leaves = missed ? undefined : r.leaves.find((t) => t >= ready);
    if (leaves == null) missed = true;
    if (leaves == null || !r.everyRide) return null;
    waitMin += leaves - ready + (r.boardMin ?? 0) + slowerBy(r, leaves);
    return leaves;
  });
}

/** The latest a journey can set out and still make every one of its timed
 *  rides; undefined when it has none. */
export function setOutBy(rides: TimedRide[] | undefined): number | undefined {
  if (!rides?.length) return undefined;
  // Backwards: what the later rides need of the earlier ones.
  let by = Infinity;
  for (const r of [...rides].reverse()) {
    const ends = r.leaves.filter((t) => t - r.readyMin + (r.boardMin ?? 0) + slowerBy(r, t) <= by);
    by = Math.min(by, (ends.length ? ends[ends.length - 1] : r.leaves[0]) - r.readyMin);
  }
  return by;
}
