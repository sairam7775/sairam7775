import { draft, type PlaceSeed } from "./types";

const c = "toyama-city";

/** Toyama — 8 drafts: the glass museum, the canal park and the art museum
 *  beside it, the castle, the old medicine shop, and three in Iwase, the
 *  old port at the end of the tram.
 *  Facts from each place's own pages or the city's, read 27 December 2026.
 *  Positions from OpenStreetMap. Walks from the operators where given,
 *  otherwise ESTIMATED from the map; visit lengths ours unless a page gives
 *  one.
 *  Left out: the mountain sights of the Tateyama Kurobe Alpine Route, until
 *  its 2027 timetable is published; the canal boats, the Mori house, the
 *  City Hall tower, Gokayama and the Kurobe Gorge Railway. */
export const toyama: PlaceSeed[] = [
  // ¥200 for the permanent collection, special exhibitions extra. 9:30 to
  // 18:00, last entry 17:30; the first and third Wednesdays and New Year
  // (toyama-glass-art-museum.jp/visitor/). The dates to March 2027 are its
  // own calendar's (a PDF on the same site); after that they are worked out
  // from the rule, a week later when the Wednesday is a holiday, as the
  // calendar did in May 2026. Its exhibition page names 12 May 2027 as shut
  // and 5 May and 2 June as open. A minute's walk
  // from Nishicho, by its own page.
  draft({ id: "tym-glass-museum", city: c, name: "Toyama Glass Art Museum", nameJa: "富山市ガラス美術館", category: "museum", lat: 36.6883, lon: 137.2149,
    station: "toyama-nishicho", walk: 1, tags: ["art", "history"], energy: 0.2, crowd: 0.4, discovery: 0.5, signature: 0.9, physical: 0.2,
    taste: 30, typical: 75, full: 120, opens: "09:30", closes: "18:00", window: ["late_morning", "afternoon"],
    crowdNote: "Our guess: busiest on weekend afternoons.",
    tip: "¥200 for the permanent collection; special exhibitions cost extra. Kengo Kuma's building of cedar, glass and stone is half the visit, and the top floor holds a room of glass by Dale Chihuly. The city library shares the building. Last entry 17:30. Closed on the first and third Wednesdays, with exceptions (it says it opens on 5 May and 2 June 2027 and shuts on 12 May), and from 29 December to 3 January. A gallery closes now and then while the exhibition changes, so check its calendar.",
    cost: 200, closedYearly: ["12-29..01-03"], closedDates: ["2027-01-06", "2027-01-20", "2027-02-03", "2027-02-17", "2027-03-03", "2027-03-17", "2027-04-07", "2027-04-21", "2027-05-12", "2027-05-19", "2027-06-16", "2027-07-07", "2027-07-21", "2027-08-04", "2027-08-18", "2027-09-01", "2027-09-15", "2027-10-06", "2027-10-20", "2027-11-10", "2027-11-17", "2027-12-01", "2027-12-15"],
    pairs: ["tym-ikedaya", "tym-castle"], sources: ["toyama-glass-art-museum.jp/visitor/", "toyama-glass-art-museum.jp/cms/wp-content/uploads/aca50f59c08f26bad0014178e412e75b.pdf", "toyama-glass-art-museum.jp/en/exhibition/garden-of-reverie/"] }),

  // Free, always open; 9 minutes from the station (kansui-park.jp/access/).
  // Its tower 9:00 to 21:30 (news-1472). The Alpine Route's 2027 dates are
  // its operator's plan (alpen-route.com/_wp/information/154483).
  draft({ id: "tym-kansui-park", city: c, name: "Fugan Canal Kansui Park", nameJa: "富岩運河環水公園", category: "park", lat: 36.7097, lon: 137.2126,
    station: "toyama", walk: 9, tags: ["nature"], energy: 0.3, crowd: 0.4, discovery: 0.3, signature: 0.7, physical: 0.2,
    taste: 25, typical: 45, full: 75, window: ["morning", "late_afternoon"],
    crowdNote: "Our guess: busiest on warm weekends.",
    tip: "Free. A wide canal basin north of the station, with a bridge between two small towers you can climb (usually 9:00 to 21:30, shorter at New Year). On a clear day the Tateyama mountains stand behind the city. Going up them is a day of its own: in 2027 the Tateyama Kurobe Alpine Route plans to run from 15 April to 30 November, and it is shut in winter.",
    cost: 0, pairs: ["tym-art-museum"], sources: ["kansui-park.jp/access/", "kansui-park.jp/news/news-1472/", "alpen-route.com/_wp/information/154483"] }),

  // ¥350 for the collection. 9:30 to 18:00, last entry 17:30. Closed on
  // Wednesdays except holidays, the day after a holiday, and New Year
  // (tad-toyama.jp/visit); 1 to 8 January 2027 with maintenance (its home
  // page). The days after 2027's holidays are worked out from that rule.
  draft({ id: "tym-art-museum", city: c, name: "Toyama Prefectural Museum of Art and Design", nameJa: "富山県美術館", category: "museum", lat: 36.7107, lon: 137.2109,
    station: "toyama", walk: 15, tags: ["art"], energy: 0.2, crowd: 0.3, discovery: 0.4, signature: 0.6, physical: 0.2,
    taste: 30, typical: 75, full: 120, opens: "09:30", closes: "18:00", window: ["late_morning", "afternoon"],
    crowdNote: "Our guess: quiet on weekdays; families fill the roof garden on fine weekends.",
    tip: "¥350 for the collection; special exhibitions cost extra. Modern art, posters and chairs beside Kansui Park, with a free roof garden to play in that is shut from 1 December to 15 March. Last entry 17:30. Closed on Wednesdays unless it is a holiday, on the day after a holiday, and over New Year (in 2027 until 8 January).",
    cost: 350, closedWeekdays: [3], closedYearly: ["12-29..01-03"], closedDates: ["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07", "2027-01-08", "2027-01-12", "2027-02-12", "2027-02-24", "2027-03-23", "2027-04-30", "2027-05-06", "2027-07-20", "2027-08-12", "2027-09-21", "2027-09-24", "2027-10-12", "2027-11-04", "2027-11-24"],
    pairs: ["tym-kansui-park"], sources: ["tad-toyama.jp/visit", "tad-toyama.jp"] }),

  // ¥210. 9:00 to 17:00, last entry 16:30; 28 December to 4 January, and
  // odd days when the exhibition changes (city.toyama.lg.jp, 1007546 and
  // 1009250).
  draft({ id: "tym-castle", city: c, name: "Toyama Castle Park and Museum", nameJa: "富山城址公園・郷土博物館", category: "castle", lat: 36.6929, lon: 137.2114,
    station: "toyama", walk: 15, tags: ["history"], energy: 0.2, crowd: 0.3, discovery: 0.3, signature: 0.5, physical: 0.2,
    taste: 30, typical: 45, full: 75, opens: "09:00", closes: "17:00", window: ["morning", "afternoon"],
    crowdNote: "Our guess: quiet, except when the cherry trees by the moat flower.",
    tip: "¥210 for the small museum inside the keep, about the castle's history; the park, with its moat and stone walls, is free. The keep is a rebuilding from 1954. A lift reaches the exhibits on the second floor; the lookout at the top is by stairs only. Last entry to the museum 16:30. Closed from 28 December to 4 January, and for a few days when the exhibition changes.",
    cost: 210, closedYearly: ["12-28..01-04"], pairs: ["tym-glass-museum"], sources: ["city.toyama.lg.jp/shisei/shisetsu/1011038/1011039/1007546.html", "city.toyama.lg.jp/faq/1008445/1009940/1009250.html", "city.toyama.lg.jp/faq/1008445/1009940/1009251.html"] }),

  // Free to go in. 9:00 to 18:00, no closing days but New Year: the shop is
  // shut 30 December 2026 to 3 January 2027 (the city's New Year list), and
  // the same days are stored for every year; making a pill is free, about 10 minutes, no booking; 3
  // minutes from Nishicho (info-toyama.com/attractions/103491).
  draft({ id: "tym-ikedaya", city: c, name: "Ikedaya Yasubei, the old medicine shop", nameJa: "池田屋安兵衛商店", category: "shopping", lat: 36.6877, lon: 137.2172,
    station: "toyama-nishicho", walk: 3, tags: ["history", "shopping", "offbeat"], energy: 0.2, crowd: 0.3, discovery: 0.6, signature: 0.5, physical: 0.1,
    taste: 15, typical: 30, full: 45, opens: "09:00", closes: "18:00", window: ["late_morning", "afternoon"],
    crowdNote: "Our guess: quiet between tour groups.",
    tip: "Free to go in. Toyama's medicine sellers once walked all over Japan with their boxes, and this shop still sells herbal remedies from wooden counters. You can try rolling pills on the old hand press, free, in about ten minutes. It closes over New Year (30 December 2026 to 3 January 2027).",
    cost: 0, closedYearly: ["12-30..01-03"], pairs: ["tym-glass-museum"], sources: ["info-toyama.com/attractions/103491", "toyamashi-kankoukyoukai.jp/news/newyear-2026-2027/"] }),

  // Free, always open. About 10 minutes from Higashi-Iwase (the city's page
  // on the Baba house, in the middle of the street).
  draft({ id: "tym-iwase-street", city: c, name: "Iwase's old port street", nameJa: "岩瀬の町並み", category: "street", lat: 36.7568, lon: 137.2286,
    station: "higashi-iwase", walk: 10, tags: ["history", "food", "offbeat"], energy: 0.3, crowd: 0.3, discovery: 0.6, signature: 0.7, physical: 0.3,
    taste: 30, typical: 60, full: 90, window: ["late_morning", "afternoon"],
    crowdNote: "Our guess: quiet on weekdays.",
    tip: "Free. A street of wooden merchants' houses from the days when trading ships ran up this coast, now with sake shops, glass and pottery studios and small restaurants. Each keeps its own days off; several close on Monday or Tuesday. Many shops and sights may also close over New Year, so check before you go.",
    cost: 0, pairs: ["tym-baba-house", "tym-port-tower"], sources: ["toyamashi-kankoukyoukai.jp/model-course/iwase-area-walking-tour/", "toyamashi-kankoukyoukai.jp/news/newyear-2026-2027/"] }),

  // ¥100, or ¥180 with the Mori house. 9:00 to 17:00, last entry 16:30; 28
  // December to 4 January and odd days (info-toyama.com/attractions/80558,
  // which gives 12 minutes' walk; the city's own page gives 10).
  draft({ id: "tym-baba-house", city: c, name: "Former Baba Family House", nameJa: "旧馬場家住宅", category: "museum", lat: 36.7571, lon: 137.2287,
    station: "higashi-iwase", walk: 12, skipIf: ["wheelchair", "step_free"], tags: ["history"], energy: 0.2, crowd: 0.2, discovery: 0.6, signature: 0.5, physical: 0.2,
    taste: 30, typical: 30, full: 45, opens: "09:00", closes: "17:00", window: ["late_morning", "afternoon"],
    crowdNote: "Our guess: quiet.",
    tip: "¥100. The biggest of Iwase's shipping merchants' houses, with a long earth-floored passage and a great beamed room. Last entry 16:30. Closed from 28 December to 4 January.",
    cost: 100, closedYearly: ["12-28..01-04"], pairs: ["tym-iwase-street"], sources: ["info-toyama.com/attractions/80558", "toyamashi-kankoukyoukai.jp/spot/babake/"] }),

  // Free. 9:00 to 16:30, open through New Year 2026–27 (the city's New Year
  // list; its Iwase walk gives about 10 minutes inside).
  draft({ id: "tym-port-tower", city: c, name: "Toyama Port Observatory", nameJa: "富山港展望台", category: "viewpoint", shelter: "indoor", lat: 36.7581, lon: 137.2276,
    station: "higashi-iwase", walk: 13, skipIf: ["limited_mobility", "wheelchair", "step_free"], tags: ["nature", "offbeat"], energy: 0.4, crowd: 0.2, discovery: 0.5, signature: 0.4, physical: 0.5,
    taste: 10, typical: 15, full: 25, opens: "09:00", closes: "16:30", window: ["late_morning", "afternoon"],
    crowdNote: "Our guess: quiet.",
    tip: "Free. A small tower shaped like an old stone lantern, climbed by stairs, over the harbour and Iwase's roofs, with the mountains behind on a clear day.",
    cost: 0, pairs: ["tym-iwase-street"], sources: ["toyamashi-kankoukyoukai.jp/news/newyear-2026-2027/", "toyamashi-kankoukyoukai.jp/model-course/iwase-area-walking-tour/"] }),
];
