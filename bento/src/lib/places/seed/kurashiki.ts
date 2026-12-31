import { draft, type PlaceSeed } from "./types";

const c = "kurashiki";

/** Kurashiki — 8 drafts, all in or by the Bikan quarter, the old merchant
 *  town along its willow-lined canal: the Ohara Museum of Art, a merchant
 *  house, the canal boats, two small museums, the shrine on the hill above,
 *  and the street itself. Facts from the venues' own sites, the city's
 *  tourism sites (kurashiki-tabi.jp, kankou-kurashiki.jp) and japan-guide.com
 *  (e5751, updated October 2026). Read December 2026. Positions from
 *  OpenStreetMap. Seed values throughout. The quarter is about 15 minutes'
 *  walk from the station (kurashiki-tabi.jp); walks to each place are
 *  ESTIMATED from the map. Left out: the Kurashiki Archaeological Museum,
 *  open only Friday to Sunday and closing from April 2027 for three years
 *  (kurashikikoukokan.com, notice of 7 October 2026), and Ivy Square, whose
 *  courtyard isn't stated as free. */
export const kurashiki: PlaceSeed[] = [
  draft({ id: "krs-bikan", city: c, name: "Bikan Historical Quarter", nameJa: "倉敷美観地区", category: "district", lat: 34.5965, lon: 133.7726,
    station: "kurashiki", walk: 15, tags: ["history"], energy: 0.3, crowd: 0.6, discovery: 0.1, signature: 0.9, physical: 0.2,
    taste: 30, typical: 75, full: 150,
    crowdNote: "Busy from late morning at weekends; quiet early and after the shops close.",
    tip: "Free to walk. White-walled storehouses with black tiles along a willow-lined canal, the old merchant town of the Edo period, now full of shops, cafés and small museums. Most shops close around five. Lovely lit up after dark.",
    cost: 0, closedWeekdays: [], pairs: ["krs-ohara", "krs-boat"], sources: ["kurashiki-tabi.jp", "japan-guide.com/e/e5751.html"] }),

  // Hours: 9:00 to 15:00, last entry 14:30, from December to February (the
  // shorter, stored); 9:00 to 17:00 otherwise. Closed Mondays, but open on a
  // Monday holiday; open every day in August. The 2026 calendar has no
  // year-end break (1 January: main building only) but closes 22 to 25
  // December and some January days for upkeep (ohara.or.jp, visitor_info
  // and the 2026 opening calendar, read December 2026).
  draft({ id: "krs-ohara", city: c, name: "Ohara Museum of Art", nameJa: "大原美術館", category: "museum", lat: 34.5960, lon: 133.7704,
    station: "kurashiki", walk: 12, tags: ["art"], energy: 0.3, crowd: 0.5, discovery: 0.1, signature: 0.8, physical: 0.2,
    taste: 45, typical: 90, full: 150, opens: "09:00", closes: "15:00", hoursVary: true,
    crowdNote: "Busiest at weekends around midday.",
    tip: "¥2,000 for its three buildings. Japan's first museum of Western art, opened in 1930: El Greco, Monet, Gauguin and Matisse in a Greek-temple front by the canal, with Japanese crafts and Asian art in old storehouses behind. Closed Mondays, but open when Monday is a public holiday, and on some days for upkeep; check its calendar. The whole museum is to close for building work from 9 January 2029 to 31 March 2030. Last entry 30 minutes before closing.",
    cost: 2000, closedWeekdays: [1], pairs: ["krs-bikan"], sources: ["ohara.or.jp", "japan-guide.com/e/e5754.html"] }),

  // Hours: 9:00 to 17:00. Closed Fridays from December to February, and 28
  // December to 3 January (ohashi-ke.com/nyukan, japan-guide.com e5752).
  // Friday is kept closed all year, the project's rule for a seasonal
  // closing weekday; the tip gives the season.
  draft({ id: "krs-ohashi", city: c, name: "Ohashi House", nameJa: "大橋家住宅", category: "museum", lat: 34.5970, lon: 133.7684,
    station: "kurashiki", walk: 8, tags: ["history"], energy: 0.2, crowd: 0.2, discovery: 0.5, signature: 0.35, physical: 0.2,
    taste: 15, typical: 30, full: 45, opens: "09:00", closes: "17:00", closedYearly: ["12-28..01-03"],
    crowdNote: "Quiet.",
    tip: "¥550. The house of a rich merchant family of the 1790s, with its storehouses and rooms around small courtyards, between the station and the canal. Closed Fridays from December to February.",
    cost: 550, closedWeekdays: [5], pairs: ["krs-bikan"], sources: ["ohashi-ke.com", "japan-guide.com/e/e5752.html"] }),

  // Departures every 30 minutes from 9:30, the last at 17:00, but at 15:00
  // from July to September (the shorter, stored: callcenter-kurashiki-
  // city.jp FAQ 1031); same-day tickets from the Kurashiki-kan tourist
  // office from 9:00, some online. No boats 29 December to 3 January, on
  // the second Monday from March to December unless a holiday, on weekdays
  // in January and February, or in rain and wind (kankou-kurashiki.jp/
  // special/kawafune/, kurashiki-tabi.jp see-3598). Weekdays are not marked
  // closed: that would hide the boats on every weekday for the ten months
  // they run; the tip says so instead.
  draft({ id: "krs-boat", city: c, name: "Kurashiki river boat", nameJa: "くらしき川舟流し", category: "district", lat: 34.5957, lon: 133.7712,
    station: "kurashiki", walk: 14, tags: ["history"], energy: 0.1, crowd: 0.4, discovery: 0.3, signature: 0.5, physical: 0.2,
    taste: 20, typical: 40, full: 60, opens: "09:30", closes: "15:00", hoursVary: true, closedYearly: ["12-29..01-03"],
    crowdNote: "Tickets for the day sell out early at weekends.",
    tip: "¥1,000. A 20-minute ride in a small flat boat along the canal, six to a boat. Buy the same day's ticket first thing at the Kurashiki-kan tourist office, then come back for your boat. In January and February boats run only at weekends and on holidays; from March to December none on the second Monday unless it is a public holiday. None from 29 December to 3 January, or in rain or strong wind. Summer services finish earlier; check the day's schedule.",
    cost: 1000, closedWeekdays: [], pairs: ["krs-bikan"], sources: ["kankou-kurashiki.jp/special/kawafune/", "kurashiki-tabi.jp/see/see-3598/", "callcenter-kurashiki-city.jp/faq/detail.aspx?id=1031"] }),

  // Hours: 10:00 to 17:00, last entry 16:30. Closed Mondays (the Tuesday
  // after a Monday holiday, but not in Golden Week and Obon) and 29
  // December to 1 January (kurashiki-mingeikan.com, welcome.html; fee
  // from japan-guide.com, e5751, the museum's own fee page unread).
  // The Tuesday after a holiday Monday, Golden Week apart: 2027's dates; and
  // its winter break, 25 to 29 January 2027 (its home page).
  draft({ id: "krs-mingeikan", city: c, name: "Kurashiki Folkcraft Museum", nameJa: "倉敷民藝館", category: "museum", lat: 34.5955, lon: 133.7715,
    station: "kurashiki", walk: 14, tags: ["art", "history"], energy: 0.2, crowd: 0.2, discovery: 0.4, signature: 0.3, physical: 0.2,
    taste: 15, typical: 30, full: 45, opens: "10:00", closes: "17:00", closedYearly: ["12-29..01-01"],
    crowdNote: "Quiet.",
    tip: "About ¥1,200. Everyday crafts from Japan and abroad, baskets, pottery, glass and cloth, in old rice granaries by the canal. Closed Mondays; after a Monday public holiday, closed on the Tuesday instead, except in Golden Week and Obon. Last entry 30 minutes before closing.",
    cost: 1200, closedWeekdays: [1], closedDates: ["2027-01-12", "2027-01-25", "2027-01-26", "2027-01-27", "2027-01-28", "2027-01-29", "2027-03-23", "2027-07-20", "2027-09-21", "2027-10-12"], pairs: ["krs-toy-museum"], sources: ["kurashiki-mingeikan.com", "japan-guide.com/e/e5751.html"] }),

  // Hours: 10:00 to 17:00, last entry 16:40. Closed 30 December to
  // 1 January, and some days in the quiet months (January, February and
  // June, often Wednesdays) (gangukan.shopinfo.jp, information page).
  draft({ id: "krs-toy-museum", city: c, name: "Japan Rural Toy Museum", nameJa: "日本郷土玩具館", category: "museum", lat: 34.5951, lon: 133.7714,
    station: "kurashiki", walk: 15, tags: ["art", "offbeat"], energy: 0.1, crowd: 0.2, discovery: 0.5, signature: 0.25, physical: 0.1,
    taste: 15, typical: 30, full: 45, opens: "10:00", closes: "17:00", closedYearly: ["12-30..01-01"],
    crowdNote: "Quiet.",
    tip: "¥600. Thousands of traditional toys from every part of Japan, kites, spinning tops, dolls and papier-mâché animals, in an old merchant house, with a shop and café. Closed some days in January, February and June, often Wednesdays. Last entry 20 minutes before closing.",
    cost: 600, closedWeekdays: [], pairs: ["krs-mingeikan"], sources: ["gangukan.shopinfo.jp", "japan-guide.com/e/e5751.html"] }),

  // Open at all hours ("参拝時間：終日可能"); its office 9:00 to 17:00
  // (achi.or.jp, read 31 Dec 2026). Walk
  // ESTIMATED, steps included.
  draft({ id: "krs-achi", city: c, name: "Achi Shrine", nameJa: "阿智神社", category: "shrine", lat: 34.5975, lon: 133.7734,
    station: "kurashiki", walk: 20, tags: ["shrines", "nature"], energy: 0.4, crowd: 0.2, discovery: 0.4, signature: 0.3, physical: 0.5,
    taste: 15, typical: 25, full: 40, skipIf: ["limited_mobility", "wheelchair", "step_free"],
    crowdNote: "Quiet, except at New Year and in wisteria season.",
    tip: "Free. The shrine on Tsurugata hill above the quarter, up stone steps from the canal, with a view over the tiled roofs and an old wisteria, a prefectural natural monument said to be 300 to 500 years old, usually at its best from mid- to late April.",
    cost: 0, closedWeekdays: [], pairs: ["krs-bikan"], sources: ["achi.or.jp", "achi.or.jp/guidance/achi-fuji/", "okayama-kanko.jp/spot/detail_10276.html"] }),

  // Hours: 9:00 to 19:00 from December to March (the shorter, stored), to
  // 21:00 from April to November. Closed 29 December to 3 January; free
  // (kurashiki-tabi.jp see-2288, okayama-kanko.jp detail_10391).
  draft({ id: "krs-monogatari", city: c, name: "Kurashiki Monogatarikan", nameJa: "倉敷物語館", category: "museum", lat: 34.5973, lon: 133.7701,
    station: "kurashiki", walk: 9, tags: ["history"], energy: 0.1, crowd: 0.2, discovery: 0.4, signature: 0.2, physical: 0.1,
    taste: 10, typical: 20, full: 30, opens: "09:00", closes: "19:00", hoursVary: true, closedYearly: ["12-29..01-03"],
    crowdNote: "Quiet.",
    tip: "Free. An old merchant family's house and storehouses at the edge of the quarter, restored as a small exhibition of the town's story with a garden and a shop. Open into the evening; last entry 15 minutes before closing.",
    cost: 0, closedWeekdays: [], pairs: ["krs-bikan"], sources: ["kurashiki-tabi.jp/see/see-2288/", "okayama-kanko.jp/spot/detail_10391.html"] }),
];
