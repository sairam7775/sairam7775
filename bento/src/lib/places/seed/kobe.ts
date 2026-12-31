import { draft, type PlaceSeed } from "./types";
import { afterHoliday } from "./holiday-shift";

const c = "kobe";

/** Kobe — 11 drafts: the harbour, the old foreign quarter, the hill behind
 *  it, a sake brewery and Arima's hot springs. Facts from the places' own
 *  pages, Kobe city's, and japan-guide.com. Read December 2026. Positions
 *  from OpenStreetMap (© OpenStreetMap contributors, ODbL), those marked
 *  approximate from the map by eye. Seed values throughout. Walks marked
 *  ESTIMATED are from the map. */
export const kobe: PlaceSeed[] = [
  // Position: the Uroko House, at the top of the quarter. Hours: its
  // group's (uroko-no-ie); some houses open at 9:30. Walk ESTIMATED.
  draft({ id: "kob-kitano", city: c, name: "Kitano Foreign Houses", nameJa: "北野異人館街", category: "district", shelter: "partly", lat: 34.7029, lon: 135.1907,
    station: "sannomiya", walk: 16, tags: ["history", "art"], energy: 0.4, crowd: 0.5, discovery: 0.2, signature: 0.75, physical: 0.5,
    taste: 40, typical: 80, full: 140, opens: "10:00", closes: "17:00", hoursVary: true,
    crowdNote: "Busiest on weekend afternoons; weekday mornings are easy.",
    tip: "Free to walk. Hillside mansions built by the foreign merchants who came when the port opened in 1868. About a dozen open as museums, most charging ¥500 to ¥1,100 each, so pick one or two; some, the Uroko House among them, open at 10:00. Steep lanes and stairs.",
    cost: 0, closedWeekdays: [], pairs: ["kob-ikuta"], sources: ["kobeijinkan.com", "japan-guide.com/e/e3550.html"] }),

  // Position: the ropeway's lower station, where a visit starts and ends.
  // Last ropeway up 16:45 (japan-guide.com, e3563): no visit is shorter
  // than 45 minutes. Closed for checks 31 August to 3 September 2026
  // (walkerplus.com) and in winter 2027: 22 January to 19 February by its
  // own page as Antigravity read it, 23 January to 12 February by
  // walkerplus.com; the longer, kept for every year until the next dates.
  draft({ id: "kob-herb-gardens", city: c, name: "Nunobiki Herb Gardens and Ropeway", nameJa: "神戸布引ハーブ園", category: "garden", shelter: "partly", lat: 34.7045, lon: 135.1938,
    station: "shin-kobe", walk: 6, tags: ["nature"], energy: 0.3, crowd: 0.5, discovery: 0.2, signature: 0.75, physical: 0.3,
    taste: 60, typical: 100, full: 150, opens: "10:00", closes: "17:00", hoursVary: true, closedYearly: ["01-22..02-19", "08-31..09-03"],
    crowdNote: "Busy on sunny weekends and during the Christmas market; weekday mornings are calm.",
    tip: "Adults ¥2,500 with the ropeway both ways, and more in the Christmas season. Ride up over a waterfall for a view across the city to the sea, then stroll down through the gardens to the middle station. The last ropeway up is 15 minutes before the gardens close. Stops in strong wind.",
    cost: 2500, closedWeekdays: [], pairs: ["kob-nunobiki-falls"], sources: ["kobeherb.com", "city.kobe.lg.jp/a53249/892173829405.html", "japan-guide.com/e/e3563.html"] }),

  draft({ id: "kob-nunobiki-falls", city: c, name: "Nunobiki Falls", nameJa: "布引の滝", category: "hike", lat: 34.7092, lon: 135.1939,
    station: "shin-kobe", walk: 18, tags: ["nature"], energy: 0.6, crowd: 0.2, discovery: 0.5, signature: 0.5, physical: 0.6,
    taste: 15, typical: 30, full: 45, skipIf: ["limited_mobility"],
    crowdNote: "Mostly local walkers.",
    tip: "Free. A 43-metre waterfall in the woods, after a 15 to 20 minute climb from behind the bullet train station. The path is steep, with steps.",
    cost: 0, closedWeekdays: [], seasons: ["koyo"], pairs: ["kob-herb-gardens"], sources: ["japan-guide.com/e/e3563.html"] }),

  // Walk ESTIMATED. Hours: walkerplus.com; its own page gives none.
  draft({ id: "kob-ikuta", city: c, name: "Ikuta Shrine", nameJa: "生田神社", category: "shrine", lat: 34.6946, lon: 135.1906,
    station: "sannomiya", walk: 9, tags: ["shrines"], energy: 0.1, crowd: 0.3, discovery: 0.3, signature: 0.45, physical: 0.1,
    taste: 15, typical: 25, full: 40, opens: "07:00", closes: "17:00", hoursVary: true,
    crowdNote: "Calm for a city-centre shrine, except at New Year.",
    tip: "Free. One of Japan's oldest shrines, known for luck in love, with a small wood behind it, in the middle of the shopping streets.",
    cost: 0, closedWeekdays: [], pairs: ["kob-kitano"], sources: ["ikutajinja.or.jp"] }),

  draft({ id: "kob-nankinmachi", city: c, name: "Nankinmachi (Chinatown)", nameJa: "南京町", category: "street", lat: 34.6881, lon: 135.1884,
    station: "motomachi", walk: 5, tags: ["food", "shopping"], energy: 0.3, crowd: 0.7, discovery: 0.1, signature: 0.6, physical: 0.1,
    taste: 20, typical: 45, full: 70, opens: "10:30", closes: "19:00",
    crowdNote: "Packed at weekend lunchtimes, with queues at the best-known bun stalls.",
    tip: "Free to walk. Two lively streets of steamed-bun stalls and Chinese restaurants, a centre of the Chinese community since the port opened. Each shop keeps its own hours.",
    cost: 0, closedWeekdays: [], pairs: ["kob-meriken-park"], sources: ["nankinmachi.or.jp", "japan-guide.com/e/e3551.html"] }),

  draft({ id: "kob-meriken-park", city: c, name: "Meriken Park", nameJa: "メリケンパーク", category: "park", lat: 34.6833, lon: 135.1893,
    station: "motomachi", walk: 10, tags: ["nature", "history"], energy: 0.2, crowd: 0.4, discovery: 0.1, signature: 0.7, physical: 0.1,
    taste: 20, typical: 40, full: 70,
    crowdNote: "Roomy; there is a short queue to pose with the BE KOBE letters.",
    tip: "Free. The harbour front, with the red port tower, the BE KOBE sign and a stretch of quay left broken in memory of the 1995 earthquake. Harbour cruises leave from beside it.",
    cost: 0, closedWeekdays: [], pairs: ["kob-port-tower", "kob-harborland", "kob-nankinmachi"], sources: ["japan-guide.com/e/e3552.html"] }),

  // Walk ESTIMATED. Open at New Year too: the short hours and closing days
  // its page gives are the terrace restaurant's. Last entry 22:30.
  draft({ id: "kob-port-tower", city: c, name: "Kobe Port Tower", nameJa: "神戸ポートタワー", category: "viewpoint", shelter: "indoor", lat: 34.6826, lon: 135.1867,
    station: "motomachi", walk: 14, tags: ["art"], energy: 0.1, crowd: 0.5, discovery: 0.1, signature: 0.65, physical: 0.1,
    taste: 30, typical: 45, full: 75, window: ["after 16:30"], opens: "09:00", closes: "23:00", booking: "recommended",
    crowdNote: "Fills just before sunset; mornings are quiet.",
    tip: "Adults ¥1,000, or ¥1,200 with the open-air roof. The red, hourglass-shaped tower over the harbour, at its best as the city lights come on. Tickets are for a set time, so buy ahead for sunset. Last entry 22:30.",
    cost: 1200, closedWeekdays: [], pairs: ["kob-meriken-park"], sources: ["kobe-port-tower.com", "japan-guide.com/e/e3552.html"] }),

  // Position approximate: Mosaic, on the water. Walk ESTIMATED.
  draft({ id: "kob-harborland", city: c, name: "Kobe Harborland", nameJa: "神戸ハーバーランド", category: "district", shelter: "partly", lat: 34.6795, lon: 135.1845,
    station: "kobe", walk: 9, tags: ["shopping", "food", "nightlife"], energy: 0.2, crowd: 0.5, discovery: 0.2, signature: 0.5, physical: 0.1,
    taste: 30, typical: 70, full: 120, window: ["after 17:00"], opens: "10:00", closes: "20:00",
    crowdNote: "Liveliest on weekend evenings.",
    tip: "Free. Waterfront shops and restaurants facing the lit-up port tower, the best view of it there is. Shops close around 20:00, restaurants later.",
    cost: 0, closedWeekdays: [], pairs: ["kob-meriken-park"], sources: ["japan-guide.com/e/e3553.html"] }),

  // Walk ESTIMATED. Its own page: closed 5 to 18 August 2026 (longer than
  // usual, for building work) and 28 December 2026 to 4 January 2027, kept
  // for every year until the next dates. Last entry 16:00.
  draft({ id: "kob-hakutsuru", city: c, name: "Hakutsuru Sake Brewery Museum", nameJa: "白鶴酒造資料館", category: "museum", lat: 34.7102, lon: 135.2617,
    station: "jr-sumiyoshi", walk: 16, tags: ["food", "history"], energy: 0.2, crowd: 0.3, discovery: 0.5, signature: 0.55, physical: 0.2,
    taste: 30, typical: 45, full: 70, opens: "09:30", closes: "16:30", closedYearly: ["08-05..08-18", "12-28..01-04"],
    crowdNote: "Usually easy; a tour bus now and then.",
    tip: "Free. How sake was made by hand, told with life-size models in an old wooden brewery, with a tasting at the end for those aged 20 and over. Last entry 16:00.",
    cost: 0, closedWeekdays: [], sources: ["hakutsuru.co.jp/community/shiryo/", "japan-guide.com/e/e3556.html"] }),

  // Closed 28 December 2026 to 4 January 2027 (its own page), kept for
  // every year until the next dates. Last entry 16:30, an hour before closing.
  draft({ id: "kob-earthquake-museum", city: c, name: "Kobe Earthquake Memorial Museum", nameJa: "人と防災未来センター", category: "museum", lat: 34.6983, lon: 135.2154,
    station: "nada", walk: 12, tags: ["history"], energy: 0.2, crowd: 0.3, discovery: 0.4, signature: 0.55, physical: 0.2,
    taste: 60, typical: 90, full: 130, opens: "09:30", closes: "17:30", closedYearly: ["12-28..01-04"],
    crowdNote: "School groups on weekday mornings; quieter after lunch.",
    tip: "Adults ¥650. The 1995 earthquake that destroyed much of the city, told by people who lived through it, and what to do in the next one. The opening film is loud and realistic, and may upset some children. Last entry 16:30. Closed on Mondays (the next weekday when Monday is a holiday).",
    cost: 650, closedWeekdays: [1], closedDates: afterHoliday([1]), sources: ["dri.ne.jp", "japan-guide.com/e/e3555.html"] }),

  // Hours and closing days: the main public bath, Kin no Yu, whose closing
  // Tuesdays are the second and fourth: kept closed every Tuesday, and the
  // tip says when. Walk ESTIMATED.
  draft({ id: "kob-arima", city: c, name: "Arima Onsen", nameJa: "有馬温泉", category: "onsen", shelter: "partly", lat: 34.7972, lon: 135.2478,
    station: "arima-onsen", walk: 5, tags: ["onsen", "history"], energy: 0.2, crowd: 0.6, discovery: 0.2, signature: 0.7, physical: 0.3,
    taste: 60, typical: 120, full: 200, opens: "08:00", closes: "22:00", closedWeekdays: [2], closedYearly: ["01-01"],
    crowdNote: "Busy on weekends and holidays; weekday mornings are calmest.",
    tip: "One of Japan's oldest hot-spring towns, in the hills behind Kobe, known for rust-coloured \"gold\" water. The main public bath, Kin no Yu, charges ¥800 (less on weekdays) and closes on the second and fourth Tuesday of the month; last entry 21:30. There is a free foot bath outside. You bathe without a swimsuit.",
    cost: 800, sources: ["arimaspa-kingin.jp", "japan-guide.com/e/e3558.html"] }),
];
