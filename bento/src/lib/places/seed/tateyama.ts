import { draft, type PlaceSeed } from "./types";

const c = "tateyama";
/** The whole route is shut from 1 December to 14 April: its operator plans
 *  the 2027 season from 15 April to 30 November, as 2026's
 *  (alpen-route.com/_wp/information/154483, read 2 January 2027). */
const WINTER = "12-01..04-14";

/** The Tateyama Kurobe Alpine Route — 5 drafts at the route's stations:
 *  Mikurigaike and the snow corridor at Murodo, the terraces at Daikanbo
 *  and Kurobedaira, and Kurobe Dam.
 *  Facts from the operator's own pages (alpen-route.com: en/how-to-enjoy/
 *  landmarks/, en/faq/, mikurigaike/, information/required_help.html,
 *  en/baggage/), read 2 January 2027. Positions from OpenStreetMap; the
 *  snow corridor at Murodo Terminal, where its walk starts. Walks from the
 *  operator where given, otherwise ESTIMATED; visit lengths ours.
 *  The rides up have steep stairs and narrow doors, and the highland bus
 *  can't take a wheelchair user seated in the chair (required_help.html),
 *  so the route is left out for somebody who needs a lift or a wheelchair
 *  space, as Kamikochi is.
 *  No page names an entry charge for any of them (the rides are the fare),
 *  so each costs 0, as the repo's other outdoor places with no charge, and
 *  no tip says "Free".
 *  Kurobedaira's terrace and the dam carry `physical` 0.5. That is NOT
 *  their effort (types.ts: 0 sit and look, 1 all-day effort; both are easy
 *  terraces and a flat walk): it is the one way the engine has to block a
 *  straight walk in place of a ride (engine/travel.ts, `steepByTrain`). They
 *  are 1.2 km apart in a straight line, which would read as a 20-minute
 *  walk, but only the Kurobe Cable Car, underground, joins them. The proper
 *  fix is a separate "no straight walk" flag or a ride-only rule for a pair
 *  of stations, before anything shows `physicalDemand` to travellers or
 *  scores by it (transit.md, known blockers). Daikanbo needs no such mark:
 *  it is 28 minutes' straight walk from Kurobedaira, over the limit.
 *  Left out: Bijodaira's cedars, Midagahara and Tengudaira (no bus minutes
 *  to them on the operator's pages), Shomyo Falls, the climbs from Murodo,
 *  Lake Kurobe's boat, and Tateyama Station and Ogizawa themselves. */
export const tateyama: PlaceSeed[] = [
  // "15 min walk from Murodo Terminal, rooftop exit"; "Covered in snow
  // until spring, from June to October the snow melts and the ... Tateyama
  // Mountain Range is reflected" (en/how-to-enjoy/landmarks/). The ticket
  // rules and no ATMs: en/faq/, en/same-day-tickets/. 630 m
  // round and 15 m deep, in a crater of about 10,000 years ago, with
  // ptarmigan about (mikurigaike/). Murodo is 2,450 m up and about 15°C
  // colder than sea level (en/faq/); the weather turns quickly
  // (enjoy_navi/seasons_highlight/).
  draft({ id: "tat-mikurigaike", city: c, name: "Mikurigaike Pond", nameJa: "みくりが池", category: "nature", lat: 36.5806, lon: 137.5973,
    station: "murodo", walk: 15, skipIf: ["limited_mobility", "wheelchair", "step_free"], tags: ["nature"], energy: 0.4, crowd: 0.6, discovery: 0.2, signature: 1, physical: 0.4,
    taste: 40, typical: 60, full: 90, window: ["morning", "late_morning"],
    crowdNote: "Our guess: busiest from late morning, once the first rides up have arrived.",
    tip: "A volcanic lake in a crater about 10,000 years old, 15 minutes on foot from Murodo Terminal's rooftop exit: from June to October the Tateyama peaks are reflected in it, and before that it lies under snow. Look out for ptarmigan. Murodo is 2,450 m up and about 15°C colder than the plains, and the weather turns quickly, so bring a warm layer. The route is shut from 1 December to 14 April. Route tickets can't be bought or exchanged the day before; a same-day ticket is good for that day only, a through ticket for 5 days from its first use. There are no ATMs along the route.",
    cost: 0, closedYearly: [WINTER], pairs: ["tat-snow-corridor"], sources: ["alpen-route.com/en/how-to-enjoy/landmarks/", "alpen-route.com/mikurigaike/", "alpen-route.com/en/faq/", "alpen-route.com/enjoy_navi/seasons_highlight/", "alpen-route.com/en/same-day-tickets/"] }),

  // "15 min walk from Murodo Terminal ground floor exit", 15 April to
  // 25 June, walls up to 20 m; quieter from late May (landmarks page). The
  // 2027 walk: 15 April to 25 June (_wp/information/154483). Very cold, with
  // midwinter clothes needed (information/advice_clothes.html). Busiest at
  // the opening to Golden Week, with same-day tickets for day trips perhaps
  // limited (information/calendar/).
  draft({ id: "tat-snow-corridor", city: c, name: "Snow corridor (Yuki-no-Otani)", nameJa: "雪の大谷", category: "nature", lat: 36.5775, lon: 137.5953,
    station: "murodo", walk: 1, skipIf: ["wheelchair", "step_free"], tags: ["nature"], energy: 0.3, crowd: 0.9, discovery: 0.1, signature: 1, physical: 0.3,
    taste: 30, typical: 45, full: 60, window: ["morning", "late_morning"],
    crowdNote: "Busiest from the route's opening to Golden Week (15 April to early May), when same-day tickets for day trips may be limited; the operator suggests late May to late June, when it's calmer.",
    tip: "A walk along the road between walls of cleared snow up to 20 m high, from Murodo Terminal's ground floor exit; the highest point is 15 minutes on. In 2027 the walk is planned from 15 April to 25 June. It's as cold as midwinter up here, so come dressed for it.",
    cost: 0, closedYearly: ["06-26..04-14"], pairs: ["tat-mikurigaike"], sources: ["alpen-route.com/en/how-to-enjoy/landmarks/", "alpen-route.com/_wp/information/154483", "alpen-route.com/information/advice_clothes.html", "alpen-route.com/information/calendar/"] }),

  // The "Cloud-top Terrace", Area: Daikanbo, a cliff-top terrace halfway up
  // the mountain over Lake Kurobe; famed for its autumn leaves (landmarks
  // page). Walk ESTIMATED.
  draft({ id: "tat-daikanbo", city: c, name: "Daikanbo Cloud-top Terrace", nameJa: "大観峰 雲上テラス", category: "viewpoint", lat: 36.5698, lon: 137.6316,
    station: "daikanbo", walk: 2, skipIf: ["wheelchair", "step_free"], tags: ["nature"], energy: 0.1, crowd: 0.6, discovery: 0.3, signature: 0.6, physical: 0.1,
    taste: 10, typical: 20, full: 30, window: ["morning", "late_morning", "afternoon"],
    crowdNote: "Our guess: busy whenever a ride arrives, calmer between them.",
    tip: "A cliff-top terrace halfway up the mountain at Daikanbo, where the tunnel bus meets the ropeway, looking down over the emerald water of Lake Kurobe; at its best with the autumn leaves.",
    cost: 0, closedYearly: [WINTER], pairs: ["tat-kurobedaira"], sources: ["alpen-route.com/en/how-to-enjoy/landmarks/"] }),

  // Kurobedaira's Panorama Terrace and garden, where the ropeway is
  // seen over alpine plants (landmarks page). Walk ESTIMATED.
  draft({ id: "tat-kurobedaira", city: c, name: "Kurobedaira Panorama Terrace", nameJa: "黒部平 パノラマテラス", category: "viewpoint", lat: 36.5671, lon: 137.6501,
    station: "kurobedaira", walk: 2, skipIf: ["wheelchair", "step_free"], tags: ["nature"], energy: 0.2, crowd: 0.4, discovery: 0.5, signature: 0.4, physical: 0.5, // A straight-walk block, not effort: see the header.
    taste: 10, typical: 20, full: 30, window: ["morning", "late_morning", "afternoon"],
    crowdNote: "Our guess: quieter than Murodo and the dam.",
    tip: "A quiet terrace and garden of alpine plants at Kurobedaira, between the ropeway and the Kurobe Cable Car, with the ropeway's cabins passing overhead. In autumn you can see snow above, red leaves and green below at once.",
    cost: 0, closedYearly: [WINTER], pairs: ["tat-daikanbo"], sources: ["alpen-route.com/en/how-to-enjoy/landmarks/"] }),

  // Japan's tallest dam, 186 m; water released all day from 26 June to
  // 15 October unless the weather stops it (landmarks page, en/faq/). The
  // walk across the top: about 15 minutes, 600 m (required_help.html). The
  // baggage service's 2026 sections, prices and hours, and where it doesn't
  // take bags (en/baggage/, information/forwarding.html). The dam is at
  // the station: walk ESTIMATED.
  draft({ id: "tat-kurobe-dam", city: c, name: "Kurobe Dam", nameJa: "黒部ダム", category: "viewpoint", lat: 36.5667, lon: 137.6636,
    station: "kurobe-dam", walk: 2, skipIf: ["wheelchair", "step_free"], tags: ["nature", "history"], energy: 0.3, crowd: 0.7, discovery: 0.1, signature: 0.9, physical: 0.5, // A straight-walk block, not effort: see the header.
    taste: 30, typical: 50, full: 90, window: ["late_morning", "afternoon"],
    crowdNote: "Our guess: busiest around midday, when both sides' visitors meet here.",
    tip: "Japan's tallest dam, 186 m high, which you cross on foot along the top (about 15 minutes, 600 m) between the Kurobe Cable Car and the Kanden tunnel bus. From 26 June to 15 October water sprays from it all day, unless the weather stops it, and on sunny days the spray can make rainbows. Crossing the whole route takes 6 to 8 hours with stops. The operator's same-day luggage service runs only between Dentetsu-Toyama and Shinano-Omachi station or Omachi Onsen's hotels (in 2026: ¥4,000 a piece, cash only, 15 April to 8 November; at Dentetsu-Toyama bags are taken 5:00 to 10:00 and handed back 15:30 to 18:00). It takes no bags at Tateyama Station, Ogizawa or Nagano Station, so it doesn't serve a crossing that ends in Nagano by the express bus.",
    cost: 0, closedYearly: [WINTER], sources: ["alpen-route.com/en/how-to-enjoy/landmarks/", "alpen-route.com/en/faq/", "alpen-route.com/information/required_help.html", "alpen-route.com/en/baggage/", "alpen-route.com/information/forwarding.html"] }),
];
