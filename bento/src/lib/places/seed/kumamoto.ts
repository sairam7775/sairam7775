import { draft, type PlaceSeed } from "./types";

const c = "kumamoto-city";

/** Kumamoto — 9 drafts: the great castle, still under repair after the 2016
 *  earthquakes, and what stands around it; the downtown arcades; and the
 *  stroll garden of Suizenji. Facts from Kumamoto City's official guide and
 *  its attractions' opening status (kumamoto-guide.jp, 2 October 2026) and
 *  japan-guide.com. Read December 2026. Positions from en.wikipedia and
 *  ja.wikipedia. Seed values throughout. Walks are ESTIMATED from the map.
 *  Left out while closed (the city's status, October 2026): the Former
 *  Hosokawa Gyobutei, Lafcadio Hearn's former residence and the castle
 *  museum Wakuwakuza. */
export const kumamoto: PlaceSeed[] = [
  // Hours: japan-guide.com, 9:00 to 17:00, last entry 16:00; the city's
  // status sheet gives longer hours (to 21:00) for now, so the shorter is
  // kept with hoursVary. Closed 29 December only (its own site,
  // castle.kumamoto-guide.jp, read December 2026; open 30 and 31 December).
  draft({ id: "kmm-castle", city: c, name: "Kumamoto Castle", nameJa: "熊本城", category: "castle", lat: 32.8061, lon: 130.7060,
    station: "kumamotojo-mae", walk: 12, tags: ["history"], energy: 0.5, crowd: 0.6, discovery: 0.1, signature: 0.9, physical: 0.5,
    taste: 60, typical: 100, full: 150, opens: "09:00", closes: "17:00", hoursVary: true, closedYearly: ["12-29"],
    crowdNote: "Busy at weekends and in cherry blossom season; quieter early.",
    tip: "¥800. One of Japan's great castles, its black keep of 1960 repaired and reopened after the 2016 earthquakes; much of the stonework is still being repaired, seen from a raised walkway. Inside the keep, a museum and a view over the city. Last entry an hour before closing. Slopes and stairs.",
    cost: 800, closedWeekdays: [], seasons: ["sakura"], pairs: ["kmm-josaien", "kmm-kato-shrine"], sources: ["castle.kumamoto-guide.jp", "kumamoto-guide.jp", "japan-guide.com/e/e4501.html"] }),

  // Most shops 9:00 to 18:00, restaurants 11:00 to 18:00 (the city's status
  // sheet); each keeps its own hours.
  draft({ id: "kmm-josaien", city: c, name: "Sakuranobaba Josaien", nameJa: "桜の馬場 城彩苑", category: "food", shelter: "partly", lat: 32.8034, lon: 130.7036,
    station: "kumamotojo-mae", walk: 7, tags: ["food", "shopping"], energy: 0.2, crowd: 0.5, discovery: 0.2, signature: 0.4, physical: 0.1,
    taste: 20, typical: 45, full: 75, opens: "09:00", closes: "18:00", hoursVary: true,
    crowdNote: "Busiest at lunch.",
    tip: "Free to walk. A row of old-style shops and food stalls at the foot of the castle: try Kumamoto's local snacks, such as ikinari dango, sweet potato and bean paste in a steamed wheat-flour dough. Each shop keeps its own hours.",
    cost: 0, closedWeekdays: [], pairs: ["kmm-castle"], sources: ["kumamoto-guide.jp", "gltjp.com/en/directory/item/12799/"] }),

  // The hall's gate 6:00 to 18:00, "changing with the season" (no seasonal
  // times given); office 8:00 to 17:00 (kato-jinja.or.jp/visit/, read 31 Dec
  // 2026). The visit is the view of the keeps from its grounds, for which the
  // site gives no hours: none stored.
  draft({ id: "kmm-kato-shrine", city: c, name: "Kato Shrine", nameJa: "加藤神社", category: "shrine", lat: 32.8071, lon: 130.7054,
    station: "kumamotojo-mae", walk: 15, tags: ["shrines", "history"], energy: 0.2, crowd: 0.2, discovery: 0.5, signature: 0.3, physical: 0.3,
    taste: 10, typical: 20, full: 30,
    crowdNote: "Quiet, though photographers gather for the view.",
    tip: "Free. The shrine to Kato Kiyomasa, who built the castle, inside its grounds, with one of the best views of the two keeps. The hall itself is open from about 6:00 to 18:00, varying with the season.",
    cost: 0, closedWeekdays: [], pairs: ["kmm-castle"], sources: ["kumamoto-guide.jp/en/spots/detail/80"] }),

  // Hours: weekdays from 8:30, weekends and holidays from 9:00; the later
  // is stored (the city's status sheet). Closed 29 December to 3 January
  // (city.kumamoto.jp, read December 2026).
  draft({ id: "kmm-city-hall-view", city: c, name: "City Hall observation lobby", nameJa: "熊本市役所 14階展望ロビー", category: "viewpoint", shelter: "indoor", lat: 32.8031, lon: 130.7079,
    station: "kumamotojo-mae", walk: 1, tags: ["history", "offbeat"], energy: 0.1, crowd: 0.1, discovery: 0.7, signature: 0.25, physical: 0.1,
    taste: 10, typical: 15, full: 25, opens: "09:00", closes: "22:00", hoursVary: true, closedYearly: ["12-29..01-03"],
    crowdNote: "Usually empty.",
    tip: "Free. The 14th-floor lobby of the city hall, across the moat from the castle: a wide view of the keeps, lit up after dark. Use the south entrance and its lift after 18:00 on weekdays and all day at weekends and on holidays.",
    cost: 0, closedWeekdays: [], pairs: ["kmm-castle"], sources: ["city.kumamoto.jp", "kumamoto-guide.jp"] }),

  // Hours: last entry 16:30 (the city's status sheet).
  draft({ id: "kmm-suizenji", city: c, name: "Suizenji Jojuen Garden", nameJa: "水前寺成趣園", category: "garden", lat: 32.7911, lon: 130.7346,
    station: "suizenji-koen", walk: 3, tags: ["nature", "history"], energy: 0.3, crowd: 0.4, discovery: 0.2, signature: 0.7, physical: 0.3,
    taste: 30, typical: 45, full: 75, opens: "08:30", closes: "17:00",
    crowdNote: "Tour groups at midday; calm in the early morning.",
    tip: "¥500. A stroll garden of the 17th century around a spring-fed pond, its little grassy hill shaped like Mount Fuji. A teahouse serves matcha by the water. Last entry 30 minutes before closing.",
    cost: 500, closedWeekdays: [], sources: ["suizenji.or.jp", "japan-guide.com/e/e4502.html"] }),

  draft({ id: "kmm-arcades", city: c, name: "Shimotori and Kamitori arcades", nameJa: "下通・上通", category: "street", shelter: "indoor", lat: 32.8007, lon: 130.7082,
    station: "torichosuji", walk: 2, tags: ["shopping", "food"], energy: 0.2, crowd: 0.5, discovery: 0.1, signature: 0.3, physical: 0.1,
    taste: 20, typical: 45, full: 90,
    crowdNote: "Busy in the evenings and at weekends.",
    tip: "Free to walk. Kumamoto's covered shopping streets, either side of the main crossing downtown, full of shops, cafés and izakaya. Each shop keeps its own hours.",
    cost: 0, closedWeekdays: [], pairs: ["kmm-kumamon-square"], sources: ["kumamoto-guide.jp"] }),

  // Hours: 10:00 to 18:00 on the city's status sheet (October 2026); its
  // own site gives 19:00 on normal days, so the shorter with hoursVary.
  // Closed 31 December to 2 January (kumamon-sq.jp, the 2026–27 New Year
  // schedule, read December 2026).
  draft({ id: "kmm-kumamon-square", city: c, name: "Kumamon Square", nameJa: "くまモンスクエア", category: "shopping", lat: 32.8020, lon: 130.7110,
    station: "suidocho", walk: 3, tags: ["popculture"], energy: 0.1, crowd: 0.4, discovery: 0.3, signature: 0.3, physical: 0.1,
    taste: 15, typical: 25, full: 45, opens: "10:00", closes: "18:00", hoursVary: true, closedYearly: ["12-31..01-02"],
    crowdNote: "Busiest when Kumamon himself appears; check the schedule.",
    tip: "Free. The home of Kumamon, the prefecture's black bear mascot, with goods and, on scheduled days, a show where he comes out to meet visitors.",
    cost: 0, closedWeekdays: [], pairs: ["kmm-arcades"], sources: ["kumamon-sq.jp", "kumamoto-guide.jp"] }),

  draft({ id: "kmm-sakuramachi", city: c, name: "Sakuramachi Kumamoto", nameJa: "サクラマチクマモト", category: "shopping", lat: 32.8007, lon: 130.7040,
    station: "hanabatacho", walk: 3, tags: ["shopping", "food"], energy: 0.2, crowd: 0.5, discovery: 0.2, signature: 0.2, physical: 0.1,
    taste: 15, typical: 45, full: 90, opens: "10:00", closes: "20:00", hoursVary: true,
    crowdNote: "Busy at weekends.",
    tip: "Free to walk. A shopping centre above the city's main bus terminal, with a rooftop garden, a basement floor of local food and souvenirs, and Kumamon Village, a Kumamon shop and stage, on the second floor. Shops keep their own hours.",
    cost: 0, closedWeekdays: [], sources: ["sakuramachi-kumamoto.jp", "kumamoto-guide.jp"] }),

  // No station: about 2 km west of the castle, by taxi or city bus.
  draft({ id: "kmm-honmyoji", city: c, name: "Honmyoji Temple", nameJa: "本妙寺", category: "temple", lat: 32.8168, lon: 130.6896,
    station: null, walk: null, tags: ["shrines", "history"], energy: 0.5, crowd: 0.1, discovery: 0.7, signature: 0.25, physical: 0.6,
    taste: 20, typical: 40, full: 60, skipIf: ["limited_mobility", "wheelchair", "step_free"],
    crowdNote: "Quiet.",
    tip: "Free. The temple of Kato Kiyomasa's grave, at the top of a long stone stairway lined with lanterns, with a view back over the city. Its treasure hall is closed for now.",
    cost: 0, closedWeekdays: [], sources: ["kumamoto-guide.jp"] }),
];
