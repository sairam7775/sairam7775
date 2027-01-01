/** Kusatsu Onsen, hand-seeded: the onsen town high in north-west Gunma. No
 *  train goes there: the way in is JR to Naganohara-Kusatsuguchi, at the end
 *  of the Agatsuma Line's through trains, and JR Bus Kanto's bus up to the
 *  town's bus terminal, the hub, where a stay is. Two ways onto the Agatsuma
 *  Line: the limited express Kusatsu-Shima from Ueno, or the Shinkansen from
 *  Tokyo to Takasaki and the local train from there. Joined to Tokyo's seed
 *  at Tokyo and Ueno, and to Nagano's by the Hokuriku Shinkansen from
 *  Takasaki, which is new, with no city of its own. Tests that build a graph
 *  without Nagano leave Kusatsu out too.
 *
 *  Sources (read 1 January 2027):
 *  - Trains: JR East's timetables, January 2027 edition: the station
 *    timetables for Naganohara-Kusatsuguchi (timetables.jreast.co.jp/2701/
 *    timetable/tt1109/1109020.html, weekdays, and 1109021, weekends) and for
 *    the Agatsuma Line at Takasaki (tt0934/0934040 and 0934041), and each
 *    train's own page for its times (train/045/046961.html and the rest,
 *    listed in engine/timed-rides.ts). Each train page's calendar runs to
 *    12 March 2027. The limited express is "Kusatsu-Shima" (草津・四万), every
 *    seat reserved; two a day each way run every day, more on some days (◆).
 *    The locals are those that run right through between Takasaki and
 *    Naganohara-Kusatsuguchi, the same on weekdays and at weekends; those
 *    that end at Shin-Maebashi, a change short of Takasaki, aren't here.
 *  - Fares and km: Ekitan (ekitan.com/transit/fare/): Tokyo – Takasaki
 *    ¥2,090 and the Shinkansen's unreserved charge ¥2,510, 105.0 km, 49
 *    minutes on the Toki 333 (sf-2590/st-2448); Takasaki –
 *    Naganohara-Kusatsuguchi ¥1,230, 63.1 km (21.1 on the Joetsu Line to
 *    Shibukawa, 42.0 on the Agatsuma Line; sf-2448/st-2676); Ueno –
 *    Naganohara-Kusatsuguchi ¥3,190, 164.5 km (sf-1627/st-2676); Tokyo to
 *    Naganohara-Kusatsuguchi by the Shinkansen and the local on one ticket,
 *    ¥5,700 (sf-2590/st-2676, in fares.ts `TWO_TRAIN_FARES`). The limited
 *    express's reserved seat, ¥2,290, from jr-group.jp/kusatsu-ryokin/ (a
 *    guide site, not JR's own: SECONDARY; its ¥1,230 from Takasaki agrees
 *    with Ekitan), ¥5,480 in all in the regular season (¥200 less in the
 *    quiet season, as Ekitan gives for 12 January 2027, up to ¥400 more in
 *    the busiest). JR East's own fare pages refuse automated reads.
 *  - Takasaki – Nagano: JR East's Takasaki timetable for the Hokuriku
 *    Shinkansen (tt0934/0934020.html): only the Asama and the Hakutaka stop
 *    there, 27 on weekdays with no mark of running only some days, at most
 *    77 minutes apart (the weekend page wasn't read), so the
 *    ride is taken as it comes, as the Hakutaka on from Nagano is. The
 *    Asama 623's page (train/035/038681.html) and the Hakutaka 555's
 *    (035/038521). Ekitan (sf-2448/st-3646 and back): ¥2,090 and the
 *    unreserved charge ¥2,640, ¥4,730, 117.4 km. From
 *    Naganohara-Kusatsuguchi, JR's one ticket is ¥6,160 (sf-2676/st-3646),
 *    more than the two added up (¥5,960), so there is no through fare.
 *  - Bus: JR Bus Kanto's Kusatsu Kogen Line, the timetable from 26 December
 *    2026 (jrbuskanto.co.jp/bus_etc/cntimep01.cfm?pa=1&pb=1&pc=j0450121&pd=0
 *    and &st=2) and its fare table from 1 December 2026, when the line's
 *    fares went up (wp-content/uploads/naganohara20261201.pdf): ¥900 from
 *    Naganohara-Kusatsuguchi to Kusatsu Onsen Bus Terminal, 24 stops. The
 *    buses meet the trains; they can't be booked, you board in the order you
 *    queue, and a full bus takes no more. Pay on leaving, cash or an IC card.
 *    About 25 minutes (visit-gunma.jp's access guide; the timetable's
 *    locals take 25 to 28, the few non-stop ones 22). The km aren't
 *    published, so the edge has none.
 *  - Positions: OpenStreetMap (Nominatim): the terminal, the station and
 *    Takasaki station.
 *
 *  Modelling: the Shinkansen to Takasaki runs all day and is taken as it
 *  comes, as Tokyo's trains are. The Agatsuma Line's trains are nine a day
 *  each way, up to four hours apart (16:39 to 20:33 out), the limited express
 *  two, and the bus about hourly with gaps of up to 95 minutes: each has its
 *  own times in `DEPARTURES`, as Narai's trains do, so a day trip leaves by
 *  the last bus that meets the last train out (19:50 from the terminal for
 *  the 20:33 to Takasaki).
 *
 *  Not here: the direct highway buses from Tokyo Station and Busta Shinjuku
 *  (JR Bus Kanto's Joshu Yumeguri, about four hours) and from Shibuya (Tokyu
 *  Bus), and the bus from Karuizawa (Kusakaru Kotsu and Seibu Kanko), in the
 *  notes only: Bento doesn't model highway buses from Tokyo, and Karuizawa
 *  isn't in its graph. The limited express's calls at Takasaki and the rest
 *  of the way; the locals to Shin-Maebashi; the bus on to Mount Shirane,
 *  suspended with route 292 shut (jrbuskanto.co.jp/jwp/bus_etc/timetable).
 *  Kusatsu isn't in the Tokyo Wide Pass list (passes.ts): JR East's pass page
 *  refuses automated reads.
 *
 *  Every number here is a SEED VALUE. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";

const c = "kusatsu-onsen";
/** One name for the Toki, Tanigawa, Asama and Hakutaka on the shared
 *  trunk: as elsewhere in the seeds, each pair of stations has its own
 *  Shinkansen edge and line name (Tokyo – Nagano is the Kagayaki's, in
 *  nagano.ts), so no journey rides two of them in a row. */
export const SHINKANSEN = "Joetsu / Hokuriku Shinkansen (Tokyo–Takasaki)";
export const HOKURIKU = "Hokuriku Shinkansen · Asama / Hakutaka (Takasaki–Nagano)";
export const LOCAL = "JR Agatsuma Line · Local (Takasaki–Naganohara-Kusatsuguchi)";
export const EXPRESS = "JR Limited Express Kusatsu-Shima";
export const BUS = "JR Bus Kanto (Naganohara-Kusatsuguchi–Kusatsu Onsen)";

export const stations: Station[] = [
  { id: "takasaki", name: "Takasaki", nameJa: "高崎", cityId: null, lat: 36.3224, lon: 139.0125, lines: [SHINKANSEN, HOKURIKU, LOCAL] },
  { id: "naganohara-kusatsuguchi", name: "Naganohara-Kusatsuguchi", nameJa: "長野原草津口", cityId: null, lat: 36.5463, lon: 138.6498, lines: [LOCAL, EXPRESS, BUS] },
  { id: "kusatsu-onsen-bt", name: "Kusatsu Onsen Bus Terminal", nameJa: "草津温泉バスターミナル", cityId: c, lat: 36.6209, lon: 138.5964, lines: [BUS] },
];

const SHINKANSEN_NOTE = "Unreserved, on any Toki, Tanigawa, Asama or Hakutaka that stops at Takasaki; a reserved seat costs more.";
const HOKURIKU_NOTE = "Unreserved, by the Asama or the Hakutaka, about one or two an hour, with a gap of up to about 75 minutes in the late morning; the Kagayaki doesn't stop at Takasaki. A reserved seat costs more.";
const LOCAL_NOTE = "Local trains only, up to four hours apart: nine a day run right through from Takasaki. Some others need a change at Shin-Maebashi.";
const LOCAL_BACK_NOTE = "Local trains only, up to four hours apart: nine a day run right through to Takasaki, no through train between 16:39 and 20:33 (the 17:52 and 19:18 need a change at Shin-Maebashi). The limited express Kusatsu-Shima leaves at 13:07 and 15:43 for Ueno, every seat reserved.";
const EXPRESS_NOTE = "Every seat is reserved. Two run every day, more on some days. The fare shown is the regular season's: ¥200 less in the quiet season (as on 12 January 2027), ¥200 more in the busy season and ¥400 more in the busiest weeks.";
const HIGHWAY = "Direct highway buses also run from Tokyo Station and Busta Shinjuku (JR Bus Kanto's Joshu Yumeguri, about four hours) and from Shibuya; book those ahead.";
const BUS_UP_NOTE = `Meets the trains. It can't be booked: you board in the order you queue, and a full bus takes no more. Pay as you get off, in cash or by IC card. ${HIGHWAY}`;
const BUS_DOWN_NOTE = `The last bus that meets a train out leaves the terminal at 19:50, for the 20:33 to Takasaki. It can't be booked: you board in the order you queue. Pay as you get off, in cash or by IC card. ${HIGHWAY}`;

const local = (from: string, to: string, minutes: number, note: string): Edge =>
  ({ from, to, line: LOCAL, mode: "rail", operator: "jr-east", km: 63.1, minutes, stops: 18, fareJpy: 1230, note });
const express = (from: string, to: string, minutes: number): Edge =>
  ({ from, to, line: EXPRESS, mode: "rail", operator: "jr-east", km: 164.5, minutes, stops: 9, fareJpy: 5480, note: EXPRESS_NOTE });
const bus = (from: string, to: string, note: string): Edge =>
  ({ from, to, line: BUS, mode: "bus", operator: "jr-bus-kanto", minutes: 25, stops: 24, fareJpy: 900, note });

export const edges: Edge[] = [
  // The Asama 623's times, a train read whole: 50 minutes and four stops
  // (Ueno, Omiya, Kumagaya, Takasaki). Ekitan's Toki 333 takes 49, the
  // Hakutaka 555 46 with three stops.
  ...bothWays({ from: "tokyo", to: "takasaki", line: SHINKANSEN, mode: "rail", operator: "jr-east", km: 105.0, minutes: 50, stops: 4, fareJpy: 4600, note: SHINKANSEN_NOTE }),
  // The Asama 623 again: Takasaki 18:33, Nagano 19:24, 51 minutes, calling
  // at Annaka-Haruna, Karuizawa, Sakudaira and Ueda. A Hakutaka, which
  // skips Annaka-Haruna, takes 46 to 47: the Asama's, the larger, is used.
  ...bothWays({ from: "takasaki", to: "nagano", line: HOKURIKU, mode: "rail", operator: "jr-east", km: 117.4, minutes: 51, stops: 5, fareJpy: 4730, note: HOKURIKU_NOTE }),
  // The middle of each way's nine trains (81 to 95 minutes up, 82 to 96 down).
  local("takasaki", "naganohara-kusatsuguchi", 86, LOCAL_NOTE),
  local("naganohara-kusatsuguchi", "takasaki", 87, LOCAL_BACK_NOTE),
  // The quicker of each way's two trains (138 and 144, 139 and 146).
  express("ueno", "naganohara-kusatsuguchi", 138),
  express("naganohara-kusatsuguchi", "ueno", 139),
  bus("naganohara-kusatsuguchi", "kusatsu-onsen-bt", BUS_UP_NOTE),
  bus("kusatsu-onsen-bt", "naganohara-kusatsuguchi", BUS_DOWN_NOTE),
];
