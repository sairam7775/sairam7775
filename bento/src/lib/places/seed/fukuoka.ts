import { draft, type PlaceSeed } from "./types";
import { afterHoliday } from "./holiday-shift";

const c = "fukuoka-city";

/** Fukuoka — 10 drafts: the old merchant town of Hakata with its temples
 *  and shrine, the castle ruins and the park beside them, the riverside
 *  food stalls and the seaside tower. Facts from the places' own pages and
 *  japan-guide.com. Read December 2026. Positions from OpenStreetMap
 *  (© OpenStreetMap contributors, ODbL), read from the map by eye; the Art
 *  Museum, Tochoji and the Machiya museum corrected in review (ja.wikipedia). Seed
 *  values throughout. Walks are ESTIMATED from the map. */
export const fukuoka: PlaceSeed[] = [
  draft({ id: "fuk-ohori-park", city: c, name: "Ohori Park", nameJa: "大濠公園", category: "park", lat: 33.5862, lon: 130.3762,
    station: "ohorikoen", walk: 3, tags: ["nature"], energy: 0.3, crowd: 0.3, discovery: 0.2, signature: 0.6, physical: 0.3,
    taste: 20, typical: 50, full: 90,
    crowdNote: "Joggers and families; roomy even on weekends.",
    tip: "Free. A big pond in the middle of the city, with a 2 km path round it and islands joined by bridges. The Japanese garden on its south side charges a small fee and closes on Mondays.",
    cost: 0, closedWeekdays: [], seasons: ["sakura"], pairs: ["fuk-castle-ruins", "fuk-art-museum"], sources: ["ohorikoen.jp", "japan-guide.com/e/e4805.html"] }),

  // Hours: its own guide page. Closed Mondays (the next weekday after a
  // holiday Monday) and 28 December to 4 January (japan-guide.com).
  draft({ id: "fuk-art-museum", city: c, name: "Fukuoka Art Museum", nameJa: "福岡市美術館", category: "museum", lat: 33.5840, lon: 130.3797,
    station: "ohorikoen", walk: 10, tags: ["art"], energy: 0.2, crowd: 0.2, discovery: 0.4, signature: 0.35, physical: 0.2,
    taste: 30, typical: 60, full: 100, opens: "09:30", closes: "17:30", hoursVary: true, closedYearly: ["12-28..01-04"],
    crowdNote: "Quiet on weekdays; special exhibitions draw weekend queues.",
    tip: "Around ¥200 for the collection; special exhibitions cost more. Japanese and Asian art, and modern works from Dalí to Warhol, at the south end of Ohori Park. Last entry 30 minutes before closing.",
    cost: 200, closedWeekdays: [1], closedDates: afterHoliday([1]), pairs: ["fuk-ohori-park"], sources: ["fukuoka-art-museum.jp", "japan-guide.com/e/e4805.html"] }),

  draft({ id: "fuk-castle-ruins", city: c, name: "Fukuoka Castle Ruins", nameJa: "福岡城跡", category: "castle", shelter: "outdoor", lat: 33.5847, lon: 130.3833,
    station: "akasaka-fukuoka", walk: 10, tags: ["history", "nature"], energy: 0.4, crowd: 0.3, discovery: 0.4, signature: 0.45, physical: 0.5,
    taste: 25, typical: 50, full: 80,
    crowdNote: "Busy only in cherry blossom season, with an evening festival.",
    tip: "Free, except during the seasonal light-up events. Stone walls and surviving turrets in Maizuru Park. The keep platform, with its view over the city, is closed for excavation through December 2026: check the latest notice. Slopes and steps.",
    cost: 0, closedWeekdays: [], seasons: ["sakura"], pairs: ["fuk-ohori-park"], sources: ["fukuokajyo.com", "crossroadfukuoka.jp/spot/12579", "japan-guide.com/e/e4806.html"] }),

  // Hours: the city's listing (yokanavi.com/spots/26906/), all year.
  draft({ id: "fuk-kushida", city: c, name: "Kushida Shrine", nameJa: "櫛田神社", category: "shrine", lat: 33.5930, lon: 130.4105,
    station: "gion-fukuoka", walk: 6, tags: ["shrines", "history"], energy: 0.1, crowd: 0.4, discovery: 0.3, signature: 0.55, physical: 0.1,
    taste: 15, typical: 25, full: 40, opens: "04:00", closes: "22:00",
    crowdNote: "Tour groups by day; calm early and late.",
    tip: "Free. Hakata's guardian shrine, home of the Gion Yamakasa festival in July: one of its towering decorated floats stands on display here except in June.",
    cost: 0, closedWeekdays: [], pairs: ["fuk-machiya", "fuk-canal-city"], sources: ["yokanavi.com/spots/26906/", "japan-guide.com/e/e4808.html"] }),

  // Hours and the Buddha hall's fee: gltjp.com. The hall closes at 16:45,
  // the grounds at 17:00 (crossroadfukuoka.jp/spot/12556): the hall's is stored.
  draft({ id: "fuk-tochoji", city: c, name: "Tochoji Temple", nameJa: "東長寺", category: "temple", lat: 33.5951, lon: 130.4141,
    station: "gion-fukuoka", walk: 2, tags: ["shrines", "history"], energy: 0.1, crowd: 0.2, discovery: 0.4, signature: 0.4, physical: 0.3,
    taste: 15, typical: 25, full: 40, opens: "09:00", closes: "16:45",
    crowdNote: "Rarely busy.",
    tip: "Free to enter; ¥100 to see the Great Buddha, a 10.8-metre seated wooden Buddha, said to be Japan's largest of its kind. A red five-storey pagoda stands in the grounds. No photos of the Buddha. The grounds stay open 15 minutes after the Buddha hall closes. There are numerous stairs.",
    cost: 0, closedWeekdays: [], pairs: ["fuk-shofukuji"], sources: ["crossroadfukuoka.jp/spot/12556", "gltjp.com/en/directory/item/13374/"] }),

  draft({ id: "fuk-shofukuji", city: c, name: "Shofukuji Temple", nameJa: "聖福寺", category: "temple", shelter: "outdoor", lat: 33.5967, lon: 130.4128,
    station: "gion-fukuoka", walk: 6, tags: ["shrines", "history"], energy: 0.1, crowd: 0.1, discovery: 0.6, signature: 0.3, physical: 0.1,
    taste: 15, typical: 20, full: 30,
    crowdNote: "Almost always quiet.",
    tip: "Free. Japan's first Zen temple, founded in 1195. The buildings are closed to visitors, but the paths between them, with their old walls and trees, are open.",
    cost: 0, closedWeekdays: [], pairs: ["fuk-tochoji"], sources: ["japan-guide.com/e/e4804.html"] }),

  // Closed the fourth Monday of each month (not modelled: see the tip).
  // Closes at 17:30 from July to September, 18:00 otherwise: the shorter
  // is stored (hakatamachiya.com/news/opening-hours/).
  draft({ id: "fuk-machiya", city: c, name: "Hakata Machiya Folk Museum", nameJa: "博多町家ふるさと館", category: "museum", lat: 33.5936, lon: 130.4114,
    station: "gion-fukuoka", walk: 6, tags: ["history"], energy: 0.2, crowd: 0.2, discovery: 0.5, signature: 0.3, physical: 0.2,
    taste: 20, typical: 35, full: 60, opens: "10:00", closes: "17:30", hoursVary: true, closedYearly: ["12-29..12-31"],
    crowdNote: "Small and calm.",
    tip: "¥200. A restored merchant house and exhibits on old Hakata life, with craftspeople at work on Hakata dolls and weaving on some days. Last entry 30 minutes before closing. Closed on the fourth Monday of each month.",
    cost: 200, closedWeekdays: [], pairs: ["fuk-kushida"], sources: ["hakatamachiya.com", "gltjp.com/en/directory/item/13250/"] }),

  draft({ id: "fuk-canal-city", city: c, name: "Canal City Hakata", nameJa: "キャナルシティ博多", category: "shopping", shelter: "partly", lat: 33.5897, lon: 130.4110,
    station: "gion-fukuoka", walk: 9, tags: ["shopping", "food"], energy: 0.3, crowd: 0.6, discovery: 0.1, signature: 0.4, physical: 0.2,
    taste: 30, typical: 75, full: 150, opens: "10:00", closes: "21:00",
    crowdNote: "Busy on weekends and rainy days.",
    tip: "Free to walk. A shopping and entertainment complex built around a curving canal, with regular fountain shows and a floor of ramen counters. Its restaurants close later than the shops.",
    cost: 0, closedWeekdays: [], pairs: ["fuk-kushida"], sources: ["canalcity.co.jp", "japan-guide.com/e/e4800.html"] }),

  // Most stalls open around 18:00; each keeps its own day off. Position and
  // walk: the riverside cluster at Nakasu 1-8 (by Seiryu Park, NAVITIME), 10 minutes from exit 1
  // (yokanavi.com/spots/122474). Opening at
  // 18:00 makes it an evening place by its hours (types.ts eveningOnly).
  draft({ id: "fuk-yatai", city: c, name: "Nakasu food stalls (yatai)", nameJa: "中洲屋台", category: "food", shelter: "partly", lat: 33.5900, lon: 130.4086,
    station: "nakasu-kawabata", walk: 10, tags: ["food", "nightlife"], energy: 0.2, crowd: 0.7, discovery: 0.1, signature: 0.75, physical: 0.1,
    taste: 30, typical: 60, full: 90, window: ["after 18:00"], opens: "18:00", closes: "23:59",
    crowdNote: "Seats are few: queues form at the popular stalls from about 19:00.",
    tip: "Open-air food stalls along the river, each seating eight or ten at a counter: Hakata ramen, grilled skewers, oden. Most order one dish and a drink, then move on. Many take cash only. Stalls typically run until about two in the morning; opening hours and days off vary. Closed in very bad weather.",
    cost: 0, closedWeekdays: [], sources: ["japan-guide.com/e/e4803.html"] }),

  // Closed the last Monday and Tuesday of June (not modelled: the tip says
  // it). ¥1,000 adults (its own price page).
  draft({ id: "fuk-tower", city: c, name: "Fukuoka Tower", nameJa: "福岡タワー", category: "viewpoint", shelter: "indoor", lat: 33.5933, lon: 130.3515,
    station: "nishijin", walk: 20, tags: ["nature"], energy: 0.3, crowd: 0.4, discovery: 0.2, signature: 0.45, physical: 0.3,
    taste: 30, typical: 50, full: 80, opens: "09:30", closes: "22:00",
    crowdNote: "Busiest at sunset and on weekend evenings.",
    tip: "¥1,000. A 234-metre mirrored tower by the sea, with a view over the city and the bay from 123 metres up; at its best at sunset. The beach below is free to walk. Last entry at 21:30. Closed on the last Monday and Tuesday of June; check the current dates. A city bus from Hakata or Tenjin stops close by.",
    cost: 1000, closedWeekdays: [], sources: ["fukuokatower.co.jp/charge/", "japan-guide.com/e/e4801.html"] }),
];
