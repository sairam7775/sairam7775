/** The Izu Peninsula, hand-seeded: one area, `izu`, from Atami down the east
 *  coast to Shimoda, and Shuzenji in the middle. The hub is Ito, the east
 *  coast's big onsen town, where the JR Ito Line meets the Izukyu Line:
 *  about 25 minutes from Atami and an hour from Shimoda. Joined to Tokyo's
 *  seed at Tokyo (the Kodama and the Odoriko) and to Hakone's at Odawara (the
 *  Tokaido Line on to Atami), to Kanagawa's at Yokohama and Ofuna (the
 *  Tokaido Line's locals to Atami) and to Nagoya, Kyoto and Shin-Osaka by
 *  the Shinkansen to Atami and Mishima. Mishima, where the Sunzu Line to
 *  Shuzenji starts, has no city.
 *
 *  Sources (read 2 January 2027):
 *  - Local trains and the Odoriko: JR East's line timetables, January 2027
 *    edition, "東海道線・伊東線・伊豆急行" down and up, weekdays
 *    (timetables.jreast.co.jp/2701/timetable-v/101d1.html and 101u1.html,
 *    read 2 January 2027; not read again since), which run through to
 *    Izukyu-Shimoda; Izukyu's own timetable from 14 March 2026
 *    (izukyu.co.jp/train/, the daily PDFs, the source to recheck) agrees:
 *    the last train from Izukyu-Shimoda that reaches Ito leaves at 21:24, the
 *    last daily Odoriko back at 15:08, and more limited expresses run on
 *    some days to 28 February 2027 (its 臨時運転 sheets). Each local hop
 *    takes the middle of its daily trains (engine/timed-rides.ts has none:
 *    they run about hourly or more often).
 *  - Izukyu's fares: its own table (izukyu.co.jp/fares/index.php, "2026年3月14日
 *    改定"), by ticket; the same table gives JR's fare from Atami to Ito
 *    (¥350) and from Tokyo to each station via the conventional lines. The
 *    Odoriko's charge: izukyu.co.jp/fares/express.php, "２０２５年２月１日以降
 *    乗車分": ¥2,380 from Tokyo to Izukyu's stations for a reserved or
 *    unassigned seat bought before boarding (¥260 more on board), the same
 *    all year; inside the Izukyu Line a flat ¥800. The Saphir Odoriko, all
 *    Green: ¥6,260 from Tokyo (regular season). The Kodama's unreserved charge
 *    to Atami, ¥1,760, on the same page.
 *  - JR fares the Izukyu page doesn't give: Ekitan (ekitan.com/transit/fare/,
 *    its normal-ticket figures, not the hidden EX-booking columns):
 *    Tokyo – Atami ¥1,980 + ¥1,760 = ¥3,740 by the Kodama, 104.6 km, 43
 *    minutes (sf-2590/st-1506, read 3 January 2027); Tokyo – Izukyu-Shimoda
 *    ¥5,950 (sf-2590/st-1555): JR's one ticket ¥2,330 + ¥1,760 to Ito and
 *    Izukyu's ¥1,860, so Tokyo – Ito by the Kodama is ¥4,090, the same as
 *    ¥3,740 to Atami and ¥350 on (no through fare needed);
 *    Tokyo – Mishima ¥2,310 + ¥1,760, 120.7 km, 50 minutes on the Kodama 801
 *    (sf-2590/st-3063); Atami – Mishima ¥330, 16.1 km, 13 minutes on the
 *    Tokaido Line (sf-1506/st-3063); Odawara – Atami ¥440, 20.7 km
 *    (sf-1759/st-1506); Ito – Mishima ¥610 on one ticket, 33.0 km
 *    (sf-1588/st-3063). Odawara – Ito is one ticket at ¥720 (Izukyu's table,
 *    "小田原 720"). Yokohama – Atami ¥1,410, 75.8 km, and Ofuna – Atami
 *    ¥1,040, 58.1 km, on the Tokaido Line's local (sf-3260/st-1506,
 *    sf-1721/st-1506 and back); minutes the middle of the weekday locals in
 *    JR East's table read on 2 January: 82 down and 79 up from Yokohama, 66
 *    and 65 from Ofuna;
 *    Izukyu's table gives ¥1,790 and ¥1,410 to Ito on one ticket, more than
 *    the two added up, so no through fare). From the west, Ekitan's
 *    Shinkansen timetables for each pair (transit/shinkansen/section/...,
 *    read 3 January 2027) and its fares, unreserved: Nagoya – Atami ¥8,240,
 *    261.4 km, Kyoto – Atami ¥11,550, 409.0 km, Shin-Osaka – Atami ¥12,100,
 *    448.0 km, by the Kodama: to Atami from Nagoya about every half hour
 *    (6:42–20:46), from Kyoto hourly 8:10–19:10, from Shin-Osaka hourly
 *    7:54–18:54; back from Atami to Nagoya about every half hour to 21:13,
 *    to Kyoto and Shin-Osaka hourly 7:43–16:43 and then only 20:43. Three
 *    Hikari a day stop at Atami each way (to Atami from Nagoya 9:43, 11:43,
 *    17:43; from Atami 10:40, 16:40, 18:40): Izukyu's timetable of trains
 *    that run every day lists the same three (700A, 704A, 716A down; 707A,
 *    719A, 655A up). Nagoya – Mishima ¥7,910, 245.3 km, Kyoto – Mishima
 *    ¥10,780, 392.9 km, Shin-Osaka – Mishima ¥11,770, 431.9 km, by the Hikari
 *    that stop there: six each way on the one date read (Sunday 3 January
 *    2027, in the New Year holidays), about two hours apart; no page read
 *    says which run every day. On to Ito on one JR ticket (fares.ts): by the
 *    Kodama via Atami, Nagoya ¥8,260, Kyoto ¥11,790, Shin-Osaka ¥12,340; by
 *    the Hikari to Mishima and back, Nagoya ¥8,260, Kyoto ¥11,350,
 *    Shin-Osaka ¥12,340 (an estimate). JR East's own fare pages aren't used.
 *  - The Sunzu Line: Izuhakone Railway's fare table (izuhakone.co.jp, 運賃表,
 *    the PDF to 12 March 2027: Mishima – Shuzenji ¥550, 19.8 km; the PDF
 *    from 13 March 2027: ¥650). About 32 minutes: the Shuzenji tourism
 *    association's access page (shuzenji-kankou.com/access2.html) and the
 *    temple's (shuzenji-temple.jp/access-shuzenji). The railway's own
 *    timetable is a search page Bento doesn't read.
 *  - The bus from Shuzenji station to Shuzenji Onsen: "修善寺温泉行き" about 10
 *    minutes to the last stop, the same two pages; the temple's says its
 *    times are on Tokai Bus's site, which serves them only through NAVITIME's timetable
 *    service, not used here, and no page read gives its fare.
 *  - Positions: OpenStreetMap (Nominatim), as marked.
 *
 *  Modelling: the local trains from Atami run through onto the Izukyu Line,
 *  so the two are one line name with each company's fare on its own part
 *  (as the Toyoko train onto the Minatomirai Line); Izukyu's fares between
 *  stations further apart are `THROUGH_FARES.izukyu`. The Odoriko runs from
 *  Tokyo only, one edge per station it's sold to with Izukyu's published
 *  fare and charge, marked `izukyu` as the Fuji Excursion is `fujikyu`, so no
 *  JR pass is shown covering it, and the JR TOKYO Wide Pass leaves it out
 *  (`excludeLines` in passes.ts): what the pass pays on it isn't known.
 *  Only the four that run every day are in
 *  `DEPARTURES`. From Tokyo the Kodama to Atami and the local on are quicker
 *  (74 minutes to Ito against 96 to 105 by the Odoriko), so a journey to
 *  Izu takes them; the Odoriko is there for a journey to the Izukyu Line's
 *  stations and in the notes. From the west the Hikari to Mishima and the
 *  local back to Atami is quicker than the Kodama to Atami; each
 *  Shinkansen pair has a line name of its own, as elsewhere, so no journey
 *  rides two in a row.
 *
 *  Not here: the Tokaido Line's local and rapid trains from Tokyo to Atami,
 *  the Odoriko's other stops and its trains to Shuzenji, the Saphir
 *  Odoriko as an edge (Green only; in the notes), the Odoriko's seasonal
 *  trains, the Hikari to Atami (in the notes), the Kodama to Mishima from
 *  the west, Shizuoka and the stations between, Tokai Bus's lines (Mount Omuro and the seven falls have no
 *  station), the west coast.
 *
 *  Every number here is a SEED VALUE. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";

const c = "izu";
export const KODAMA = "Tokaido Shinkansen · Kodama";
export const LOCAL = "JR Ito Line / Izukyu Line · Local";
export const ODORIKO = "JR Limited Express Odoriko";
export const SUNZU = "Izuhakone Railway Sunzu Line";
export const BUS = "Bus (Shuzenji–Shuzenji Onsen)";
export const TOKAIDO_ATAMI = "JR Tokaido Line · Local (Odawara–Atami)";
export const TOKAIDO_MISHIMA = "JR Tokaido Line · Local (Atami–Mishima)";
export const TOKAIDO_YOKOHAMA = "JR Tokaido Line · Local (Yokohama–Atami)";
export const KODAMA_NAGOYA = "Tokaido Shinkansen · Kodama (Nagoya–Atami)";
export const KODAMA_KYOTO = "Tokaido Shinkansen · Kodama (Kyoto–Atami)";
export const KODAMA_SHIN_OSAKA = "Tokaido Shinkansen · Kodama (Shin-Osaka–Atami)";
export const HIKARI_NAGOYA = "Tokaido Shinkansen · Hikari (Nagoya–Mishima)";
export const HIKARI_KYOTO = "Tokaido Shinkansen · Hikari (Kyoto–Mishima)";
export const HIKARI_SHIN_OSAKA = "Tokaido Shinkansen · Hikari (Shin-Osaka–Mishima)";

export const stations: Station[] = [
  // Approximate: between the station's two bus stops (OpenStreetMap).
  { id: "atami", name: "Atami", nameJa: "熱海", cityId: c, lat: 35.1033, lon: 139.0785, lines: [KODAMA, LOCAL, TOKAIDO_ATAMI, TOKAIDO_MISHIMA, TOKAIDO_YOKOHAMA, KODAMA_NAGOYA, KODAMA_KYOTO, KODAMA_SHIN_OSAKA] },
  { id: "ito", name: "Ito", nameJa: "伊東", cityId: c, lat: 34.9747, lon: 139.0922, lines: [LOCAL] }, // OpenStreetMap
  { id: "jogasaki-kaigan", name: "Jogasaki-Kaigan", nameJa: "城ヶ崎海岸", cityId: c, lat: 34.8895, lon: 139.1215, lines: [LOCAL] }, // OpenStreetMap
  // Approximate: the bus stop at the station (OpenStreetMap).
  { id: "izu-kogen", name: "Izu-Kogen", nameJa: "伊豆高原", cityId: c, lat: 34.8788, lon: 139.1086, lines: [LOCAL, ODORIKO] },
  // Approximate: the bus stop at the station (OpenStreetMap).
  { id: "kawazu", name: "Kawazu", nameJa: "河津", cityId: c, lat: 34.7472, lon: 138.9965, lines: [LOCAL, ODORIKO] },
  { id: "izukyu-shimoda", name: "Izukyu-Shimoda", nameJa: "伊豆急下田", cityId: c, lat: 34.6791, lon: 138.9445, lines: [LOCAL, ODORIKO] }, // OpenStreetMap
  { id: "mishima", name: "Mishima", nameJa: "三島", cityId: null, lat: 35.1260, lon: 138.9118, lines: [KODAMA, TOKAIDO_MISHIMA, SUNZU, HIKARI_NAGOYA, HIKARI_KYOTO, HIKARI_SHIN_OSAKA] }, // OpenStreetMap
  { id: "shuzenji", name: "Shuzenji", nameJa: "修善寺", cityId: c, lat: 34.9792, lon: 138.9505, lines: [SUNZU, BUS] }, // OpenStreetMap
  { id: "shuzenji-onsen", name: "Shuzenji Onsen (bus)", nameJa: "修善寺温泉", cityId: c, lat: 34.9716, lon: 138.9297, lines: [BUS] }, // OpenStreetMap: the stop
];

const KODAMA_NOTE = "Unreserved, on a Kodama (some Hikari stop too); a reserved seat costs more.";
const LOCAL_NOTE = "Local trains, about one or two an hour, most running through between Atami and Izukyu-Shimoda; some change at Ito or Izu-Kogen. Each company's fare is paid for its own part (JR to Ito, Izukyu beyond), and an IC card works on both.";
const ODORIKO_NOTE = "Every seat is reserved or \"unassigned\": buy the charge before boarding (¥260 more on board). Four run every day each way, all in the morning and early afternoon: from Tokyo at 9:00, 10:00, 12:00 and 13:00; back from Izukyu-Shimoda at 10:09, 12:06, 13:02 and 15:08. More run on some days up to 28 February. The Saphir Odoriko (11:00 from Tokyo, 14:18 back) is all Green cars and costs ¥3,880 more from Tokyo in the regular season. Bento counts no rail pass as covering this train.";
const SUNZU_NOTE = "Izuhakone Railway's own line, not JR: no JR pass covers it. Fares rise on 13 March 2027 (Mishima – Shuzenji ¥650).";
const BUS_NOTE = "Buses for Shuzenji Onsen (修善寺温泉行き) run to the last stop; check the times on Tokai Bus's site before you go. A taxi takes about 10 minutes.";
// Frequencies by direction, from Ekitan's section timetables for 3 January
// 2027 (a Sunday in the New Year holidays); the Hikari at Atami checked
// against Izukyu's timetable of trains that run every day.
const KODAMA_TO_ATAMI_NAGOYA = "Unreserved, on a Kodama, about every half hour; a reserved seat costs more. Three Hikari a day also stop at Atami (9:43, 11:43 and 17:43 from Nagoya), quicker. Change at Atami for Ito.";
const KODAMA_FROM_ATAMI_NAGOYA = "Unreserved, on a Kodama, about every half hour until about 21:00; a reserved seat costs more. Three Hikari a day also stop at Atami (10:40, 16:40 and 18:40), quicker.";
const KODAMA_TO_ATAMI_WEST = "Unreserved, on a Kodama, hourly from about 8:00 to 19:00; a reserved seat costs more. Three Hikari a day also stop at Atami, quicker. Change at Atami for Ito.";
const KODAMA_FROM_ATAMI_WEST = "Unreserved, on a Kodama, hourly from 7:43 to 16:43 and then not until 20:43; three Hikari a day also stop at Atami (10:40, 16:40 and 18:40). A reserved seat costs more.";
const HIKARI_MISHIMA_NOTE = "Unreserved, on the Hikari that stop at Mishima: on the day Bento's times were read, six each way, about two hours apart, so choose your train first; the Kodama take half an hour to nearly an hour longer. A reserved seat costs more.";
// Some end short of Atami: Izukyu's timetable lists Tokaido Line trains
// ending at Odawara and Kozu.
const YOKOHAMA_NOTE = "Local trains on the Tokaido Line that run through to Atami; some end short of it, at Odawara or Kozu.";

const local = (from: string, to: string, minutes: number, fareJpy: number, stops: number, operator = "izukyu", km?: number): Edge =>
  ({ from, to, line: LOCAL, mode: "rail", operator, km: km ?? null, minutes, stops, fareJpy, note: LOCAL_NOTE });
const odoriko = (from: string, to: string, minutes: number, fareJpy: number, stops: number): Edge =>
  ({ from, to, line: ODORIKO, mode: "rail", operator: "izukyu", minutes, stops, fareJpy, note: ODORIKO_NOTE });

export const edges: Edge[] = [
  // ---- The Kodama. Tokyo – Atami: the Kodama 803 leaves Tokyo 6:57 and
  // reaches Atami 7:43 (Izukyu's timetable), the 801 43 minutes on Ekitan:
  // the larger. Shinagawa, Shin-Yokohama, Odawara, Atami.
  ...bothWays({ from: "tokyo", to: "atami", line: KODAMA, mode: "rail", operator: "jr-central", km: 104.6, minutes: 46, stops: 4, fareJpy: 3740, note: KODAMA_NOTE }),
  // Tokyo – Mishima: Ekitan's Kodama 801, 6:30 to 7:20.
  ...bothWays({ from: "tokyo", to: "mishima", line: KODAMA, mode: "rail", operator: "jr-central", km: 120.7, minutes: 50, stops: 5, fareJpy: 4070, note: KODAMA_NOTE }),

  // ---- From the west (Ekitan's Shinkansen timetables, read 3 January 2027):
  // to Atami the Kodama, the middle of the day's trains each way (Nagoya 113
  // and 114, Kyoto 171 and 171, Shin-Osaka 187 and 188); to Mishima the
  // Hikari that stop there, the usual time each way (Nagoya 74 and 75, Kyoto
  // 110 and 111, Shin-Osaka 129 and 131). The pages read don't list the
  // stops between, so each is left at Bento's default of one.
  { from: "nagoya", to: "atami", line: KODAMA_NAGOYA, mode: "rail", operator: "jr-central", km: 261.4, minutes: 113, fareJpy: 8240, note: KODAMA_TO_ATAMI_NAGOYA },
  { from: "atami", to: "nagoya", line: KODAMA_NAGOYA, mode: "rail", operator: "jr-central", km: 261.4, minutes: 114, fareJpy: 8240, note: KODAMA_FROM_ATAMI_NAGOYA },
  { from: "kyoto", to: "atami", line: KODAMA_KYOTO, mode: "rail", operator: "jr-central", km: 409.0, minutes: 171, fareJpy: 11550, note: KODAMA_TO_ATAMI_WEST },
  { from: "atami", to: "kyoto", line: KODAMA_KYOTO, mode: "rail", operator: "jr-central", km: 409.0, minutes: 171, fareJpy: 11550, note: KODAMA_FROM_ATAMI_WEST },
  { from: "shin-osaka", to: "atami", line: KODAMA_SHIN_OSAKA, mode: "rail", operator: "jr-central", km: 448.0, minutes: 187, fareJpy: 12100, note: KODAMA_TO_ATAMI_WEST },
  { from: "atami", to: "shin-osaka", line: KODAMA_SHIN_OSAKA, mode: "rail", operator: "jr-central", km: 448.0, minutes: 188, fareJpy: 12100, note: KODAMA_FROM_ATAMI_WEST },
  { from: "nagoya", to: "mishima", line: HIKARI_NAGOYA, mode: "rail", operator: "jr-central", km: 245.3, minutes: 74, fareJpy: 7910, note: HIKARI_MISHIMA_NOTE },
  { from: "mishima", to: "nagoya", line: HIKARI_NAGOYA, mode: "rail", operator: "jr-central", km: 245.3, minutes: 75, fareJpy: 7910, note: HIKARI_MISHIMA_NOTE },
  { from: "kyoto", to: "mishima", line: HIKARI_KYOTO, mode: "rail", operator: "jr-central", km: 392.9, minutes: 110, fareJpy: 10780, note: HIKARI_MISHIMA_NOTE },
  { from: "mishima", to: "kyoto", line: HIKARI_KYOTO, mode: "rail", operator: "jr-central", km: 392.9, minutes: 111, fareJpy: 10780, note: HIKARI_MISHIMA_NOTE },
  { from: "shin-osaka", to: "mishima", line: HIKARI_SHIN_OSAKA, mode: "rail", operator: "jr-central", km: 431.9, minutes: 129, fareJpy: 11770, note: HIKARI_MISHIMA_NOTE },
  { from: "mishima", to: "shin-osaka", line: HIKARI_SHIN_OSAKA, mode: "rail", operator: "jr-central", km: 431.9, minutes: 131, fareJpy: 11770, note: HIKARI_MISHIMA_NOTE },

  // ---- The Tokaido Line's locals from Yokohama and Ofuna to Atami: fares from
  // Ekitan, minutes the middle of JR East's weekday locals (read 2 January).
  { from: "yokohama", to: "atami", line: TOKAIDO_YOKOHAMA, mode: "rail", operator: "jr-east", km: 75.8, minutes: 82, fareJpy: 1410, note: YOKOHAMA_NOTE },
  { from: "atami", to: "yokohama", line: TOKAIDO_YOKOHAMA, mode: "rail", operator: "jr-east", km: 75.8, minutes: 79, fareJpy: 1410, note: YOKOHAMA_NOTE },
  { from: "ofuna", to: "atami", line: TOKAIDO_YOKOHAMA, mode: "rail", operator: "jr-east", km: 58.1, minutes: 66, fareJpy: 1040, note: YOKOHAMA_NOTE },
  { from: "atami", to: "ofuna", line: TOKAIDO_YOKOHAMA, mode: "rail", operator: "jr-east", km: 58.1, minutes: 65, fareJpy: 1040, note: YOKOHAMA_NOTE },

  // ---- JR's Tokaido Line either side of Atami. Odawara – Atami: the middle
  // of the daily locals in JR East's table, 24 down and 21 up (Ekitan 23);
  // Hayakawa, Nebukawa, Manazuru, Yugawara, Atami. Atami – Mishima is JR
  // Central's: Ekitan's 13 minutes, calling at Kannami.
  { from: "odawara", to: "atami", line: TOKAIDO_ATAMI, mode: "rail", operator: "jr-east", km: 20.7, minutes: 24, stops: 5, fareJpy: 440 },
  { from: "atami", to: "odawara", line: TOKAIDO_ATAMI, mode: "rail", operator: "jr-east", km: 20.7, minutes: 21, stops: 5, fareJpy: 440 },
  ...bothWays({ from: "atami", to: "mishima", line: TOKAIDO_MISHIMA, mode: "rail", operator: "jr-central", km: 16.1, minutes: 13, stops: 2, fareJpy: 330 }),

  // ---- The local trains, Atami – Ito on JR (Kinomiya, Izu-Taga, Ajiro,
  // Usami, Ito) and on along the Izukyu Line. Minutes: the middle of each
  // hop's daily trains, down then up: Atami – Ito 23 and 23; Ito –
  // Jogasaki-Kaigan 21 and 19 (Minami-Ito, Kawana, Futo); Jogasaki-Kaigan –
  // Izu-Kogen 5 and 3; Izu-Kogen – Kawazu 30 and 30 (Izu-Okawa, Izu-Hokkawa,
  // Izu-Atagawa, Kataseshirata, Izu-Inatori, Imaihama-Kaigan); Kawazu –
  // Izukyu-Shimoda 13 and 16 (Inazusa, Rendaiji).
  local("atami", "ito", 23, 350, 5, "jr-east", 16.9),
  local("ito", "atami", 23, 350, 5, "jr-east", 16.9),
  local("ito", "jogasaki-kaigan", 21, 650, 4),
  local("jogasaki-kaigan", "ito", 19, 650, 4),
  local("jogasaki-kaigan", "izu-kogen", 5, 190, 1),
  local("izu-kogen", "jogasaki-kaigan", 3, 190, 1),
  local("izu-kogen", "kawazu", 30, 960, 7),
  local("kawazu", "izu-kogen", 30, 960, 7),
  local("kawazu", "izukyu-shimoda", 13, 560, 3),
  local("izukyu-shimoda", "kawazu", 16, 560, 3),

  // ---- The Odoriko from Tokyo: Izukyu's fare from Tokyo plus its ¥2,380
  // charge. Minutes: the middle of the four daily trains each way (Tokyo –
  // Izu-Kogen 122, 124, 129, 131; back 126, 123, 125, 122; Kawazu 148, 148,
  // 151, 153; back 148, 152, 151, 147; Izukyu-Shimoda 159, 159, 162, 164;
  // back 159, 163, 167, 160). Stops as the Odoriko 1: Shinagawa, Kawasaki,
  // Yokohama, Ofuna, Odawara, Yugawara, Atami, Ito, Izu-Kogen, Izu-Atagawa,
  // Izu-Inatori, Kawazu, Izukyu-Shimoda.
  odoriko("tokyo", "izu-kogen", 127, 3170 + 2380, 9),
  odoriko("izu-kogen", "tokyo", 124, 3170 + 2380, 9),
  odoriko("tokyo", "kawazu", 150, 4000 + 2380, 12),
  odoriko("kawazu", "tokyo", 150, 4000 + 2380, 12),
  odoriko("tokyo", "izukyu-shimoda", 161, 4280 + 2380, 13),
  odoriko("izukyu-shimoda", "tokyo", 162, 4280 + 2380, 13),

  // ---- The Sunzu Line, Mishima – Shuzenji, all twelve stops.
  ...bothWays({ from: "mishima", to: "shuzenji", line: SUNZU, mode: "rail", operator: "izuhakone", km: 19.8, minutes: 32, stops: 12, fareJpy: 550, note: SUNZU_NOTE }),

  // ---- The bus into the onsen town: unpriced, not free.
  ...bothWays({ from: "shuzenji", to: "shuzenji-onsen", line: BUS, mode: "bus", operator: "tokai-bus", minutes: 10, stops: 1, note: BUS_NOTE }),
];
