import { draft, type PlaceSeed } from "./types";

const c = "nagasaki-city";

/** Nagasaki — 11 drafts: the atomic bomb sites in Urakami, the old trading
 *  post of Dejima, the hillside of Western houses and the church below
 *  them, Chinatown and the temples and bridges of the old town, the night
 *  view from Mount Inasa and the boat to Gunkanjima. Facts from
 *  japan-guide.com and the places' own pages. Read December 2026. Positions
 *  from en.wikipedia where it gives one, the rest from the map by eye.
 *  Seed values throughout. Walks are ESTIMATED from the map. */
export const nagasaki: PlaceSeed[] = [
  draft({ id: "ngs-peace-park", city: c, name: "Peace Park", nameJa: "平和公園", category: "memorial", lat: 32.7757, lon: 129.8632,
    station: "heiwa-koen", walk: 3, tags: ["history"], energy: 0.3, crowd: 0.4, discovery: 0.1, signature: 0.8, physical: 0.4,
    taste: 15, typical: 30, full: 50,
    crowdNote: "School groups by day; quiet early and late. Packed on 9 August, the anniversary.",
    tip: "Free. The park on the hill above the hypocentre, with the great seated Peace Statue and gifts of statues from around the world. Steps or an escalator up from the tram stop. A place of remembrance: keep your voice down.",
    cost: 0, closedWeekdays: [], pairs: ["ngs-atomic-bomb-museum"], sources: ["japan-guide.com/e/e4400.html"] }),

  // Hours: the shortest of the year (September to April); to 18:30 from
  // May to August. Last entry 30 minutes before closing. Closed 29 to 31
  // December (japan-guide.com, e4400, read December 2026).
  draft({ id: "ngs-atomic-bomb-museum", city: c, name: "Atomic Bomb Museum and Hypocenter Park", nameJa: "長崎原爆資料館", category: "museum", shelter: "partly", lat: 32.7728, lon: 129.8650,
    station: "genbaku-shiryokan", walk: 5, tags: ["history"], energy: 0.3, crowd: 0.5, discovery: 0.1, signature: 0.85, physical: 0.2,
    taste: 45, typical: 75, full: 120, opens: "08:30", closes: "17:30", hoursVary: true, closedYearly: ["12-29..12-31"],
    crowdNote: "School groups on weekday mornings; afternoons are calmer.",
    tip: "¥200. The museum of the bombing of 9 August 1945: harrowing, careful and essential. Below it, a black monolith in Hypocenter Park marks the point of the explosion, beside a pillar of the old cathedral. The memorial hall next door is free. Last entry 30 minutes before closing.",
    cost: 200, closedWeekdays: [], pairs: ["ngs-peace-park"], sources: ["nabmuseum.jp", "japan-guide.com/e/e4400.html"] }),

  draft({ id: "ngs-dejima", city: c, name: "Dejima", nameJa: "出島", category: "museum", shelter: "partly", lat: 32.7435, lon: 129.8730,
    station: "dejima-tram", walk: 1, tags: ["history"], energy: 0.3, crowd: 0.4, discovery: 0.2, signature: 0.65, physical: 0.3,
    taste: 30, typical: 60, full: 90, opens: "08:00", closes: "21:00",
    crowdNote: "Busiest late morning; evenings are quiet.",
    tip: "¥1,100. The fan-shaped island where Dutch traders lived for two centuries, Japan's one window on Europe while the country was closed. Its warehouses and houses have been rebuilt as they were. Last entry at 20:40.",
    cost: 1100, closedWeekdays: [], pairs: ["ngs-chinatown"], sources: ["nagasakidejima.jp", "japan-guide.com/e/e4408.html"] }),

  // Hours: the shortest of the year (November to February); to 18:00 from
  // March to October. Last entry 30 minutes before closing.
  draft({ id: "ngs-oura", city: c, name: "Oura Church", nameJa: "大浦天主堂", category: "memorial", shelter: "indoor", lat: 32.7341, lon: 129.8702,
    station: "oura-tenshudo", walk: 5, tags: ["history", "art"], energy: 0.2, crowd: 0.5, discovery: 0.2, signature: 0.6, physical: 0.5,
    taste: 15, typical: 30, full: 45, opens: "08:30", closes: "17:30", hoursVary: true, skipIf: ["limited_mobility", "wheelchair", "step_free"],
    crowdNote: "Busy with tour groups in the middle of the day.",
    tip: "¥1,000, with the small museum beside it. Japan's oldest standing church, built in 1864, where hidden Christians revealed their faith after two centuries of secret worship; a World Heritage site. A working church: dress and speak with respect. No photos inside. Up a sloping street lined with shops, then a long flight of stone steps to the door. Last entry 30 minutes before closing.",
    cost: 1000, closedWeekdays: [], pairs: ["ngs-glover"], sources: ["oura-church.jp", "japan-guide.com/e/e4407.html"] }),

  // Hours: 8:00 to 18:00, later on many days; last entry 20 minutes before
  // closing.
  draft({ id: "ngs-glover", city: c, name: "Glover Garden", nameJa: "グラバー園", category: "garden", shelter: "partly", lat: 32.7336, lon: 129.8692,
    station: "oura-tenshudo", walk: 7, tags: ["history", "nature"], energy: 0.4, crowd: 0.5, discovery: 0.1, signature: 0.7, physical: 0.5,
    taste: 40, typical: 75, full: 120, opens: "08:00", closes: "18:00", hoursVary: true,
    crowdNote: "Busy at midday with tour groups; quietest early and at its late openings.",
    tip: "¥1,300. Western merchants' houses from the 1860s on the hill above the harbour, among them that of the Scottish trader Thomas Glover, with views over the port. Moving walkways climb part of the slope; the rest is steps and paths. Open later on many evenings; last entry 20 minutes before closing.",
    cost: 1300, closedWeekdays: [], pairs: ["ngs-oura"], sources: ["glover-garden.jp", "japan-guide.com/e/e4406.html"] }),

  // Restaurants mostly 11:00 to 15:00 and 17:00 to 21:00.
  draft({ id: "ngs-chinatown", city: c, name: "Shinchi Chinatown", nameJa: "長崎新地中華街", category: "street", lat: 32.7419, lon: 129.8758,
    station: "shinchi-chukagai", walk: 2, tags: ["food", "shopping"], energy: 0.2, crowd: 0.6, discovery: 0.1, signature: 0.5, physical: 0.1,
    taste: 20, typical: 50, full: 80, opens: "11:00", closes: "21:00", hoursVary: true,
    crowdNote: "Busy at lunch and dinner, and packed during the Lantern Festival in winter.",
    tip: "Free to walk. Japan's oldest Chinatown, two short crossing streets of restaurants and shops behind four gates. Try champon, Nagasaki's noodle soup piled with seafood and vegetables. Many restaurants close between lunch and dinner.",
    cost: 0, closedWeekdays: [], pairs: ["ngs-dejima", "ngs-meganebashi"], sources: ["nagasaki-chinatown.com", "japan-guide.com/e/e4404.html"] }),

  draft({ id: "ngs-meganebashi", city: c, name: "Meganebashi Bridge", nameJa: "眼鏡橋", category: "street", lat: 32.7468, lon: 129.8794,
    station: "meganebashi", walk: 3, tags: ["history"], energy: 0.1, crowd: 0.3, discovery: 0.2, signature: 0.4, physical: 0.2,
    taste: 10, typical: 20, full: 40,
    crowdNote: "A few people at a time looking for the heart-shaped stone in the riverbank.",
    tip: "Free. A double-arched stone bridge of 1634 whose reflection in the river looks like a pair of spectacles. Steps lead down to a walk along the water past other old stone bridges.",
    cost: 0, closedWeekdays: [], pairs: ["ngs-chinatown", "ngs-sofukuji"], sources: ["japan-guide.com/e/e4405.html"] }),

  draft({ id: "ngs-sofukuji", city: c, name: "Sofukuji Temple", nameJa: "崇福寺", category: "temple", lat: 32.7422, lon: 129.8836,
    station: "sofukuji-tram", walk: 3, tags: ["shrines", "history"], energy: 0.2, crowd: 0.1, discovery: 0.5, signature: 0.35, physical: 0.3,
    taste: 15, typical: 30, full: 45, opens: "08:30", closes: "17:00",
    crowdNote: "Quiet.",
    tip: "¥500. A Chinese-style temple founded in 1629 by Chinese residents. Its inner gate and main hall were made in China and shipped over, and are National Treasures; the bright red outer gate was built in Nagasaki. Some steps.",
    cost: 500, closedWeekdays: [], pairs: ["ngs-meganebashi"], sources: ["at-nagasaki.jp/spot/96", "japan-guide.com/e/e4402.html"] }),

  // Position: the lower ropeway station (Fuchi Shrine), where a visit
  // starts and ends; the summit is at 32.7534, 129.8490.
  // No station: the lower ropeway station is a 5-minute bus ride from
  // Nagasaki Station (¥160), or a 15-minute walk from the Takaramachi tram
  // stop; a free evening shuttle runs from some hotels (japan-guide.com).
  draft({ id: "ngs-inasa", city: c, name: "Mount Inasa night view", nameJa: "稲佐山", category: "viewpoint", shelter: "partly", lat: 32.7578, lon: 129.8594,
    station: null, walk: null, tags: ["nature"], energy: 0.3, crowd: 0.5, discovery: 0.2, signature: 0.7, physical: 0.2,
    taste: 45, typical: 75, full: 100, window: ["after 17:30"], opens: "09:00", closes: "22:00",
    crowdNote: "Queues for the ropeway at sunset and on weekend evenings.",
    tip: "¥1,900 return on the ropeway (5 minutes, every 15 to 20 minutes), to one of Japan's best night views over the harbour from the 333-metre summit. Go for sunset and stay into the dark. The ropeway stops for maintenance for a few weeks around June.",
    cost: 1900, closedWeekdays: [], sources: ["inasayama.com", "japan-guide.com/e/e4412.html"] }),

  // A tour from the port: position and station at Nagasaki Port Terminal
  // by Ohato (ja.wikipedia), where several tours leave. The island fee rose
  // to ¥650 on 1 April 2026 (Nagasaki City), often paid separately.
  // A booked boat at a set time, not a place with opening hours: booking
  // required, so the planner leaves it out on a day no booking holds it
  // (`bookingHoldsPlace`, vault/match.ts: one linked to it, dated that day
  // or undated, or an activity that day naming it). A booking doesn't set
  // the time it is planned at, so the boat times are in the tip, from
  // Gunkanjima Concierge, one of several companies
  // (gunkanjima-concierge.com, read 31 Dec 2026): check-in at its museum
  // from 9:00 (10:30 for the afternoon), boats from Tokiwa at 10:30 (back
  // 13:15) and 13:40 (back 16:30). Other companies' times weren't
  // readable as text.
  draft({ id: "ngs-gunkanjima", city: c, name: "Gunkanjima (Battleship Island) boat tour", nameJa: "軍艦島", category: "island", lat: 32.7456, lon: 129.8685,
    station: "ohato", walk: 5, tags: ["history", "offbeat"], energy: 0.4, crowd: 0.4, discovery: 0.3, signature: 0.6, physical: 0.5,
    taste: 180, typical: 180, full: 180, booking: "required", lead: 3, skipIf: ["limited_mobility", "wheelchair", "step_free"],
    crowdNote: "Boats fill up at weekends and in holidays.",
    tip: "About ¥4,500 to ¥6,700 by company, with the ¥650 island fee, often paid separately in cash. A three-hour boat tour to the abandoned coal-mining island, with about an hour on a guided path among its ruined concrete blocks; it was also a site of wartime forced labour. Landing means stepping off the boat onto a pier and climbing stairs unaided. Boats are cancelled or can't land in rough seas: plan a spare day if it matters to you. Some tours leave from the Tokiwa Terminal instead. Boats leave at set times and need a reservation: with Gunkanjima Concierge, one of several companies, at 10:30 (back about 13:15) or 13:40 (back about 16:30), checking in first at its museum near Tokiwa pier.",
    cost: 4500, closedWeekdays: [], sources: ["gunkanjima-concierge.com", "japan-guide.com/e/e4414.html"] }),

  // Hours and the New Year closure are the museum's (31 December to 2
  // January: japan-guide.com, e4417, read December 2026).
  draft({ id: "ngs-26-martyrs", city: c, name: "Twenty-Six Martyrs Monument", nameJa: "日本二十六聖人殉教地", category: "memorial", shelter: "partly", lat: 32.7543, lon: 129.8722,
    station: "nagasaki", walk: 10, tags: ["history"], energy: 0.2, crowd: 0.1, discovery: 0.5, signature: 0.3, physical: 0.4,
    taste: 15, typical: 25, full: 40, opens: "09:00", closes: "17:00", closedYearly: ["12-31..01-02"],
    crowdNote: "Quiet.",
    tip: "¥500 for the museum, a small one on Japan's Christian history; the hours are its. The bronze relief outside, of the 26 Christians crucified here in 1597, is free and always open. Last entry at 16:30. Up a steep street from the station.",
    cost: 500, closedWeekdays: [], sources: ["japan26martyrs.studio.site", "japan-guide.com/e/e4417.html"] }),
];
