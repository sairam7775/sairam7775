import { draft, type PlaceSeed } from "./types";
import { afterHoliday } from "./holiday-shift";

const c = "kagoshima-city";

/** Kagoshima — 10 drafts: the Shimazu lords' garden at Senganen, the
 *  volcano across the bay at Sakurajima, the hill of Shiroyama and the old
 *  castle quarter at its foot, downtown Tenmonkan and the aquarium by the
 *  ferry. Facts from the venues' own sites, the city's tourism site
 *  (kagoshima-yokanavi.jp) and japan-guide.com. Read December 2026.
 *  Positions from OpenStreetMap. Seed values throughout. Walks are from the
 *  venues' access pages where given, else ESTIMATED from the map.
 *  Left out while closed: the Museum of the Meiji Restoration (Ishin
 *  Furusato-kan), closed from 24 November 2026 to 22 January 2027 for
 *  building work (ishinfurusatokan.info, read December 2026). */
export const kagoshima: PlaceSeed[] = [
  // Hours: 9:00 to 17:00, last entry 16:30 to the garden. Open every day
  // but the first Sunday of March, the day of the Kagoshima Marathon
  // (senganen.jp, read December 2026): a date that moves, so in the tip.
  draft({ id: "kgs-senganen", city: c, name: "Senganen", nameJa: "仙巌園", category: "garden", lat: 31.6166, lon: 130.5766,
    station: "senganen", walk: 3, tags: ["history", "nature"], energy: 0.4, crowd: 0.5, discovery: 0.1, signature: 0.9, physical: 0.4,
    taste: 45, typical: 90, full: 150, opens: "09:00", closes: "17:00",
    crowdNote: "Tour groups from late morning; calmer first thing.",
    tip: "¥1,600, with the Shimazu lords' villa and the Shoko Shuseikan museum of their early factories. A seaside garden that borrows Sakurajima and the bay as its backdrop. Last entry 30 minutes before closing. Closed the first Sunday of March, for the Kagoshima Marathon.",
    cost: 1600, closedWeekdays: [], pairs: ["kgs-reimeikan"], sources: ["senganen.jp", "japan-guide.com/e/e4602.html"] }),

  // Hours: 9:00 to 17:00, open all year, free (visitor.sakurajima.gr.jp).
  draft({ id: "kgs-sakurajima-visitor", city: c, name: "Sakurajima Visitor Center", nameJa: "桜島ビジターセンター", category: "museum", lat: 31.5908, lon: 130.5942,
    station: "sakurajima-port", walk: 10, tags: ["nature"], energy: 0.2, crowd: 0.3, discovery: 0.4, signature: 0.4, physical: 0.1,
    taste: 15, typical: 30, full: 45, opens: "09:00", closes: "17:00",
    crowdNote: "Calm most of the day.",
    tip: "Free. The volcano explained: how Sakurajima formed, its eruptions, and the 1914 lava flow that joined the island to the mainland. The best place to start a visit, beside the lava shore and its foot bath.",
    cost: 0, closedWeekdays: [], pairs: ["kgs-nagisa", "kgs-yunohira"], sources: ["visitor.sakurajima.gr.jp", "kagoshima-yokanavi.jp/spot/10023"] }),

  // Foot bath hours 9:00 to sunset, open all year (kagoshima-yokanavi.jp,
  // spot/10022); the winter sunset, a little after 17:00, is stored.
  draft({ id: "kgs-nagisa", city: c, name: "Nagisa Lava Trail and foot bath", nameJa: "溶岩なぎさ遊歩道・足湯", category: "nature", lat: 31.5903, lon: 130.5935,
    station: "sakurajima-port", walk: 10, tags: ["nature", "onsen"], energy: 0.3, crowd: 0.3, discovery: 0.3, signature: 0.5, physical: 0.3,
    taste: 20, typical: 45, full: 90, opens: "09:00", closes: "17:00", hoursVary: true,
    crowdNote: "The foot bath fills at weekends.",
    tip: "Free. A trail of about 3 km along the shore over old lava, and a 100-metre hot-spring foot bath facing the city across the bay. Bring a small towel. The foot bath closes at sunset.",
    cost: 0, closedWeekdays: [], pairs: ["kgs-sakurajima-visitor"], sources: ["kagoshima-yokanavi.jp/spot/10022"] }),

  // No station: the Island View loop bus from Sakurajima Port, about 40
  // minutes, every 30 minutes, fares by distance or a ¥500 day pass
  // (kotsu-city-kagoshima.jp/sakurajima-tabi/, kagoshima-yokanavi.jp
  // spot/10025). Free to view; its shop 9:00 to 17:00.
  draft({ id: "kgs-yunohira", city: c, name: "Yunohira Observatory", nameJa: "湯之平展望所", category: "viewpoint", lat: 31.5915, lon: 130.6300,
    station: null, walk: null, tags: ["nature"], energy: 0.3, crowd: 0.3, discovery: 0.3, signature: 0.6, physical: 0.2,
    taste: 15, typical: 25, full: 40,
    crowdNote: "Tour buses come and go; never crowded for long.",
    tip: "Free. The closest point to Sakurajima's crater that visitors may reach, 373 m up its slope, with the summit above and Kagoshima across the water. The Island View bus from Sakurajima Port takes about 40 minutes; its ¥500 day pass covers the loop. Small eruptions are common: ash may fall.",
    cost: 0, closedWeekdays: [], pairs: ["kgs-sakurajima-visitor"], sources: ["kagoshima-yokanavi.jp/spot/10025", "japan-guide.com/e/e4601.html"] }),

  // No fee or hours given (kagoshima-yokanavi.jp, spot/10002). Walk
  // ESTIMATED: up the nature trail from Terukuni Shrine.
  draft({ id: "kgs-shiroyama", city: c, name: "Shiroyama Observatory", nameJa: "城山展望台", category: "viewpoint", lat: 31.5963, lon: 130.5501,
    station: "tenmonkan-dori", walk: 25, tags: ["nature", "history"], energy: 0.5, crowd: 0.3, discovery: 0.2, signature: 0.6, physical: 0.5,
    taste: 15, typical: 30, full: 60, skipIf: ["limited_mobility", "wheelchair", "step_free"],
    crowdNote: "Busiest at sunset and after dark.",
    tip: "Free. The classic view of the city with Sakurajima behind it, from the hill where Saigo Takamori made his last stand in 1877. A steep forest path climbs from Terukuni Shrine; the City View loop bus stops at the top (¥230, about 25 minutes from Kagoshima-Chuo).",
    cost: 0, closedWeekdays: [], pairs: ["kgs-terukuni"], sources: ["kagoshima-yokanavi.jp/spot/10002", "japan-guide.com/e/e4607.html"] }),

  draft({ id: "kgs-tenmonkan", city: c, name: "Tenmonkan", nameJa: "天文館", category: "street", shelter: "indoor", lat: 31.5905, lon: 130.5544,
    station: "tenmonkan-dori", walk: 1, tags: ["shopping", "food", "nightlife"], energy: 0.2, crowd: 0.5, discovery: 0.1, signature: 0.4, physical: 0.1,
    taste: 20, typical: 60, full: 120,
    crowdNote: "Busy in the evenings and at weekends.",
    tip: "Free to walk. Downtown's covered arcades, packed with shops, izakaya and restaurants serving black pork and shochu. Try shirokuma, shaved ice topped with condensed milk and fruit, a Kagoshima invention. Each shop keeps its own hours.",
    cost: 0, closedWeekdays: [], pairs: ["kgs-terukuni"], sources: ["kagoshima-yokanavi.jp", "japan-guide.com/e/e4609.html"] }),

  // Open all year; its office 9:00 to 16:30 (kagoshima-yokanavi.jp,
  // spot/10026).
  draft({ id: "kgs-terukuni", city: c, name: "Terukuni Shrine", nameJa: "照國神社", category: "shrine", lat: 31.5945, lon: 130.5506,
    station: "tenmonkan-dori", walk: 5, tags: ["shrines", "history"], energy: 0.2, crowd: 0.3, discovery: 0.3, signature: 0.3, physical: 0.1,
    taste: 10, typical: 20, full: 30,
    crowdNote: "Busy at New Year; calm otherwise.",
    tip: "Free. The shrine to Shimazu Nariakira, the lord who brought Western industry to Satsuma, under a huge torii at the foot of Shiroyama. Saigo Takamori's bronze statue stands a few minutes' walk away.",
    cost: 0, closedWeekdays: [], pairs: ["kgs-shiroyama", "kgs-tenmonkan"], sources: ["kagoshima-yokanavi.jp/spot/10026"] }),

  // Hours: 9:00 to 18:00, last entry 17:30. Closed Mondays (the next
  // weekday that isn't a holiday when Monday is one), the 25th of each month unless a weekend or
  // holiday, and 31 December to 2 January. The second floor of the
  // permanent exhibition is closed from 1 December 2026 to late April 2027
  // (pref.kagoshima.jp/reimeikan, read December 2026).
  draft({ id: "kgs-reimeikan", city: c, name: "Reimeikan Museum", nameJa: "黎明館", category: "museum", lat: 31.5986, lon: 130.5545,
    station: "kagoshima-shiyakusho-mae", walk: 6, tags: ["history"], energy: 0.3, crowd: 0.2, discovery: 0.4, signature: 0.4, physical: 0.2,
    taste: 30, typical: 60, full: 120, opens: "09:00", closes: "18:00", closedYearly: ["12-31..01-02"],
    crowdNote: "Quiet.",
    tip: "¥430. The prefecture's museum of history and folk culture, on the site of the Shimazu lords' castle, inside its old moat and walls. Its second floor is closed until late April 2027. Closed Mondays, or the next weekday that isn't a holiday when Monday is one, and on the 25th of each month unless that falls at a weekend or on a holiday. Last entry 30 minutes before closing.",
    cost: 430, closedWeekdays: [1], closedDates: afterHoliday([1]), pairs: ["kgs-goromon", "kgs-senganen"], sources: ["pref.kagoshima.jp/reimeikan", "japan-guide.com/e/e4606.html"] }),

  // Lit from sunset to 22:00 (kagoshima-yokanavi.jp, spot/20047). Walk
  // ESTIMATED from the map; the city's page gives about 10 minutes.
  draft({ id: "kgs-goromon", city: c, name: "Goromon Gate", nameJa: "鶴丸城御楼門", category: "castle", shelter: "outdoor", lat: 31.5983, lon: 130.5557,
    station: "kagoshima-shiyakusho-mae", walk: 5, tags: ["history"], energy: 0.1, crowd: 0.2, discovery: 0.4, signature: 0.3, physical: 0.1,
    taste: 10, typical: 15, full: 20,
    crowdNote: "Quiet.",
    tip: "Free. The great gate of Kagoshima's castle, burnt in 1873 and rebuilt in 2020, one of the largest castle gates in Japan, with bullet marks of 1877 still in the walls beside it. Lit up after dark.",
    cost: 0, closedWeekdays: [], pairs: ["kgs-reimeikan"], sources: ["kagoshima-yokanavi.jp/spot/20047"] }),

  // Hours: 9:30 to 18:00, last entry 17:00; later on some holidays. Closed
  // for four days from the first Monday of December, a date that moves, so
  // in the tip; it announces the odd extra closing day too (15 and 22
  // December 2026). Open over New Year (ioworld.jp, read December 2026).
  draft({ id: "kgs-aquarium", city: c, name: "Kagoshima City Aquarium (io World)", nameJa: "いおワールドかごしま水族館", category: "aquarium", lat: 31.5960, lon: 130.5648,
    station: "suizokukan-guchi", walk: 8, tags: ["nature"], energy: 0.3, crowd: 0.5, discovery: 0.3, signature: 0.4, physical: 0.2,
    taste: 45, typical: 90, full: 150, opens: "09:30", closes: "18:00",
    crowdNote: "Families at weekends and in school holidays.",
    tip: "¥2,000. The sea life of Kagoshima's bay and the islands to the south, with a whale shark tank and dolphins in a channel outside. Beside the Sakurajima ferry. Last entry an hour before closing. Closed for four days from the first Monday of December, and on 15 and 22 December 2026; check its calendar before you go.",
    cost: 2000, closedWeekdays: [], pairs: ["kgs-sakurajima-visitor"], sources: ["ioworld.jp", "japan-guide.com/e/e4608.html"] }),
];
