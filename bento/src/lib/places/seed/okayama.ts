import { draft, type PlaceSeed } from "./types";
import { afterHoliday } from "./holiday-shift";

const c = "okayama-city";

/** Okayama — 8 drafts: Korakuen, one of Japan's three great gardens, and
 *  the black castle across the river from it, the museums at their foot,
 *  the arcades downtown, and Kibitsu Shrine on the Momotaro Line. Facts
 *  from the venues' own sites and japan-guide.com (e5700, e5704). Read
 *  December 2026. Positions from OpenStreetMap. Seed values throughout.
 *  Walks are from the venues' access pages where given, else ESTIMATED
 *  from the map. Left out until their facts are read: the Yumeji Art
 *  Museum and the Prefectural Museum of Art. */
export const okayama: PlaceSeed[] = [
  // Hours: 8:00 to 17:00 from 1 October to 19 March (the shorter, stored),
  // 7:30 to 18:00 from 20 March; last entry 15 minutes before closing;
  // open every day. ¥500 from 15 to 64, with the castle ¥800
  // (okayama-korakuen.jp, goriyo/441, updated 1 April 2026).
  draft({ id: "oky-korakuen", city: c, name: "Okayama Korakuen", nameJa: "岡山後楽園", category: "garden", lat: 34.6670, lon: 133.9360,
    station: "shiroshita", walk: 15, tags: ["nature", "history"], energy: 0.3, crowd: 0.5, discovery: 0.1, signature: 0.9, physical: 0.3,
    taste: 30, typical: 75, full: 120, opens: "08:00", closes: "17:00", hoursVary: true,
    crowdNote: "Tour groups from mid-morning; calmest at opening.",
    tip: "¥500, or ¥800 with the castle. One of Japan's three great gardens, laid out for Okayama's lords around 1700: lawns, ponds, a tea field and a little hill, with the castle as its backdrop. Last entry 15 minutes before closing.",
    cost: 500, closedWeekdays: [], pairs: ["oky-castle", "oky-prefectural-museum"], sources: ["okayama-korakuen.jp", "japan-guide.com/e/e5701.html"] }),

  // Hours: 9:00 to 17:30, last entry 17:00. Closed 29 to 31 December
  // (okayama-castle.jp/guide, read December 2026).
  draft({ id: "oky-castle", city: c, name: "Okayama Castle", nameJa: "岡山城", category: "castle", lat: 34.6652, lon: 133.9360,
    station: "shiroshita", walk: 10, tags: ["history"], energy: 0.4, crowd: 0.4, discovery: 0.1, signature: 0.7, physical: 0.4,
    taste: 20, typical: 45, full: 75, opens: "09:00", closes: "17:30", closedYearly: ["12-29..12-31"],
    crowdNote: "Busier at weekends.",
    tip: "¥500, or ¥800 with Korakuen. The black keep that gave the castle its nickname, Crow Castle, rebuilt in concrete in 1966, with a museum of the castle and its lords inside and a view over the garden. Last entry 30 minutes before closing. The approach to the keep is by stairs; inside, a lift goes up to the fourth floor, and the fifth and sixth are by stairs only.",
    cost: 500, closedWeekdays: [], pairs: ["oky-korakuen", "oky-hayashibara"], sources: ["okayama-castle.jp", "okayama-castle.jp/faq/", "japan-guide.com/e/e5702.html"] }),

  // Hours: 10:00 to 17:00, last entry 16:30. Closed Mondays (the next day
  // when Monday is a holiday), between exhibitions, and 28 December to
  // 4 January (hayashibara-museumofart.jp, guide and the notice of
  // 1 December 2026). ¥600 for its regular exhibitions.
  draft({ id: "oky-hayashibara", city: c, name: "Hayashibara Museum of Art", nameJa: "林原美術館", category: "museum", lat: 34.6636, lon: 133.9334,
    station: "kenchodori", walk: 7, tags: ["art", "history"], energy: 0.2, crowd: 0.2, discovery: 0.5, signature: 0.3, physical: 0.1,
    taste: 20, typical: 45, full: 75, opens: "10:00", closes: "17:00", closedYearly: ["12-28..01-04"],
    crowdNote: "Quiet.",
    tip: "¥600, more for special exhibitions. Swords, armour, Noh costumes and painted scrolls, many from the Ikeda lords of Okayama, by the castle's outer moat. Closed Mondays, or the Tuesday when Monday is a public holiday, and between exhibitions. Last entry 30 minutes before closing.",
    cost: 600, closedWeekdays: [1], closedDates: afterHoliday([1], "next day"), pairs: ["oky-castle"], sources: ["hayashibara-museumofart.jp", "japan-guide.com/e/e5704.html"] }),

  // Hours: 9:00 to 17:00, last entry 16:30. Closed Mondays (the next
  // weekday when Monday is a holiday), between exhibitions, and 28 December
  // to 4 January (city.okayama.jp/orientmuseum, guide of 14 August 2026).
  draft({ id: "oky-orient", city: c, name: "Okayama Orient Museum", nameJa: "岡山市立オリエント美術館", category: "museum", lat: 34.6664, lon: 133.9302,
    station: "shiroshita", walk: 2, tags: ["art", "history"], energy: 0.2, crowd: 0.1, discovery: 0.6, signature: 0.25, physical: 0.1,
    taste: 20, typical: 45, full: 75, opens: "09:00", closes: "17:00", closedYearly: ["12-28..01-04"],
    crowdNote: "Quiet.",
    tip: "¥310, more for special exhibitions. Art and everyday objects from the ancient Near East, from Mesopotamia to Persia, in a calm building lit from above. Closed Mondays, or the next weekday that isn't a holiday when Monday is one, and between exhibitions. Last entry 30 minutes before closing.",
    cost: 310, closedWeekdays: [1], closedDates: afterHoliday([1], "next day"), pairs: ["oky-okayama-shrine"], sources: ["city.okayama.jp/orientmuseum", "japan-guide.com/e/e5704.html"] }),

  // Hours: 9:30 to 17:00 from October to March (the shorter, stored), 9:00
  // to 18:00 from April. Its December calendar closes it on Mondays and
  // 28 to 31 December; January's closing days not read
  // (pref.okayama.lg.jp/site/kenhaku, read December 2026). Fee ¥260 from
  // japan-guide.com (e5704, 2025); the museum's fee table is an image.
  draft({ id: "oky-prefectural-museum", city: c, name: "Okayama Prefectural Museum", nameJa: "岡山県立博物館", category: "museum", lat: 34.6684, lon: 133.9338,
    station: "shiroshita", walk: 10, tags: ["history"], energy: 0.2, crowd: 0.1, discovery: 0.5, signature: 0.2, physical: 0.1,
    taste: 15, typical: 40, full: 60, opens: "09:30", closes: "17:00", hoursVary: true, closedYearly: ["12-28..12-31"],
    crowdNote: "Quiet.",
    tip: "About ¥260. The history of the old province of Kibi and the Okayama domain, opposite Korakuen's main gate. Closed Mondays, or the next weekday that isn't a holiday when Monday is one, and between exhibitions.",
    cost: 260, closedWeekdays: [1], closedDates: afterHoliday([1], "next weekday"), pairs: ["oky-korakuen"], sources: ["pref.okayama.lg.jp/site/kenhaku", "pref.okayama.jp/site/kenhaku/628012.html", "japan-guide.com/e/e5704.html"] }),

  // Walk ESTIMATED from the map.
  draft({ id: "oky-okayama-shrine", city: c, name: "Okayama Shrine", nameJa: "岡山神社", category: "shrine", lat: 34.6677, lon: 133.9314,
    station: "shiroshita", walk: 4, tags: ["shrines"], energy: 0.1, crowd: 0.1, discovery: 0.6, signature: 0.15, physical: 0.1,
    taste: 10, typical: 15, full: 20,
    crowdNote: "Quiet, except at New Year.",
    tip: "Free. The old guardian shrine of the castle town, a few minutes from the tram stop on the way to the castle.",
    cost: 0, closedWeekdays: [], pairs: ["oky-orient"], sources: ["japan-guide.com/e/e5700.html"] }),

  // Walk ESTIMATED from the map.
  draft({ id: "oky-omotecho", city: c, name: "Omotecho arcades", nameJa: "表町商店街", category: "street", lat: 34.6600, lon: 133.9305,
    station: "kenchodori", walk: 2, tags: ["shopping", "food"], energy: 0.2, crowd: 0.3, discovery: 0.3, signature: 0.2, physical: 0.1,
    taste: 15, typical: 40, full: 75,
    crowdNote: "Busiest at weekends.",
    tip: "Free to walk. Okayama's covered shopping streets south of the castle, with old shops, cafés and places to eat. Each shop keeps its own hours.",
    cost: 0, closedWeekdays: [], sources: ["japan-guide.com/e/e5700.html"] }),

  // Gates 5:00 to 18:00; prayers and the shrine office from 9:00 (its
  // traffic page: Okayama to Kibitsu about 17 minutes, then about 10
  // minutes' walk; kibitujinja.com, read December 2026).
  draft({ id: "oky-kibitsu", city: c, name: "Kibitsu Shrine", nameJa: "吉備津神社", category: "shrine", lat: 34.6707, lon: 133.8506,
    station: "kibitsu", walk: 10, tags: ["shrines", "history"], energy: 0.4, crowd: 0.2, discovery: 0.5, signature: 0.45, physical: 0.3,
    taste: 20, typical: 45, full: 75, opens: "05:00", closes: "18:00",
    crowdNote: "Quiet on weekdays.",
    tip: "Free to walk the grounds. The shrine of Kibitsuhiko, the prince whose legend is said to have inspired the tale of Momotaro, with a main hall in a style found nowhere else, a National Treasure, and a long roofed corridor running down the hillside. Fees for the kettle-divination ritual and prayers. Wheelchairs can reach the main hall from the upper car park.",
    cost: 0, closedWeekdays: [], sources: ["kibitujinja.com", "kibitujinja.com/faq/", "japan-guide.com/e/e5700.html"] }),
];
