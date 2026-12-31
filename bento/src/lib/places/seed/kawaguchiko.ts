import { draft, type PlaceSeed } from "./types";

const c = "kawaguchiko";

/** Kawaguchiko, for Mount Fuji — 10 drafts: the lake, the pagoda and
 *  shrine in Fujiyoshida, and Lake Saiko to the west. Facts from the
 *  places' own pages, the operators' or Yamanashi's tourism site, with
 *  japan-guide.com where those say nothing. Read December 2026. Positions
 *  from Wikidata or OpenStreetMap (© OpenStreetMap contributors, ODbL).
 *  Seed values throughout. The "estimated" walks are from the distance on
 *  the map: no source gives one. */
export const kawaguchiko: PlaceSeed[] = [
  draft({ id: "kwg-oishi-park", city: c, name: "Oishi Park", nameJa: "大石公園", category: "park", lat: 35.5233, lon: 138.7465,
    station: "oishi-park", walk: 2, tags: ["nature"], energy: 0.2, crowd: 0.7, discovery: 0.15, signature: 0.85, physical: 0.1,
    taste: 20, typical: 45, full: 75, window: ["before 10:00"],
    crowdNote: "Busy through the middle of the day, above all when the lavender is out; early morning is calm, and the likeliest time to see the mountain.",
    tip: "Free. Flower beds along the lake with Mount Fuji across the water. Cloud often hides the mountain by midday, most of all in summer; before 9:00 is usually clearest. The last stop of the red sightseeing bus.",
    cost: 0, closedWeekdays: [], pairs: ["kwg-kubota-museum", "kwg-music-forest"], sources: ["fkchannel.jp/naturelivingcenter/", "japan-guide.com/e/e6906.html"] }),

  // The official railway page says 30 minutes on foot to the pagoda; the
  // prefecture's says 10–15 to the shrine, then 15–20 up.
  draft({ id: "kwg-chureito", city: c, name: "Chureito Pagoda", nameJa: "新倉山浅間公園・忠霊塔", category: "viewpoint", lat: 35.5013, lon: 138.8014,
    station: "shimoyoshida", walk: 30, tags: ["nature", "shrines"], energy: 0.6, crowd: 0.9, discovery: 0.05, signature: 0.95, physical: 0.6,
    taste: 20, typical: 45, full: 75, window: ["before 9:00"],
    crowdNote: "Packed in cherry blossom and autumn leaves, when the viewing deck has long queues. Come early; it is open all hours.",
    worthIf: ["you want the picture of the red pagoda with Mount Fuji behind it"], skipIf: ["limited_mobility"],
    tip: "Free and always open. From Arakura Sengen Shrine it is 398 steps up to the viewing deck, or a gentler slope of 15–20 minutes. People live along the way from the station, so keep to the signed path and keep quiet.",
    cost: 0, closedWeekdays: [], seasons: ["sakura", "koyo"], pairs: ["kwg-kitaguchi-sengen"], sources: ["yamanashi-kankou.jp/kankou/spot/p1_4919.html", "fujikyu-railway.jp/sightseeing/chureito_pagoda.php", "japan-guide.com/e/e6917.html"] }),

  // Closed 7 to 17 December 2026 for checks (its own page), kept for every
  // year until the next dates.
  draft({ id: "kwg-panoramic-ropeway", city: c, name: "Mt. Fuji Panoramic Ropeway", nameJa: "富士山パノラマロープウェイ", category: "viewpoint", shelter: "partly", lat: 35.5038, lon: 138.7744,
    station: "kawaguchiko-ropeway", walk: 3, tags: ["nature"], energy: 0.3, crowd: 0.7, discovery: 0.15, signature: 0.7, physical: 0.3,
    taste: 40, typical: 60, full: 90, opens: "09:30", closes: "16:40", hoursVary: true, closedYearly: ["12-07..12-17"],
    crowdNote: "Queues build from late morning on clear days; the first hour is the shortest wait.",
    tip: "Adults ¥1,200 return, ¥800 one way. Three minutes up to a 1,075 m deck over the lake and Mount Fuji. From December to February the last ride up is 16:20; it runs longer the rest of the year. It stops in strong wind, and closes for some days each December for maintenance, so check its site.",
    cost: 1200, closedWeekdays: [], pairs: ["kwg-lake-cruise"], sources: ["mtfujiropeway.jp", "mtfujiropeway.jp/faq/", "mtfujiropeway.jp/guide/"] }),

  // Winter sailings every 30 minutes, 9:30 to 15:30; closes = the last one
  // back, about 20 minutes later. The pier is by the ropeway's stop: the
  // walk is ESTIMATED, the position that of the Funatsuhama bus stop.
  draft({ id: "kwg-lake-cruise", city: c, name: "Lake Kawaguchi sightseeing boat (Appare)", nameJa: "河口湖遊覧船 天晴", category: "nature", shelter: "partly", lat: 35.5037, lon: 138.7683,
    station: "kawaguchiko-ropeway", walk: 5, tags: ["nature"], energy: 0.1, crowd: 0.5, discovery: 0.2, signature: 0.5, physical: 0.1,
    taste: 25, typical: 35, full: 45, opens: "09:30", closes: "15:50", hoursVary: true,
    crowdNote: "Boats leave every half hour, so waits are short outside holidays.",
    tip: "Adults ¥1,000; no booking. A boat styled as a samurai warship, with the best view of Mount Fuji from the upper deck. In winter boats leave from 9:30 to 15:30, and for longer the rest of the year. Stops in strong wind. The pier is a 10-minute walk from Kawaguchiko Station.",
    cost: 1000, closedWeekdays: [], pairs: ["kwg-panoramic-ropeway"], sources: ["fujigokokisen.jp/contents/appare/price.php", "fujigokokisen.jp/contents/appare/"] }),

  // Closing days from the museum's calendar for December 2026 to November
  // 2027: every Tuesday but a few in spring and November, most Wednesdays
  // from June to September, and Tuesday to Friday through much of winter.
  // Those winter Thursdays and Fridays aren't blocked (no field says "this
  // weekday, these months"): the tip sends the traveller to the calendar.
  draft({ id: "kwg-kubota-museum", city: c, name: "Itchiku Kubota Art Museum", nameJa: "久保田一竹美術館", category: "museum", lat: 35.5273, lon: 138.7598,
    station: "kubota-museum", walk: 5, tags: ["art", "nature"], energy: 0.3, crowd: 0.3, discovery: 0.5, signature: 0.6, physical: 0.3,
    taste: 45, typical: 75, full: 120, opens: "10:00", closes: "16:30", hoursVary: true,
    crowdNote: "Quiet for most of the year; a little busier in the autumn leaves.",
    tip: "Adults ¥1,500. Silk kimono that together form one landscape, in a hall of old timbers above a wooded garden. Last entry 30 minutes before closing; open half an hour longer from April to November. Closed most Tuesdays and many Wednesdays, and from Tuesday to Friday through much of the winter: check its calendar before you go.",
    cost: 1500, closedWeekdays: [2, 3], seasons: ["koyo"], pairs: ["kwg-music-forest", "kwg-oishi-park"], sources: ["itchiku-museum.com/museum/access.html"] }),

  // Tuesdays and Wednesdays from its own March 2027 calendar, and jalan.net
  // ("as a rule"). The same calendar closes 1–10 March: kept as yearly, since
  // it is the only year read and turning up to a shut gate is the worse miss.
  draft({ id: "kwg-music-forest", city: c, name: "Kawaguchiko Music Forest Museum", nameJa: "河口湖音楽と森の美術館", category: "museum", shelter: "partly", lat: 35.5222, lon: 138.7686,
    station: "kawaguchiko-music-forest", walk: 2, tags: ["art"], energy: 0.2, crowd: 0.4, discovery: 0.3, signature: 0.4, physical: 0.2,
    taste: 45, typical: 90, full: 150, opens: "10:00", closes: "17:30", hoursVary: true,
    crowdNote: "Comfortable on weekdays; tour groups come around the middle of the day.",
    tip: "Adults ¥1,800 on weekdays, ¥2,100 at weekends and on public holidays, and ¥2,300 on the busiest days. Antique music boxes and mechanical organs, played through the day, in a European-style garden facing Mount Fuji. Last entry 17:00. Usually closed on Tuesdays and Wednesdays, with some longer breaks: check its calendar.",
    cost: 1800, closedWeekdays: [2, 3], closedYearly: ["03-01..03-10"], pairs: ["kwg-kubota-museum"], sources: ["kawaguchikomusicforest.jp/info/", "kawaguchikomusicforest.jp/price/"] }),

  draft({ id: "kwg-kitaguchi-sengen", city: c, name: "Kitaguchi Hongu Fuji Sengen Shrine", nameJa: "北口本宮冨士浅間神社", category: "shrine", lat: 35.4710, lon: 138.7927,
    station: "fujisan", walk: 25, tags: ["shrines", "history", "nature"], energy: 0.4, crowd: 0.3, discovery: 0.5, signature: 0.6, physical: 0.3,
    taste: 20, typical: 40, full: 60,
    crowdNote: "Calm and shady on most days; busy for the fire festival in late August.",
    tip: "Free. An avenue of tall cedars and stone lanterns leads to the shrine where pilgrims began the climb up Mount Fuji. About 25 minutes' gentle uphill walk from Fujisan Station.",
    cost: 0, closedWeekdays: [], pairs: ["kwg-chureito"], sources: ["sengenjinja.jp"] }),

  draft({ id: "kwg-iyashi-no-sato", city: c, name: "Saiko Iyashi no Sato Nenba", nameJa: "西湖いやしの里根場", category: "museum", shelter: "partly", lat: 35.5050, lon: 138.6615,
    station: "iyashi-no-sato", walk: 2, tags: ["history", "nature"], energy: 0.3, crowd: 0.4, discovery: 0.4, signature: 0.6, physical: 0.3,
    taste: 40, typical: 75, full: 120, opens: "09:30", closes: "16:30", hoursVary: true,
    crowdNote: "Tour coaches around midday; quiet first thing and in the last hour.",
    tip: "Adults ¥500. A rebuilt village of thatched farmhouses facing Mount Fuji, with craft workshops, small museums and noodle shops. Last entry 30 minutes before closing; open an hour longer from March to November. The green sightseeing bus from Kawaguchiko Station comes every half hour.",
    cost: 500, closedWeekdays: [], seasons: ["koyo"], pairs: ["kwg-wind-cave"], sources: ["saikoiyashinosatonenba.jp/price/"] }),

  // Shortest hours: 16–28 February, 9:00 to 16:00. The walk is ESTIMATED.
  draft({ id: "kwg-wind-cave", city: c, name: "Fugaku Wind Cave", nameJa: "富岳風穴", category: "nature", shelter: "partly", lat: 35.4778, lon: 138.6578,
    station: "fugaku-wind-cave", walk: 4, tags: ["nature"], energy: 0.3, crowd: 0.4, discovery: 0.4, signature: 0.45, physical: 0.4,
    taste: 20, typical: 35, full: 60, opens: "09:00", closes: "16:00", hoursVary: true,
    crowdNote: "Short queues on summer afternoons, when everyone wants the cold; otherwise easy.",
    skipIf: ["limited_mobility"],
    tip: "Adults ¥350. A 201 m lava tube in the Aokigahara forest, about 3°C all year with ice that lasts through summer: take a jacket and good shoes. The walk round takes 15 minutes. Open later outside the second half of February.",
    cost: 350, closedWeekdays: [], pairs: ["kwg-iyashi-no-sato"], sources: ["mtfuji-cave.com", "mtfuji-cave.com/contents/wind_cave/"] }),

  // Its monthly calendars for December 2026 to March 2027: closed on some
  // Wednesdays and Thursdays (six in January, one each in December and
  // February); the shortest day is 10:00 to 17:00. The walk is ESTIMATED.
  draft({ id: "kwg-fuji-q", city: c, name: "Fuji-Q Highland", nameJa: "富士急ハイランド", category: "park", lat: 35.4871, lon: 138.7800,
    station: "fuji-q-highland", walk: 3, tags: ["popculture"], energy: 0.7, crowd: 0.7, discovery: 0.2, signature: 0.5, physical: 0.5,
    taste: 120, typical: 300, full: 480, opens: "10:00", closes: "17:00", hoursVary: true,
    crowdNote: "Long waits for the big coasters at weekends and in school holidays; a weekday is far easier.",
    worthIf: ["you love roller coasters"], skipIf: ["limited_mobility"],
    tip: "Walking in is free with a ticket from the gate or online; a one-day ride pass is ¥6,000–7,900 depending on the day. Famous for record-setting roller coasters. It closes on some Wednesdays and Thursdays in winter, hours change by the day, and coasters stop in wind or rain, so check its site.",
    cost: 6000, closedWeekdays: [], sources: ["fujiq.jp/ticket/", "fujiq.jp/schedule/"] }),
];
