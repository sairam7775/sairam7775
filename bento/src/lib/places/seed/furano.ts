import { draft, type PlaceSeed } from "./types";

const c = "furano";

/** Furano's drafted places, read on 23 December 2026 from the pages their
 *  comments name. Stays at stub coverage until eight are verified.
 *  Positions from Wikidata, else APPROXIMATE. */
export const furano: PlaceSeed[] = [
  // 10:00–18:00 (19:00 from 20 June to 31 August); closed 9–13 November and
  // 31 December – 1 January in FY2026; seven minutes from JR Furano
  // (marche.furano.jp/?page_id=1289).
  draft({ id: "fur-marche", city: c, name: "Furano Marche", nameJa: "フラノマルシェ", category: "market", shelter: "indoor", lat: 43.3422, lon: 142.3869,
    station: "furano", walk: 7, tags: ["food", "shopping"], energy: 0.2, crowd: 0.5, discovery: 0.2, signature: 0.5, physical: 0.1,
    taste: 20, typical: 40, full: 60, opens: "10:00", closes: "18:00", hoursVary: true,
    closedDates: ["2026-12-31", "2027-01-01"],
    crowdNote: "Busiest at lunchtime and in the lavender season.",
    tip: "Free to go in. Furano's food and sweets under one roof by the town centre: cheese, melon, wine and local produce.",
    cost: 0, pairs: [], sources: ["marche.furano.jp/?page_id=1289"] }),

  // Opening hours 10:00–16:00 in winter (farm-tomita.co.jp/en/, its winter
  // garden page); longer in summer, so stored as winter's. JR's FAQ: Naka-
  // Furano is 25 minutes' walk, and Lavender-Farm Station, closer, opens
  // only from June to September.
  draft({ id: "fur-farm-tomita", city: c, name: "Farm Tomita", nameJa: "ファーム富田", category: "garden", lat: 43.4189, lon: 142.4266,
    station: "naka-furano", walk: 25, tags: ["nature"], energy: 0.3, crowd: 0.7, discovery: 0.1, signature: 0.8, physical: 0.2,
    taste: 30, typical: 60, full: 90, opens: "10:00", closes: "16:00", hoursVary: true,
    crowdNote: "Very busy in July, when the lavender is out; quiet in winter.",
    tip: "Free to go in. The lavender farm that made Furano's name, at its best in mid-July. In winter a greenhouse of flowers stays open. From June to September, Lavender-Farm Station is a short walk; at other times walk 25 minutes from Naka-Furano.",
    cost: 0, pairs: [], sources: ["farm-tomita.co.jp/en/", "farm-tomita.co.jp/en/winter/", "jrhokkaido.co.jp/global/english/faq/faq09.html"] }),

  // Free; shops 11:00–19:45 in summer, 12:00–20:45 in winter, some closing on
  // days of their own; two minutes from Shin Furano Prince Hotel
  // (princehotels.co.jp/shinfurano/facility/ningle_terrace/). Stored as the
  // shortest: 12:00 to 19:45. No evening window: the last regular bus back
  // leaves at 15:55, so the lights after dark need the winter buses or a
  // taxi (the tip says so).
  draft({ id: "fur-ningle-terrace", city: c, name: "Ningle Terrace", nameJa: "ニングルテラス", category: "shopping", shelter: "outdoor", lat: 43.3292, lon: 142.3497,
    station: "shin-furano-prince-bus", walk: 2, tags: ["shopping", "nature"], energy: 0.2, crowd: 0.4, discovery: 0.3, signature: 0.6, physical: 0.1,
    taste: 20, typical: 40, full: 60, opens: "12:00", closes: "19:45", hoursVary: true,
    crowdNote: "Busiest after dark, when the cabins are lit.",
    tip: "Free. Fifteen log cabins of craft shops on a boardwalk in the woods, prettiest once the lights come on. Some shops close on days of their own, and it can close in bad weather. The last regular bus back to Furano Station leaves at 15:55; to stay for the lights in winter, check the winter shuttle's dated timetable (it doesn't run from 31 December to 2 January), or take a taxi.",
    cost: 0, pairs: [], sources: ["princehotels.co.jp/shinfurano/facility/ningle_terrace/", "furanobus.jp/rosen/"] }),

  // Read 25 December 2026 (furano-cheese.jp and its access page): 09:00–17:00
  // from April to October, to 16:00 from November to March, stored as
  // winter's; free. Closed 31 December – 3 January, every Monday in January
  // and February (2027's dates), and for maintenance in the second week of
  // November (10–12 in 2026). 3.4 km from Furano Station, nine minutes by
  // car or 25 by bicycle. No station: Furano Bus's Goryo Line runs three
  // times a day, at awkward times (14:55 out, 16:35 back is the best). Position from OpenStreetMap.
  draft({ id: "fur-cheese-factory", city: c, name: "Furano Cheese Factory", nameJa: "富良野チーズ工房", category: "food", lat: 43.3207, lon: 142.3772,
    station: null, walk: null, tags: ["food"], energy: 0.2, crowd: 0.4, discovery: 0.3, signature: 0.5, physical: 0.1,
    taste: 30, typical: 60, full: 90, opens: "09:00", closes: "16:00", hoursVary: true, closedYearly: ["12-31..01-03"],
    closedDates: ["2027-01-04", "2027-01-11", "2027-01-18", "2027-01-25", "2027-02-01", "2027-02-08", "2027-02-15", "2027-02-22"],
    crowdNote: "Our guess: busiest at lunchtime in summer.",
    tip: "Free to go in. A cheese works with a pizza kitchen and hands-on workshops. It stays open an hour later from April to October, closes on Mondays in January and February, and shuts for a few days of maintenance around the second week of November. Take a taxi from Furano Station, about 9 minutes, or a bicycle, about 25; only three buses a day run nearby, at awkward times.",
    cost: 0, pairs: [], sources: ["furano-cheese.jp", "furano-cheese.jp/html/access.html", "furanobus.jp/rosen/"] }),
];
