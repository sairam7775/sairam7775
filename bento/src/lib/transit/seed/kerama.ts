/** The Kerama Islands, hand-seeded: the walk from the monorail to Tomari's
 *  north quay, the two villages' fast boats, and each island's bus.
 *
 *  Sources, read 26 December 2026. Zamami (vill.zamami.okinawa.jp): Queen
 *  Zamami's timetables for January and February 2027 (/ship/2027/1/, /2/),
 *  fares (/sempaku/ryokin_jikoku/), the FAQ (/faq/: Miebashi Station is
 *  about 15 minutes' walk from the north quay, 10 from Tomarin) and the
 *  bus timetable for 1 December to 31 March. Tokashiki
 *  (vill.tokashiki.okinawa.jp): the Marine Liner's page
 *  (/sempakujoho/3027.html) and FAQ (/2559.html), fares from 1 October
 *  2026, the January and February timetables, and its November to February
 *  bus times (the FAQ's picture).
 *
 *  Queen Zamami takes 50 minutes where Zamami is the first call and 70 where
 *  Aka is: 70 here, both ways. The slow ferries (Zamami ¥2,900, two hours;
 *  Tokashiki ¥2,200, 70 minutes) are in the notes, not edges: the graph takes
 *  one boat a pair, and the fast ones leave more of the day. No edge joins
 *  the two islands: that boat sails only when booked by 17:00 the day before.
 *  When the boats leave is in engine/timed-rides.ts. Recheck everything in
 *  March (Tokashiki's summer times, both buses in spring). Positions:
 *  OpenStreetMap; Aharen's stop and the kilometres are approximate. */
import type { Edge, Station } from "../types";

const WALK = { line: "walk", mode: "walk" } as const;
const QUEEN = "Queen Zamami fast boat";
const MARINE = "Marine Liner Tokashiki fast boat";
const FURUZAMAMI = "Zamami Village Bus (port–Furuzamami)";
const AMA = "Zamami Village Bus (port–Ama)";
const AMA_FURUZAMAMI = "Zamami Village Bus (Ama–Furuzamami)";
const AHAREN = "Tokashiki Kanko Bus (port–Aharen)";

export const stations: Station[] = [
  { id: "tomari-north", name: "Tomari Port north quay", nameJa: "泊港北岸", cityId: "naha", lat: 26.2261, lon: 127.6824, lines: [QUEEN, MARINE] },
  { id: "zamami-port", name: "Zamami Port", nameJa: "座間味港", cityId: "zamami", lat: 26.2267, lon: 127.3025, lines: [QUEEN, FURUZAMAMI, AMA] },
  { id: "furuzamami-bus", name: "Furuzamami Beach", nameJa: "古座間味ビーチ", cityId: "zamami", lat: 26.2226, lon: 127.3074, lines: [FURUZAMAMI, AMA_FURUZAMAMI] },
  { id: "ama-bus", name: "Ama", nameJa: "阿真", cityId: "zamami", lat: 26.2273, lon: 127.2929, lines: [AMA, AMA_FURUZAMAMI] },
  { id: "tokashiki-port", name: "Tokashiki Port", nameJa: "渡嘉敷港", cityId: "tokashiki", lat: 26.1993, lon: 127.368, lines: [MARINE, AHAREN] },
  { id: "aharen-bus", name: "Aharen Beach", nameJa: "阿波連ビーチ", cityId: "tokashiki", lat: 26.1705, lon: 127.3455, lines: [AHAREN] },
];

/** The same ride both ways. */
const pair = (edge: Edge, backNote = edge.note): Edge[] => [edge, { ...edge, from: edge.to, to: edge.from, note: backNote }];

const TAX = "The ¥100 island tax isn't in the fare.";
const SEA = "Rough seas cancel sailings: the village decides at about 8:00 that morning, so check its status page before you set out.";
const QUEEN_OUT = `Two a day in winter, at 9:00 and 15:00, from the north quay, not the Tomarin building. 50 minutes, or 70 when it calls at Aka first. Book ahead: seats go in summer and on holidays. Be aboard 10 minutes before. ${TAX} The slow ferry (¥2,900) leaves Tomarin at 10:00 and takes two hours; it doesn't run on 19 and 26 February 2027. ${SEA}`;
const QUEEN_BACK = `Two a day in winter, at 10:00 and 16:20 (at 10:20 and 16:00 on 10 January and 20 February 2027): Bento plans on 16:00. Book it with the way out. Be aboard 10 minutes before. ${TAX} The slow ferry (¥2,900) leaves at 14:00. ${SEA}`;
const MARINE_OUT = `Two a day in winter, at 9:00 and 16:00, from the north quay, not the Tomarin building. Book ahead, and have your ticket 30 minutes before. ${TAX} The slow ferry (¥2,200) leaves Tomarin at 10:00 and takes 70 minutes; it mostly doesn't run from 15 to 28 February 2027. ${SEA}`;
const MARINE_BACK = `Two a day in winter, at 10:00 and 17:00. Book it with the way out. On 6 February 2027, the island's marathon, the last fast boat leaves at 16:00 and the slow ferry at 17:00. ${TAX} ${SEA}`;
const TICKET = "Buy the ticket before you board, at the machine at Ao no Yukurukan by the port: the driver doesn't sell them.";
// Zamami's bus page: Furuzamami has no machine.
const TICKET_BACK = "There's no ticket machine at the beach: buy a return at the port before you come.";

export const edges: Edge[] = [
  ...pair({ from: "miebashi", to: "tomari-north", ...WALK, km: 1.1, minutes: 15 }),
  ...pair({ from: "tomari-north", to: "zamami-port", line: QUEEN, mode: "ferry", operator: "zamami-ferry", km: 40, minutes: 70, stops: 1, fareJpy: 3950, note: QUEEN_OUT }, QUEEN_BACK),
  ...pair({ from: "tomari-north", to: "tokashiki-port", line: MARINE, mode: "ferry", operator: "tokashiki-ferry", km: 33, minutes: 40, stops: 1, fareJpy: 3300, note: MARINE_OUT }, MARINE_BACK),
  ...pair(
    { from: "zamami-port", to: "furuzamami-bus", line: FURUZAMAMI, mode: "bus", operator: "zamami-bus", km: 1.3, minutes: 10, stops: 1, fareJpy: 300, note: `Seven a day in winter: 9:15, 10:20, 12:30, 13:25, 14:30, 15:45 and 16:40. ${TICKET}` },
    `Seven a day in winter: 9:25, 10:30, 12:40, 13:30, 14:35, 15:55 and 16:45. ${TICKET_BACK}`),
  ...pair(
    { from: "zamami-port", to: "ama-bus", line: AMA, mode: "bus", operator: "zamami-bus", km: 1.2, minutes: 10, stops: 1, fareJpy: 300, note: `Nine a day in winter, or a 15-minute walk. ${TICKET}` }),
  ...pair({ from: "zamami-port", to: "ama-bus", ...WALK, km: 1.2, minutes: 15 }),
  // Six a day run straight on this way; only three come straight back.
  { from: "ama-bus", to: "furuzamami-bus", line: AMA_FURUZAMAMI, mode: "bus", operator: "zamami-bus", km: 2.5, minutes: 15, stops: 2, fareJpy: 300, note: `Six a day in winter: 9:10, 10:15, 12:25, 14:25, 15:40 and 16:35. ${TICKET}` },
  ...pair(
    { from: "tokashiki-port", to: "aharen-bus", line: AHAREN, mode: "bus", operator: "tokashiki-bus", km: 5, minutes: 15, stops: 1, fareJpy: 400, note: "Three a day in winter, timed for the boats: 9:50, 11:30 and 16:50. Bring cash." },
    "Three a day in winter, timed for the boats: 9:00, 14:30 and 16:00. Bring cash."),
];
