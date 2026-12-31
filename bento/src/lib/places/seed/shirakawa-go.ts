import { draft, type PlaceSeed } from "./types";

const c = "shirakawa-go";

/** Shirakawa-go — 10 drafts, all in Ogimachi, the thatched-farmhouse
 *  village. Facts from the open-air museum's own pages, the village's and
 *  Gifu's tourism sites, and japan-guide.com. Read December 2026. Positions
 *  from OpenStreetMap (© OpenStreetMap contributors, ODbL). Seed values
 *  throughout. Walks are from the bus terminal, ESTIMATED from the map.
 *
 *  A place's closing weekdays hold all year, so where a place closes on a
 *  day for part of the year or on some weeks, the day is kept closed (the
 *  planner never sends anyone to a locked door) and the tip says when.
 *
 *  The village's own rule: day visitors from 8:00 to 17:00, as people live
 *  there (shirakawa-going.jp). So its outdoor places carry those hours. The
 *  viewpoint is two lookouts side by side: the public one "closes in
 *  winter" (kankou-gifu.jp, no dates), the private one is open all year
 *  from 9:30 to 15:30 (shiroten.jp, whose calendar closes most Wednesdays).
 *  Its hours are the private one's; on a winter Wednesday both may be shut,
 *  which nothing here can hold, so the tip says so. */
export const shirakawaGo: PlaceSeed[] = [
  draft({ id: "sgo-ogimachi", city: c, name: "Ogimachi Village", nameJa: "荻町合掌造り集落", category: "district", lat: 36.2574, lon: 136.9068,
    station: "shirakawa-go", walk: 5, tags: ["history", "nature"], energy: 0.4, crowd: 0.8, discovery: 0.05, signature: 0.95, physical: 0.3,
    taste: 60, typical: 120, full: 180, window: ["before 10:00"], opens: "08:00", closes: "17:00",
    crowdNote: "Tour buses fill the main street from late morning to mid-afternoon; the side lanes by the rice fields stay calmer.",
    tip: "Free to walk. Dozens of steep thatched farmhouses, some over 250 years old, with families still living in them. Day visitors are welcome from 8:00 to 17:00. Keep to the paths, never smoke or light anything outdoors (thatch burns), and take your rubbish with you. In winter, wear shoes that grip on ice. On the few winter light-up evenings, entry is by advance booking only.",
    cost: 0, closedWeekdays: [], seasons: ["koyo"], pairs: ["sgo-viewpoint", "sgo-deai-bridge"], sources: ["shirakawa-going.jp", "shirakawa-go.gr.jp/highlights/", "japan-guide.com/e/e5951.html"] }),

  draft({ id: "sgo-viewpoint", city: c, name: "Shiroyama Viewpoint", nameJa: "荻町城跡展望台", category: "viewpoint", lat: 36.263, lon: 136.908,
    station: "shirakawa-go", walk: 20, tags: ["nature"], energy: 0.4, crowd: 0.7, discovery: 0.1, signature: 0.9, physical: 0.5,
    taste: 15, typical: 30, full: 45, window: ["before 10:00"], opens: "09:30", closes: "15:30", hoursVary: true,
    crowdNote: "Everyone comes up for the same photo; first thing in the morning has the most room.",
    tip: "Free. The view down over the whole village. Two lookouts stand side by side: a public one, which closes in winter, and a private one that opens all year but shuts on most Wednesdays. Walk up in about 20 minutes, or take the shuttle bus from near Wada House (¥300 each way, cash only; it runs until mid-afternoon, with a break at noon). In snow, the bus may be the only way up.",
    cost: 0, closedWeekdays: [], seasons: ["koyo"], pairs: ["sgo-ogimachi", "sgo-wada"], sources: ["shirakawa-go.gr.jp/faq/5/", "shirakawa-going.jp", "shiroten.jp/observatory/", "kankou-gifu.jp/spot/detail_4861.html", "japan-guide.com/e/e5951.html"] }),

  // Thursdays from December to March only; see the top of the file.
  // The day before a holiday Thursday, December to March: 2027's dates.
  draft({ id: "sgo-minkaen", city: c, name: "Gassho-zukuri Minkaen Open-Air Museum", nameJa: "野外博物館 合掌造り民家園", category: "museum", shelter: "partly", lat: 36.255, lon: 136.9011,
    station: "shirakawa-go", walk: 15, tags: ["history"], energy: 0.3, crowd: 0.4, discovery: 0.3, signature: 0.7, physical: 0.3,
    taste: 30, typical: 60, full: 90, opens: "09:00", closes: "16:00", hoursVary: true,
    crowdNote: "Across the river, so quieter than the village.",
    tip: "Adults ¥800. A quiet museum of thatched farmhouses and other old buildings, moved here to save them; some are open right up to the attic, which means stairs. Last entry 20 minutes before closing; open a little longer from March to November. Closed on Thursdays from December to March (Wednesday instead when Thursday is a holiday), and sometimes after heavy snow.",
    cost: 800, closedWeekdays: [4], closedDates: ["2027-02-10"], pairs: ["sgo-deai-bridge"], sources: ["shirakawago-minkaen.jp/guideline"] }),

  draft({ id: "sgo-wada", city: c, name: "Wada House", nameJa: "和田家", category: "museum", lat: 36.2599, lon: 136.9076,
    station: "shirakawa-go", walk: 5, tags: ["history"], energy: 0.2, crowd: 0.5, discovery: 0.2, signature: 0.7, physical: 0.3,
    taste: 20, typical: 30, full: 45, opens: "09:00", closes: "17:00",
    crowdNote: "The best-known house, so it queues a little around midday.",
    tip: "Adults ¥400. The largest farmhouse in the village, once the headman's, and the family still lives in part of it. The upper floor is up a flight of stairs. If you only go inside one farmhouse, make it this one. Closes on irregular days.",
    cost: 400, closedWeekdays: [], pairs: ["sgo-viewpoint"], sources: ["kankou-gifu.jp/spot/detail_3068.html", "japan-guide.com/e/e5951.html"] }),

  draft({ id: "sgo-kanda", city: c, name: "Kanda House", nameJa: "神田家", category: "museum", lat: 36.2578, lon: 136.9071,
    station: "shirakawa-go", walk: 8, tags: ["history"], energy: 0.2, crowd: 0.4, discovery: 0.4, signature: 0.5, physical: 0.3,
    taste: 20, typical: 30, full: 45, opens: "10:00", closes: "16:00",
    crowdNote: "Quieter than Wada House.",
    tip: "Adults ¥400. One of the best-kept farmhouses, with views over the neighbours' roofs from the top floor, up the stairs. Closed on Wednesdays, unless it's a holiday.",
    cost: 400, closedWeekdays: [3], sources: ["japan-guide.com/e/e5951.html"] }),

  draft({ id: "sgo-nagase", city: c, name: "Nagase House", nameJa: "長瀬家", category: "museum", lat: 36.2573, lon: 136.9077,
    station: "shirakawa-go", walk: 9, tags: ["history"], energy: 0.2, crowd: 0.4, discovery: 0.4, signature: 0.45, physical: 0.3,
    taste: 20, typical: 30, full: 45, opens: "09:00", closes: "16:00",
    crowdNote: "Usually easy to walk straight in.",
    tip: "Adults ¥400. A doctor's farmhouse, with old medical tools below and silk-farming tools up the stairs in the attic. Closes on irregular days.",
    cost: 400, closedWeekdays: [], sources: ["japan-guide.com/e/e5951.html"] }),

  draft({ id: "sgo-myozenji", city: c, name: "Myozenji Temple and House", nameJa: "明善寺郷土館", category: "temple", shelter: "indoor", lat: 36.2561, lon: 136.9066,
    station: "shirakawa-go", walk: 10, tags: ["shrines", "history"], energy: 0.2, crowd: 0.3, discovery: 0.5, signature: 0.5, physical: 0.2,
    taste: 15, typical: 30, full: 45, opens: "09:00", closes: "16:00", hoursVary: true,
    crowdNote: "Usually quieter than the farmhouses.",
    tip: "Adults ¥400 for the temple and the priest's house together. A rare temple with a thatched hall and bell gate. Open a little longer from April to November; closes on irregular days.",
    cost: 400, closedWeekdays: [], pairs: ["sgo-hachiman"], sources: ["japan-guide.com/e/e5951.html", "shirakawa-go.gr.jp/active/"] }),

  draft({ id: "sgo-hachiman", city: c, name: "Shirakawa Hachiman Shrine", nameJa: "白川八幡神社", category: "shrine", lat: 36.2549, lon: 136.9057,
    station: "shirakawa-go", walk: 12, tags: ["shrines", "nature"], energy: 0.1, crowd: 0.2, discovery: 0.6, signature: 0.4, physical: 0.2,
    taste: 10, typical: 20, full: 30, opens: "08:00", closes: "17:00",
    crowdNote: "Peaceful, at the quiet southern end of the village, except during the October festival.",
    tip: "Free. The village shrine, under tall cedars. At its harvest festival in mid-October, visitors share a cloudy rice wine made for the gods.",
    cost: 0, closedWeekdays: [], pairs: ["sgo-myozenji"], sources: ["kankou-gifu.jp/spot/detail_8359.html"] }),

  draft({ id: "sgo-deai-bridge", city: c, name: "Deai Suspension Bridge", nameJa: "であい橋", category: "viewpoint", lat: 36.2565, lon: 136.9038,
    station: "shirakawa-go", walk: 10, tags: ["nature"], energy: 0.1, crowd: 0.6, discovery: 0.1, signature: 0.5, physical: 0.2,
    taste: 5, typical: 15, full: 20, opens: "08:00", closes: "17:00",
    crowdNote: "Fills when a tour group crosses from the car park.",
    tip: "Free. A footbridge over the green Sho River, between the village and the open-air museum. It sways a little.",
    cost: 0, closedWeekdays: [], pairs: ["sgo-ogimachi", "sgo-minkaen"], sources: ["kankou-gifu.jp/spot/detail_1206.html"] }),

  // Thursdays, and the 2nd and 4th Wednesdays; on Fridays from 15:00. See
  // the top of the file. It shuts at 21:00; 20:00 is the last entry.
  draft({ id: "sgo-yu", city: c, name: "Shirakawa-go no Yu", nameJa: "白川郷の湯", category: "onsen", lat: 36.2616, lon: 136.9066,
    station: "shirakawa-go", walk: 2, tags: ["onsen"], energy: 0, crowd: 0.4, discovery: 0.4, signature: 0.4, physical: 0.1,
    taste: 30, typical: 60, full: 90, opens: "15:00", closes: "20:00", hoursVary: true,
    crowdNote: "Busiest late in the afternoon, before the last buses.",
    tip: "Adults ¥900. A hot-spring bath by the bus terminal, with an open-air pool over the river. Last entry 20:00, an hour before it closes. Closed on Thursdays and on the second and fourth Wednesday of the month; opens in the morning on other days except Friday.",
    cost: 900, closedWeekdays: [3, 4], sources: ["shirakawa-go.gr.jp/active/3/", "shirakawagou-onsen.jp/hotsprings.html"] }),
];
