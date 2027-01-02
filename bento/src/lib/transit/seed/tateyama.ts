/** The Tateyama Kurobe Alpine Route, hand-seeded: the crossing from
 *  Tateyama Station (Toyama side) to Ogizawa (Nagano side), with the
 *  Toyama Chiho Railway up from Dentetsu-Toyama and Alpico's express bus
 *  down to Nagano. Joined to the other seeds at Toyama (a walk to
 *  Dentetsu-Toyama) and at Nagano.
 *
 *  One area, `tateyama`, with its hub at Murodo: the middle of the route,
 *  where its hotels and most sights are, and above every seasonal ride, so
 *  each way in is shut in winter. Tateyama Station and Ogizawa are ends of
 *  the crossing with no city: a stay is in Toyama, Nagano or up at Murodo.
 *
 *  Sources (read 2 January 2027; files and checks in the PR):
 *  - Season: the operator's notice of 1 December 2026
 *    (alpen-route.com/_wp/information/154483, en/2027info): the 2027 season
 *    is planned from 15 April to 30 November; 2026 ran the same dates
 *    (en/2026end, the 2026 timetable page). Every ride from Tateyama
 *    Station to Ogizawa, and Alpico's bus on to Nagano, is in
 *    `NOT_RUNNING` (engine/timed-rides.ts) from 1 December to 14 April.
 *  - Minutes and km: the operator's page of rides (en/transportation/):
 *    cable car 7 and 1.3 km, highland bus 50 and 23, tunnel electric bus 10
 *    and 3.7, ropeway 7 and 1.7, Kurobe cable car 5 and 0.8, Kanden tunnel
 *    electric bus 16 and 6.1, Chitetsu train 65 and 34, express bus 61 km.
 *    The dam walk, 15 minutes and about 600 m: its page for travellers who
 *    need help (information/required_help.html).
 *  - Fares: the operator's fare table, "current as of February 27, 2026"
 *    (en/fare/, the table in the page itself): Tateyama Station – Ogizawa
 *    ¥10,940 one way, the sum of its sections (¥1,090, ¥3,000, ¥2,200,
 *    ¥1,700, ¥1,150 and ¥1,800, the last for the dam walk and the Kanden
 *    bus together). Dentetsu-Toyama – Tateyama ¥1,420; Ogizawa – Nagano
 *    ¥4,300, as Alpico's own fare table (2025年4月15日改定). 2027's fares
 *    aren't published: these are 2026's, and the notes say so.
 *  - Alpico's express bus between Nagano Station East Exit and Ogizawa:
 *    alpico.co.jp/traffic/express/nagano_omachi/, its 2026 timetable
 *    (15 April to 30 November 2026), every bus daily, no booking. The times
 *    are in `DEPARTURES`; 2027's aren't out, and the notes say so.
 *  - Boarding times: only the cable car from Tateyama Station and the
 *    Kanden bus from Ogizawa need one (en/faq/, en/same-day-tickets/);
 *    busiest from the first departure to about 8:00 (information/calendar/).
 *    No buying or exchanging the day before, same-day tickets that day only,
 *    through tickets 5 days, no ATMs (en/faq/, en/same-day-tickets/).
 *  - Positions: OpenStreetMap (© OpenStreetMap contributors, ODbL).
 *    Kurobe Dam station APPROXIMATE, at the east end of the dam (way
 *    57033637). The walk from Toyama to Dentetsu-Toyama ESTIMATED by
 *    Bento's walking rule (180 m straight, 3 minutes), with the 3 minutes
 *    of waiting walks carry.
 *
 *  Not here: the mountain rides' departure times. 2027's timetable isn't
 *  published, and 2026's is only in PDF files that alpen-route.com's
 *  robots.txt keeps automated readers out of, so no last departure up
 *  there is known to Bento yet (a known gap, in transit.md). Nor Midagahara
 *  and Tengudaira (the highland bus's stops; its minutes to them aren't on
 *  the operator's pages), the local bus from Ogizawa to Shinano-Omachi and
 *  the JR Oito Line on to Matsumoto, the bus to Shomyo Falls, Lake Kurobe's
 *  boat, or the Chitetsu train's limited express charge.
 *
 *  Every number here is a SEED VALUE. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";

const c = "tateyama";
const CHITETSU = "Toyama Chiho Railway · Tateyama Line";
const CABLE = "Tateyama Cable Car";
const HIGHLAND = "Tateyama Highland Bus";
const TUNNEL = "Tateyama Tunnel Electric Bus";
const ROPEWAY = "Tateyama Ropeway";
const KUROBE_CABLE = "Kurobe Cable Car";
const KANDEN = "Kanden Tunnel Electric Bus";
const EXPRESS = "Alpico express bus (Nagano–Ogizawa)";

export const stations: Station[] = [
  { id: "dentetsu-toyama", name: "Dentetsu-Toyama", nameJa: "電鉄富山", cityId: "toyama-city", lat: 36.7005, lon: 137.2147, lines: [CHITETSU] },
  { id: "tateyama-station", name: "Tateyama Station", nameJa: "立山", cityId: null, lat: 36.5834, lon: 137.4455, lines: [CHITETSU, CABLE] },
  { id: "bijodaira", name: "Bijodaira", nameJa: "美女平", cityId: c, lat: 36.5833, lon: 137.4586, lines: [CABLE, HIGHLAND] },
  { id: "murodo", name: "Murodo", nameJa: "室堂", cityId: c, lat: 36.5775, lon: 137.5953, lines: [HIGHLAND, TUNNEL] },
  { id: "daikanbo", name: "Daikanbo", nameJa: "大観峰", cityId: c, lat: 36.5698, lon: 137.6316, lines: [TUNNEL, ROPEWAY] },
  { id: "kurobedaira", name: "Kurobedaira", nameJa: "黒部平", cityId: c, lat: 36.5671, lon: 137.6501, lines: [ROPEWAY, KUROBE_CABLE] },
  { id: "kurobeko", name: "Kurobeko", nameJa: "黒部湖", cityId: c, lat: 36.5665, lon: 137.6583, lines: [KUROBE_CABLE] },
  { id: "kurobe-dam", name: "Kurobe Dam", nameJa: "黒部ダム", cityId: c, lat: 36.5667, lon: 137.6647, lines: [KANDEN] },
  { id: "ogizawa", name: "Ogizawa", nameJa: "扇沢", cityId: null, lat: 36.5588, lon: 137.7207, lines: [KANDEN, EXPRESS] },
];

/** Said once each way in and out: on the cable car at Tateyama Station and
 *  the Kanden bus at Ogizawa (both ways), the rides at the two ends of the
 *  crossing, not on every ride between. */
const SEASON = "The route is shut in winter: its 2027 season is planned from 15 April to 30 November 2027.";
const FARES = "Fares are 2026's: 2027's aren't published yet.";
const NO_TIMES = "The 2027 timetable isn't published yet, so check the last departure before you go up.";
const TICKETS = "Tickets can't be bought or exchanged the day before; a same-day ticket is good for that day only, a through ticket for 5 days from its first use. There are no ATMs along the route.";
const END = `${SEASON} ${FARES} ${NO_TIMES} ${TICKETS}`;
const BOOK = "You need a boarding time for this ride: book it with a web ticket (2027's are planned to go on sale around early March) or at the ticket window on the day. Busiest from the first departure to about 8:00.";
const ALPICO = "Alpico's bus, no booking: seats are first come, first served. The times are the 2026 season's; check 2027's before you go.";
const ALPICO_SEASON = "It runs only in the route's season, 15 April to 30 November in 2026; the route's 2027 season is planned from 15 April to 30 November 2027.";

const ride = (from: string, to: string, line: string, mode: Edge["mode"], km: number, minutes: number, fareJpy: number, operator: string, note = ""): Edge =>
  ({ from, to, line, mode, operator, km, minutes, fareJpy, ...(note ? { note } : {}) });
const both = (a: string, b: string, line: string, mode: Edge["mode"], km: number, minutes: number, fareJpy: number, operator: string, up = "", down = up): Edge[] =>
  [ride(a, b, line, mode, km, minutes, fareJpy, operator, up), ride(b, a, line, mode, km, minutes, fareJpy, operator, down)];

export const edges: Edge[] = [
  ...bothWays({ from: "toyama", to: "dentetsu-toyama", line: "walk", mode: "walk", km: 0.2, minutes: 6 }),
  // All year: Chitetsu even adds a train each way from 1 December 2026
  // (chitetsu.co.jp/?p=85712). The ticket window: en/same-day-tickets/.
  ...bothWays({ from: "dentetsu-toyama", to: "tateyama-station", line: CHITETSU, mode: "rail", operator: "toyama-chiho", km: 34, minutes: 65, fareJpy: 1420,
    note: "From Dentetsu-Toyama, beside JR Toyama station; it runs all year. Some trains are limited expresses with a charge on top. In the season the Alpine Route ticket window here opens from 7:30 (some days 5:00) to 11:00." }),
  ...both("tateyama-station", "bijodaira", CABLE, "rail", 1.3, 7, 1090, "tateyama-kurobe", `${BOOK} ${END}`, END),
  // The bends: information/required_help.html.
  ...both("bijodaira", "murodo", HIGHLAND, "bus", 23, 50, 3000, "tateyama-kurobe", "The longest ride, on a road with many bends."),
  ...both("murodo", "daikanbo", TUNNEL, "bus", 3.7, 10, 2200, "tateyama-kurobe"),
  ...both("daikanbo", "kurobedaira", ROPEWAY, "rail", 1.7, 7, 1700, "tateyama-kurobe"),
  ...both("kurobedaira", "kurobeko", KUROBE_CABLE, "rail", 0.8, 5, 1150, "tateyama-kurobe"),
  // Across the top of the dam, no fare of its own. The operator's table
  // prices Kurobeko – Ogizawa at ¥1,800 with Kurobeko and Kurobe Dam as one
  // stop ("Kurobeko / Kurobe Dam"), so putting it all on the Kanden bus is
  // our reading of that table, not a figure it gives for the bus alone.
  ...bothWays({ from: "kurobeko", to: "kurobe-dam", line: "walk", mode: "walk", km: 0.6, minutes: 15 }),
  ...both("kurobe-dam", "ogizawa", KANDEN, "bus", 6.1, 16, 1800, "kanden", END, `${BOOK} ${END}`),
  // Timed in DEPARTURES; 105 minutes up and 110 down, as most of its buses.
  { from: "nagano", to: "ogizawa", line: EXPRESS, mode: "bus", operator: "alpico", km: 61, minutes: 105, fareJpy: 4300, note: `From Nagano Station's East Exit. ${ALPICO} ${ALPICO_SEASON}` },
  { from: "ogizawa", to: "nagano", line: EXPRESS, mode: "bus", operator: "alpico", km: 61, minutes: 110, fareJpy: 4300, note: `To Nagano Station's East Exit; the last bus left Ogizawa at 17:00 in 2026. ${ALPICO} ${ALPICO_SEASON}` },
];
