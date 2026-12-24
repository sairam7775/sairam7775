import { draft, type PlaceSeed } from "./types";
import { afterHoliday } from "./holiday-shift";

const c = "inuyama";

/** Inuyama — 8 drafts: the castle with the oldest of Japan's five National
 *  Treasure keeps, the garden round the National Treasure teahouse Jo-an,
 *  the castle town below it, its museums of the town, the mechanical dolls
 *  and the festival floats, a Zen training temple and a shrine at the castle's foot. Facts from the
 *  castle's own site (inuyama-castle.jp), Meitetsu's Inuyama pages
 *  (meitetsu.co.jp/pr/inuyama_cp/spot/) and Aichi's official tourism site
 *  (aichinow.pref.aichi.jp), read December 2026. Positions from
 *  OpenStreetMap; Donden-kan's from ja.wikipedia; the Karakuri
 *  Museum's, Sanko Inari's and the castle town's ESTIMATED from the map.
 *  Walks from the castle site and Aichi Now where given, otherwise
 *  ESTIMATED from the map. Seed values throughout. */
export const inuyama: PlaceSeed[] = [
  // ¥1,000. 9:00 to 17:00, last entry 16:30. Closed 29 to 31 December. The
  // keep has narrow, steep stairs from the second basement to the fourth
  // floor; shoes off; no large bags (guidance page). The keep can't be
  // seen in a wheelchair (faq). 20 minutes from Inuyama station (access).
  // The oldest surviving keep, one of five National Treasure keeps
  // (meitetsu.co.jp/pr/inuyama_cp/spot).
  draft({ id: "inu-castle", city: c, name: "Inuyama Castle", nameJa: "犬山城", category: "castle", lat: 35.3883, lon: 136.9392,
    station: "inuyama", walk: 20, skipIf: ["limited_mobility", "wheelchair", "step_free"], tags: ["history"], energy: 0.5, crowd: 0.8, discovery: 0.2, signature: 0.95, physical: 0.6,
    taste: 40, typical: 60, full: 90, opens: "09:00", closes: "17:00",
    crowdNote: "Queues to climb the keep at weekends and in cherry-blossom season; entry can be limited when it's crowded.",
    tip: "¥1,000. The oldest keep still standing in Japan, one of only five that are National Treasures, high over the Kiso River. Inside are narrow, steep stairs up six levels, shoes off, no large bags (lockers at the ticket office and the station). Last entry 16:30. Closed 29 to 31 December.",
    cost: 1000, closedWeekdays: [], closedYearly: ["12-29..12-31"], pairs: ["inu-urakuen", "inu-jokamachi", "inu-museum"], sources: ["inuyama-castle.jp/guidance/", "inuyama-castle.jp/faq/", "inuyama-castle.jp/access/", "meitetsu.co.jp/pr/inuyama_cp/spot/index.html"] }),

  // ¥1,500. 9:30 to 17:00, last entry 16:30. Closed Wednesdays, 29 December
  // to 1 January, and for maintenance (14 to 18 December 2026, 8 to 12
  // February 2027) (meitetsu.co.jp/urakuen/info). A Wednesday holiday opens
  // and the next weekday closes; tea in the Koan, ¥600
  // (meitetsu.co.jp/pr/inuyama_cp/spot).
  draft({ id: "inu-urakuen", city: c, name: "Urakuen garden and the Jo-an teahouse", nameJa: "日本庭園 有楽苑（国宝茶室 如庵）", category: "garden", lat: 35.3880, lon: 136.9422,
    station: "inuyama", walk: 15, tags: ["history", "nature"], energy: 0.2, crowd: 0.3, discovery: 0.5, signature: 0.5, physical: 0.2,
    taste: 30, typical: 45, full: 70, opens: "09:30", closes: "17:00",
    crowdNote: "Quiet; the castle's crowds rarely come this far.",
    tip: "¥1,500 (¥2,000 with the castle). The garden of Jo-an, the National Treasure teahouse built by the tea master Oda Urakusai, with the Shodenin study hall and a rebuilt teahouse; matcha and a sweet in the Koan for ¥600, last orders 16:00. Last entry 16:30. Closed Wednesdays (the next weekday when Wednesday is a holiday), 29 December to 1 January, and for a maintenance week now and then, next 14 to 18 December 2026 and 8 to 12 February 2027: check its site.",
    cost: 1500, closedWeekdays: [3], closedDates: ["2027-02-08", "2027-02-09", "2027-02-10", "2027-02-11", "2027-02-12", ...afterHoliday([3])], closedYearly: ["12-29..01-01"], pairs: ["inu-castle"], sources: ["meitetsu.co.jp/urakuen/info/index.html", "meitetsu.co.jp/pr/inuyama_cp/spot/index.html"] }),

  // Free. Streets the width they were in the Edo period, with the crank
  // turns at the old ward gates, lined with townhouses from the late Edo to
  // the early Showa years; snacks to eat while walking (meitetsu spot
  // page). Position ESTIMATED from the map.
  draft({ id: "inu-jokamachi", city: c, name: "Inuyama castle town", nameJa: "犬山城下町", category: "street", lat: 35.3835, lon: 136.9405,
    station: "inuyama", walk: 8, tags: ["history", "food", "shopping"], energy: 0.3, crowd: 0.6, discovery: 0.2, signature: 0.6, physical: 0.2,
    taste: 20, typical: 45, full: 90,
    crowdNote: "Busy at weekend middays; quiet early and on weekdays.",
    tip: "Free. The streets below the castle keep their Edo-period widths and the dog-leg turns at the old ward gates, lined with townhouses from the late Edo to the early Showa years, now snack shops and cafés; shops keep their own hours.",
    cost: 0, closedWeekdays: [], pairs: ["inu-castle", "inu-donden", "inu-museum"], sources: ["meitetsu.co.jp/pr/inuyama_cp/spot/index.html"] }),

  // ¥300, with the Karakuri Museum next door. 9:00 to 17:00, last entry
  // 16:30. Closed 29 to 31 December. 15 minutes from Inuyama station
  // (aichinow.pref.aichi.jp/spots/detail/205).
  draft({ id: "inu-museum", city: c, name: "Castle and Town Museum", nameJa: "城とまちミュージアム（犬山市文化史料館）", category: "museum", lat: 35.3856, lon: 136.9392,
    station: "inuyama", walk: 15, tags: ["history"], energy: 0.2, crowd: 0.3, discovery: 0.4, signature: 0.3, physical: 0.1,
    taste: 30, typical: 40, full: 60, opens: "09:00", closes: "17:00",
    crowdNote: "Quiet.",
    tip: "¥300, which also covers the Karakuri Museum next door (the castle, Donden-kan and both for ¥1,200). The history of the castle and its town. Last entry 16:30. Closed 29 to 31 December.",
    cost: 300, closedWeekdays: [], closedYearly: ["12-29..12-31"], pairs: ["inu-karakuri", "inu-castle"], sources: ["aichinow.pref.aichi.jp/spots/detail/205/", "meitetsu.co.jp/pr/inuyama_cp/spot/index.html"] }),

  // On the museum's ¥300 ticket. 9:00 to 17:00, last entry 16:30. Closed
  // 29 to 31 December (aichinow.pref.aichi.jp/spots/detail/3703). The
  // workshop of Tamaya Shobei, maker of karakuri dolls (its name there).
  // Position ESTIMATED from the map.
  draft({ id: "inu-karakuri", city: c, name: "Inuyama Karakuri Museum (Tamaya Shobei workshop)", nameJa: "IMASEN犬山からくりミュージアム 玉屋庄兵衛工房", category: "museum", lat: 35.3853, lon: 136.9392,
    station: "inuyama", walk: 15, tags: ["history", "art", "offbeat"], energy: 0.2, crowd: 0.3, discovery: 0.6, signature: 0.35, physical: 0.1,
    taste: 30, typical: 40, full: 60, opens: "09:00", closes: "17:00",
    crowdNote: "Quiet.",
    tip: "On the Castle and Town Museum's ¥300 ticket. The workshop of Tamaya Shobei, a line of makers of karakuri, the clockwork dolls that perform on Inuyama's festival floats. Last entry 16:30. Closed 29 to 31 December.",
    cost: 300, closedWeekdays: [], closedYearly: ["12-29..12-31"], pairs: ["inu-museum", "inu-donden"], sources: ["aichinow.pref.aichi.jp/spots/detail/3703/"] }),

  // ¥100. 9:00 to 17:00, last entry 16:30. Closed 29 to 31 December. Floats
  // of the Inuyama festival, about 8 m high, on show
  // (aichinow.pref.aichi.jp/spots/detail/962). 10 minutes from the station
  // (same page).
  draft({ id: "inu-donden", city: c, name: "Donden-kan float hall", nameJa: "どんでん館", category: "museum", lat: 35.3811, lon: 136.9397,
    station: "inuyama", walk: 10, tags: ["history", "offbeat"], energy: 0.1, crowd: 0.3, discovery: 0.5, signature: 0.3, physical: 0.1,
    taste: 30, typical: 30, full: 40, opens: "09:00", closes: "17:00",
    crowdNote: "Quiet.",
    tip: "¥100. Floats of the Inuyama festival, each about 8 m high, kept here between the April festivals. Last entry 16:30. Closed 29 to 31 December.",
    cost: 100, closedWeekdays: [], closedYearly: ["12-29..12-31"], pairs: ["inu-jokamachi", "inu-karakuri"], sources: ["aichinow.pref.aichi.jp/spots/detail/962/"] }),

  // Grounds; no fee or hours published on the page read. Founded 1415, a
  // Rinzai Zen training temple of the Myoshinji school; its gate is the
  // castle's old Uchida gate, moved here after the castle was given up in
  // the Meiji years. Zazen every Sunday from 8:00, ¥300
  // (meitetsu.co.jp/pr/inuyama_cp/spot).
  draft({ id: "inu-zuisenji", city: c, name: "Zuisenji", nameJa: "瑞泉寺", category: "temple", lat: 35.3898, lon: 136.9477,
    station: "inuyama", walk: 16, tags: ["shrines", "history"], energy: 0.3, crowd: 0.1, discovery: 0.7, signature: 0.2, physical: 0.3,
    taste: 15, typical: 25, full: 40,
    crowdNote: "Quiet.",
    tip: "A Zen training temple founded in 1415, monks still training here, on a hill near Inuyama-Yuen, the stop after Inuyama station; its gate is the castle's old Uchida gate, moved here when the castle was given up in the Meiji years. Zazen on Sunday mornings for ¥300. A working temple: keep quiet.",
    cost: 0, closedWeekdays: [], pairs: ["inu-urakuen"], sources: ["meitetsu.co.jp/pr/inuyama_cp/spot/index.html"] }),

  // Free, 8:30 to 16:30, with steps and no ramp. At the foot of the castle hill, its rows of red torii a short
  // cut up to the castle; washing coins in the shrine's spring water is
  // said to bring them back many times over (aichinow.pref.aichi.jp/spots/
  // detail/1158). Position ESTIMATED from the map.
  draft({ id: "inu-sanko-inari", city: c, name: "Sanko Inari Shrine", nameJa: "三光稲荷神社", category: "shrine", lat: 35.3868, lon: 136.9395,
    station: "inuyama", walk: 17, skipIf: ["limited_mobility", "wheelchair", "step_free"], tags: ["shrines"], energy: 0.2, crowd: 0.5, discovery: 0.4, signature: 0.3, physical: 0.3,
    taste: 10, typical: 15, full: 25, opens: "08:30", closes: "16:30",
    crowdNote: "Busy at weekend middays with castle visitors.",
    tip: "Free. A shrine at the foot of the castle hill, its rows of red torii a short cut up to the castle. Wash coins in a basket in its spring water, and they are said to come back many times over. There are steps and no ramp.",
    cost: 0, closedWeekdays: [], pairs: ["inu-castle"], sources: ["aichinow.pref.aichi.jp/spots/detail/1158"] }),
];
