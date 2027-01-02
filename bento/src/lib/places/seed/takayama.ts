import { draft, type PlaceSeed } from "./types";
import { afterHoliday } from "./holiday-shift";

const c = "takayama";

/** Takayama — 10 drafts: the old town, its markets, houses and museums, and
 *  the folk village. Facts from the places' own pages, Gifu's tourism site
 *  (kankou-gifu.jp) and japan-guide.com. Read December 2026. Positions from
 *  OpenStreetMap (© OpenStreetMap contributors, ODbL). Seed values
 *  throughout. Walks are from Takayama Station, those marked ESTIMATED from
 *  the map.
 *
 *  The folk village's old address (hidanosato-tpo.jp) now carries gambling
 *  spam: use hidanosato.com. */
export const takayama: PlaceSeed[] = [
  draft({ id: "tkm-old-town", city: c, name: "Sanmachi Old Town", nameJa: "古い町並（三町）", category: "street", lat: 36.1417, lon: 137.2595,
    station: "takayama", walk: 12, tags: ["history", "shopping", "food"], energy: 0.3, crowd: 0.8, discovery: 0.05, signature: 0.95, physical: 0.2,
    taste: 40, typical: 90, full: 150, window: ["before 09:00", "after 16:30"],
    crowdNote: "Busiest from mid-morning to mid-afternoon, when tour groups arrive; early and late, the lanes are lovely.",
    tip: "Free to walk. Three narrow lanes of dark wooden merchants' houses, now shops, cafes and sake breweries; a ball of cedar branches over the door marks a brewery. Shops keep roughly 9:00 to 17:00.",
    cost: 0, closedWeekdays: [], seasons: ["sakura"], pairs: ["tkm-jinya", "tkm-miyagawa-market"], sources: ["japan-guide.com/e/e5903.html"] }),

  // Closed 29, 31 December and 1 January (kankou-gifu.jp, japan-guide.com)
  // or 29 December to 3 January (gifu.lg.jp): the longer. And on 26
  // January 2027 for a fire drill (its own page), kept for every year until
  // the next notice: it is Japan's yearly fire-drill day for old buildings.
  draft({ id: "tkm-jinya", city: c, name: "Takayama Jinya", nameJa: "高山陣屋", category: "museum", lat: 36.1397, lon: 137.2576,
    station: "takayama", walk: 10, tags: ["history"], energy: 0.2, crowd: 0.5, discovery: 0.1, signature: 0.75, physical: 0.2,
    taste: 30, typical: 45, full: 70, opens: "08:45", closes: "16:30", hoursVary: true, closedYearly: ["12-29..01-03", "01-26"],
    crowdNote: "Busiest mid-morning, after the market next door; the last hour is calm.",
    tip: "Adults ¥500. The shogun's government house for this region, the only one of its kind left, with tatami offices, an interrogation room and a huge rice store. Last entry 30 minutes before closing; open half an hour longer from April to October. You take off your shoes.",
    cost: 500, closedWeekdays: [], pairs: ["tkm-old-town"], sources: ["jinya.gifu.jp/guide/info/", "japan-guide.com/e/e5902.html"] }),

  draft({ id: "tkm-miyagawa-market", city: c, name: "Miyagawa Morning Market", nameJa: "宮川朝市", category: "market", shelter: "outdoor", lat: 36.1438, lon: 137.2579,
    station: "takayama", walk: 10, tags: ["food", "shopping"], energy: 0.2, crowd: 0.6, discovery: 0.1, signature: 0.75, physical: 0.1,
    taste: 20, typical: 40, full: 60, window: ["before 09:00"], opens: "08:00", closes: "12:00", hoursVary: true,
    crowdNote: "At its best soon after opening; crowded by mid-morning.",
    tip: "Free. Farmers and craftspeople sell fruit, pickles and snacks along the river every morning, opening an hour earlier from April to November. A smaller market sets up in front of Takayama Jinya.",
    cost: 0, closedWeekdays: [], pairs: ["tkm-old-town"], sources: ["asaichi.net", "japan-guide.com/e/e5907.html"] }),

  // Its own stop; the position is the museum's. Open only to a festival's
  // ticket holders on 22 and 23 May 2027 (its own page), kept for every
  // year until the next notice.
  draft({ id: "tkm-hida-no-sato", city: c, name: "Hida Folk Village", nameJa: "飛騨の里", category: "museum", shelter: "partly", lat: 36.1315, lon: 137.2357,
    station: "hida-no-sato", walk: 2, tags: ["history", "nature"], energy: 0.4, crowd: 0.4, discovery: 0.1, signature: 0.85, physical: 0.4,
    taste: 50, typical: 90, full: 130, opens: "08:30", closes: "17:00", closedYearly: ["05-22..05-23"],
    crowdNote: "Spread over a hillside, so it rarely feels busy.",
    tip: "Adults ¥700. More than 30 old farmhouses, moved here from mountain villages and set around a pond; you can go inside, and the hearths are lit. Paths are sloping, and snowy in winter: the museum lends boots.",
    cost: 700, closedWeekdays: [], sources: ["hidanosato.com", "kankou-gifu.jp/spot/detail_1232.html", "japan-guide.com/e/e5901.html"] }),

  draft({ id: "tkm-yatai-kaikan", city: c, name: "Festival Floats Hall", nameJa: "高山祭屋台会館", category: "museum", lat: 36.1479, lon: 137.2603,
    station: "takayama", walk: 22, tags: ["history", "art"], energy: 0.2, crowd: 0.4, discovery: 0.2, signature: 0.65, physical: 0.2,
    taste: 25, typical: 40, full: 60, opens: "09:00", closes: "16:30", hoursVary: true,
    crowdNote: "Comes and goes with tour buses; never packed for long.",
    tip: "Adults ¥1,000. Four of the towering, centuries-old floats from Takayama's autumn festival, which fills the streets on 9 and 10 October. The ticket also covers a hall of models of Nikko's Toshogu Shrine. Open half an hour longer from March to November.",
    cost: 1000, closedWeekdays: [], pairs: ["tkm-hachiman"], sources: ["kankou-gifu.jp/spot/detail_1244.html", "japan-guide.com/e/e5905.html"] }),

  draft({ id: "tkm-hachiman", city: c, name: "Sakurayama Hachiman Shrine", nameJa: "櫻山八幡宮", category: "shrine", lat: 36.1483, lon: 137.2605,
    station: "takayama", walk: 23, tags: ["shrines"], energy: 0.2, crowd: 0.2, discovery: 0.4, signature: 0.45, physical: 0.2,
    taste: 10, typical: 20, full: 30,
    crowdNote: "Quiet, except on the two days of the autumn festival.",
    tip: "Free and always open. A calm shrine among cedars at the quiet northern end of town, home of the autumn festival.",
    cost: 0, closedWeekdays: [], pairs: ["tkm-yatai-kaikan"], sources: ["japan-guide.com/e/e5903.html"] }),

  // Walk ESTIMATED.
  draft({ id: "tkm-kusakabe", city: c, name: "Kusakabe Heritage House", nameJa: "日下部民藝館", category: "museum", lat: 36.1464, lon: 137.2585,
    station: "takayama", walk: 17, tags: ["history", "art"], energy: 0.2, crowd: 0.3, discovery: 0.4, signature: 0.55, physical: 0.2,
    taste: 20, typical: 35, full: 50, opens: "10:00", closes: "16:00",
    crowdNote: "Usually calm.",
    tip: "Adults ¥1,000. A merchant family's grand house, all soaring dark beams, now filled with folk crafts. Closed on Tuesdays (the next day when Tuesday is a holiday), and on more days from December to February, so check before going in winter.",
    cost: 1000, closedWeekdays: [2], closedDates: afterHoliday([2]), sources: ["kusakabe-mingeikan.com/information.html"] }),

  draft({ id: "tkm-city-museum", city: c, name: "Takayama Museum of History and Art", nameJa: "飛騨高山まちの博物館", category: "museum", lat: 36.1422, lon: 137.2613,
    station: "takayama", walk: 18, tags: ["history", "art"], energy: 0.2, crowd: 0.2, discovery: 0.5, signature: 0.45, physical: 0.2,
    taste: 25, typical: 45, full: 70, opens: "09:00", closes: "19:00",
    crowdNote: "Usually quiet.",
    tip: "Free. The story of Takayama and its craftspeople, in old merchants' storehouses around a garden. A good stop for a wet day, or after other sights close.",
    cost: 0, closedWeekdays: [], pairs: ["tkm-old-town"], sources: ["japan-guide.com/e/e5903.html", "city.takayama.lg.jp/machihaku/"] }),

  // Position: Sogenji, in the middle of the temple row. Walk ESTIMATED.
  draft({ id: "tkm-higashiyama", city: c, name: "Higashiyama Walking Course", nameJa: "東山遊歩道", category: "hike", lat: 36.1439, lon: 137.2653,
    station: "takayama", walk: 22, tags: ["nature", "shrines"], energy: 0.6, crowd: 0.1, discovery: 0.6, signature: 0.45, physical: 0.5,
    taste: 45, typical: 80, full: 120,
    crowdNote: "Few people walk it; you may have the temples to yourself.",
    skipIf: ["limited_mobility"],
    tip: "Free. A gentle 3.5-kilometre walk past a dozen hillside temples and through the wooded park where the castle stood. Part of it is steps and woodland path: skip it in deep snow.",
    cost: 0, closedWeekdays: [], seasons: ["sakura"], sources: ["japan-guide.com/e/e5906.html"] }),

  // The main hall shuts on 31 December and 1 January (kankou-gifu.jp); the
  // grounds, the point of the visit, stay open.
  draft({ id: "tkm-kokubunji", city: c, name: "Hida Kokubunji Temple", nameJa: "飛騨国分寺", category: "temple", lat: 36.1435, lon: 137.2538,
    station: "takayama", walk: 5, tags: ["shrines", "history"], energy: 0.1, crowd: 0.2, discovery: 0.5, signature: 0.4, physical: 0.1,
    taste: 10, typical: 20, full: 35,
    crowdNote: "Quiet, though it is on the way into town.",
    tip: "The grounds are free: a three-storey pagoda beside an enormous ginkgo tree, golden in autumn. The main hall, open 9:00 to 16:00 except on 31 December and 1 January, charges ¥500.",
    cost: 0, closedWeekdays: [], sources: ["kankou-gifu.jp/spot/detail_1234.html"] }),
];
