/** Kawagoe, hand-seeded: "Little Edo", a day trip north-west of Tokyo. Its
 *  three stations: Kawagoe (JR and Tobu, the hub), Kawagoeshi (Tobu, one stop
 *  on) and Hon-Kawagoe (Seibu), a short walk from Kawagoeshi and the nearest
 *  to the old town. Joined to Tokyo's seed at Ikebukuro (Tobu and JR) and
 *  Takadanobaba (Seibu; Seibu-Shinjuku isn't in Bento's graph).
 *
 *  Frequent lines, so no times of their own (engine/timed-rides.ts): like
 *  Tokyo's trains, each ride is taken as it comes. Tobu's release gives its
 *  fast trains every 15 minutes in the weekday morning rush today and about
 *  every 10 from 13 March 2027; through the rest of the day they're ASSUMED
 *  as frequent (Tobu's own pages don't say). JR's through rapids and Seibu's
 *  expresses run every 20 minutes in the day (their timetables).
 *
 *  Sources (read 1 January 2027):
 *  - Tobu: km from ja.wikipedia 東武東上本線 (Kawagoe 30.5, Kawagoeshi 31.4).
 *    IC fares from Tobu's own table by km (tobu.co.jp/railway/ticket/guidance/
 *    and pdf/ticket/unchinTable.pdf), the one in force since 18 March 2023:
 *    31–35 km ¥481 (¥490 by ticket), 1–4 km ¥157 (¥160). Minutes from Tobu's
 *    release of 11 December 2026 on its timetable of 13 March 2027
 *    (tobu.co.jp/file.jsp?id=130861), which gives today's trains beside the
 *    new ones: today the 9:00 express from Ikebukuro is at Kawagoe at 9:33
 *    (33 minutes) and the 11:00 Kawagoe Limited Express at 11:25 (25); from
 *    13 March the 9:00 becomes a Kawagoe Limited Express (9:26) and the 11:00
 *    an express (11:33). Tobu's own access page says about 30 minutes. 33 is
 *    used, the express's, for today's timetable: recheck after 13 March 2027
 *    (kawagoe.test.ts fails from that day); the way back is ASSUMED
 *    the same (the weekday morning rush runs slower). Kawagoe to Kawagoeshi
 *    is 2 or 3 minutes in Tobu's TJ Liner timetable (tobu.co.jp/railway/tj/
 *    timetable/): 3. The Kawagoe Limited Express needs no extra charge
 *    (Tobu's release of 17 January 2019).
 *  - JR: JR East's line timetables for the Saikyo and Kawagoe Lines, January
 *    2027 edition (timetables.jreast.co.jp/2701/timetable-v/628d1.html, 628d2,
 *    628u2): the rapids that run through to Kawagoe, every 20 minutes in the
 *    day, take 54 minutes from Ikebukuro (the middle of them, weekdays and
 *    weekends alike) and 55 back, 15 stops. No fare on the edge: JR East's
 *    trunk band by km (fares.ts), 39.6 km from ja.wikipedia's 埼京線 and
 *    川越線 (a trunk line): ¥715 from Ikebukuro, ¥803 from Shinjuku. Those
 *    figures are the band's; JR East's own fare page refuses automated reads,
 *    so they were checked only against secondary sources. The line name is Tokyo's, so the train from
 *    Shinjuku or Shibuya runs on without a change.
 *  - Seibu: km from Seibu's own table (seiburailway.jp/file/202603_km.pdf):
 *    Takadanobaba – Hon-Kawagoe 45.5. IC fare from its table of 14 March 2026,
 *    when Seibu raised its fares (202603_fare_bykm.pdf): 45–48 km ¥592 (¥600
 *    by ticket). Minutes from Seibu's own timetable (seibu.ekitan.com, the
 *    edition of 15 March 2025 its site still links): the expresses from
 *    Takadanobaba reach Hon-Kawagoe in 56 or 57 minutes; the way back is
 *    ASSUMED the same. The Koedo limited express (41 to 49 minutes, every
 *    seat reserved, ¥600 more; seiburailway.jp/railway/reservedtrain/
 *    redarrow/) is in the note only: Bento takes the fastest ride, so it would
 *    put every plan on a reserved seat. In spring 2027 Seibu replaces it with
 *    the "Tokiiro Express", which also stops at Tanashi and Shin-Tokorozawa
 *    (seiburailway.jp/railways/tokiiro/: 「2027年春運行開始予定」); no date,
 *    times or charge yet, so the note stays the Koedo's until then
 *    (kawagoe.test.ts fails from 1 March 2027).
 *  - Positions: Wikidata (Q800995, Q4702993, Q842892). The walk between
 *    Kawagoeshi and Hon-Kawagoe is ESTIMATED from them (356 m straight, 6
 *    minutes by Bento's walking rule), with 3 minutes of waiting as Tokyo's
 *    walks carry.
 *
 *  Not here: the Fukutoshin Line's through trains from Shibuya, the TJ Liner
 *  (a paid seat, evenings), the trains to Kawagoe from Omiya alone, and the
 *  buses (the loop buses and Tobu's from the stations to the old town).
 *
 *  Every number here is a SEED VALUE. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";

const c = "kawagoe";
const TOBU = "Tobu Tojo Line · Express";
const JR = "JR Saikyo Line";
const SEIBU = "Seibu Shinjuku Line · Express";

export const stations: Station[] = [
  { id: "kawagoe", name: "Kawagoe", nameJa: "川越", cityId: c, lat: 35.9069, lon: 139.4828, lines: [TOBU, JR] },
  { id: "kawagoeshi", name: "Kawagoeshi", nameJa: "川越市", cityId: c, lat: 35.9139, lon: 139.4772, lines: [TOBU] },
  { id: "hon-kawagoe", name: "Hon-Kawagoe", nameJa: "本川越", cityId: c, lat: 35.9138, lon: 139.4812, lines: [SEIBU] },
];

const TOBU_NOTE = "Expresses run through the day; a few Kawagoe Limited Expresses are quicker. Neither needs a reservation or an extra charge. ¥490 by paper ticket.";
const JR_NOTE = "The rapids that run through to Kawagoe come about every 20 minutes; other trains stop at Omiya.";
const SEIBU_NOTE = "Expresses about every 20 minutes, ¥600 by paper ticket. The Koedo limited express from Takadanobaba is quicker, but every seat is reserved, for ¥600 more.";

const HOP_NOTE = "One stop. ¥160 by paper ticket.";

const tobu = (from: string, to: string, km: number, minutes: number, stops: number, fareJpy: number, note = TOBU_NOTE): Edge[] =>
  bothWays({ from, to, line: TOBU, mode: "rail", operator: "tobu", km, minutes, stops, fareJpy, note });

export const edges: Edge[] = [
  ...tobu("ikebukuro", "kawagoe", 30.5, 33, 7, 481),
  ...tobu("ikebukuro", "kawagoeshi", 31.4, 36, 8, 481),
  ...tobu("kawagoe", "kawagoeshi", 0.9, 3, 1, 157, HOP_NOTE),
  { from: "ikebukuro", to: "kawagoe", line: JR, mode: "rail", operator: "jr-east", km: 39.6, minutes: 54, stops: 15, note: JR_NOTE },
  { from: "kawagoe", to: "ikebukuro", line: JR, mode: "rail", operator: "jr-east", km: 39.6, minutes: 55, stops: 15, note: JR_NOTE },
  ...bothWays({ from: "takadanobaba", to: "hon-kawagoe", line: SEIBU, mode: "rail", operator: "seibu", km: 45.5, minutes: 57, stops: 15, fareJpy: 592, note: SEIBU_NOTE }),
  ...bothWays({ from: "kawagoeshi", to: "hon-kawagoe", line: "walk", mode: "walk", minutes: 9 }),
];
