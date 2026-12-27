import { draft, type PlaceSeed } from "./types";

const c = "kamikochi";
/** No bus, no visitor services and no lodging from 16 November to 16 April,
 *  every year (visit-nagano.alpico.co.jp/timetable/kamikochi-matsumoto,
 *  kamikochi.or.jp). Climbers may still walk in, after registering: not
 *  something Bento plans. Myojin Pond's own page gives 17 April to 15
 *  November. */
const WINTER = ["11-16..04-16"];

/** Kamikochi — 4 drafts, all on foot from the bus terminal: the bridge, a
 *  marsh just past it, and the two riverside walks, up to Myojin Pond and
 *  down to Taisho Pond.
 *  Facts from the park's own pages (kamikochi.or.jp), read 27 December 2026.
 *  Positions from OpenStreetMap, the marsh's 500 m along its path.
 *  The two ponds are walks from the bridge and back, not stops with a ride
 *  between: here the walk is what people come for, and as travel the planner
 *  would count its hours as lost. Their lengths are the park's own minutes
 *  (its page of walking courses, learn/walking), which leave out any stop,
 *  with ours for the pond itself. "hike" ends them before sunset.
 *  Their Japanese names are the park's names for the two trails: the map link
 *  searches for them, and Google Maps opens both at the bridge, the start.
 *  The bus has no lift and no wheelchair space (Alpico's page), so the whole
 *  valley is left out for somebody who needs either.
 *  Left out: the visitor centre (it opens in late April, on a day not
 *  published), Tokusawa and Yokoo (a day's walk), and every mountain. */
export const kamikochi: PlaceSeed[] = [
  // Free, always there in the season (learn/spots/1319/). Busiest: the page
  // names early May, the summer holidays and October's colours. Private cars
  // barred all year (access/restriction). Last bus: Alpico's 2026 times.
  // 5 to 10 degrees cooler than Matsumoto, rubbish, wheelchairs on the bus:
  // the park's rules page and Alpico's.
  draft({ id: "kmi-kappa-bridge", city: c, name: "Kappa Bridge", nameJa: "河童橋", category: "viewpoint", lat: 36.2488, lon: 137.6378,
    station: "kamikochi-terminal", walk: 6, skipIf: ["wheelchair", "step_free"], tags: ["nature"], energy: 0.2, crowd: 0.8, discovery: 0.2, signature: 1, physical: 0.1,
    taste: 20, typical: 40, full: 60, window: ["morning", "late_morning"],
    crowdNote: "Fullest in early May, the summer holidays and October's autumn colours. Early morning is quieter.",
    tip: "Free. A wooden suspension bridge over a clear river, with the Hotaka peaks straight ahead: the view everyone comes for, 6 minutes from the bus terminal. Book a bus departure both ways before you come: the last one down left at 17:55 in 2026. The bus has no lift, and takes a wheelchair only folded in the hold. It's 5 to 10°C cooler than Matsumoto, so bring a warm layer, and take your rubbish home. The valley is shut from 16 November to 16 April.",
    cost: 0, closedYearly: WINTER, pairs: ["kmi-dakesawa", "kmi-myojin-pond", "kmi-taisho-pond"], sources: ["kamikochi.or.jp/learn/spots/1319/", "visit-nagano.alpico.co.jp/timetable/kamikochi-matsumoto"] }),

  // Free, about 20 minutes from the terminal (learn/spots/1339/). The way to
  // Myojin Pond goes past it.
  draft({ id: "kmi-dakesawa", city: c, name: "Dakesawa Marsh", nameJa: "岳沢湿原", category: "nature", lat: 36.2531, lon: 137.6369,
    station: "kamikochi-terminal", walk: 16, skipIf: ["wheelchair", "step_free"], tags: ["nature"], energy: 0.3, crowd: 0.4, discovery: 0.5, signature: 0.5, physical: 0.2,
    taste: 10, typical: 20, full: 30, window: ["morning"],
    crowdNote: "Our guess: quieter than the bridge, busiest late in the morning.",
    tip: "Free. A small marsh of very clear water and dead trees, 10 minutes past Kappa Bridge along a boardwalk, with a wooden viewing deck. Morning light is best. The walk to Myojin Pond goes past it, so there's no need for both.",
    cost: 0, closedYearly: WINTER, conflicts: ["kmi-myojin-pond"], pairs: ["kmi-kappa-bridge"], sources: ["kamikochi.or.jp/learn/spots/1339/"] }),

  // ¥500, from 6:00 to sunset, 17 April to 15 November, no closing day;
  // festival on 8 October (its pages on kamikochi.or.jp). From the bridge 50
  // minutes up the right bank, 60 back by the left.
  draft({ id: "kmi-myojin-pond", city: c, name: "Myojin Pond walk", nameJa: "河童橋・明神自然探勝道", category: "hike", lat: 36.2540, lon: 137.6638,
    station: "kamikochi-terminal", walk: 6, skipIf: ["limited_mobility", "wheelchair", "step_free"], tags: ["nature", "shrines"], energy: 0.5, crowd: 0.4, discovery: 0.5, signature: 0.75, physical: 0.5,
    taste: 130, typical: 145, full: 180, window: ["morning", "late_morning"],
    crowdNote: "Our guess: calmest early, before the first buses' walkers arrive.",
    tip: "A mostly gentle walk along the river from Kappa Bridge and back, with some uneven stretches, about two hours without stops: 50 minutes up past Dakesawa Marsh, then over Myojin Bridge and an hour back down the other side. At the far end are two still, spring-fed ponds inside a mountain shrine, under a wall of rock (¥500, open from 6:00 to sunset). On 8 October the shrine holds its boat festival on the pond, free during the ceremony. Wear proper shoes: the path is muddy after rain.",
    cost: 500, closedYearly: WINTER, conflicts: ["kmi-dakesawa"], pairs: ["kmi-kappa-bridge"], sources: ["kamikochi.or.jp/learn/spots/1384/", "kamikochi.or.jp/learn/walking", "hotakajinja.com"] }),

  // Free (learn/spots/11/ and 621/). From the bridge 75 minutes down the
  // right bank, 80 back by the terminal: "about 3 hours" there and back, by
  // the park's page. The bus stop: Alpico's page.
  draft({ id: "kmi-taisho-pond", city: c, name: "Taisho Pond walk", nameJa: "自然研究路", category: "hike", lat: 36.2284, lon: 137.6197,
    station: "kamikochi-terminal", walk: 6, skipIf: ["limited_mobility", "wheelchair", "step_free"], tags: ["nature"], energy: 0.5, crowd: 0.5, discovery: 0.3, signature: 0.75, physical: 0.5,
    taste: 165, typical: 180, full: 210, window: ["early_morning", "morning"],
    crowdNote: "Our guess: busiest in the morning, when buses let walkers off at the pond.",
    tip: "Free. A riverside walk from Kappa Bridge and back, about 3 hours, by Tashiro Pond and its open marsh. A volcano dammed the river in 1915 and made Taisho Pond, which mirrors the Hotaka peaks on a still morning. To walk it one way only, get off your bus from Shin-Shimashima at the Taisho Pond stop, before the terminal, and follow the river up to the bridge: about 80 minutes.",
    cost: 0, closedYearly: WINTER, pairs: ["kmi-kappa-bridge"], sources: ["kamikochi.or.jp/learn/spots/11/", "kamikochi.or.jp/learn/spots/621/", "kamikochi.or.jp/learn/walking", "visit-nagano.alpico.co.jp/timetable/kamikochi-matsumoto"] }),
];
