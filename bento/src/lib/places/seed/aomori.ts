import { draft, type PlaceSeed } from "./types";

const c = "aomori-city";

/** Aomori — 8 drafts: the harbour by Aomori station (the Nebuta festival's
 *  floats, the old Seikan ferry, the fish market, the cider and food hall,
 *  the prefecture's triangle tower, the bay bridge) and, by bus from Shin-Aomori, the
 *  Jomon village of Sannai-Maruyama and the art museum beside it. Facts
 *  from the places' own sites, read December 2026, except where a listing
 *  site is named. Positions from OpenStreetMap. Walks from the places'
 *  own pages where given, otherwise ESTIMATED from the map. Seed values
 *  throughout. */
export const aomori: PlaceSeed[] = [
  // ¥500 (special exhibitions extra). 9:00 to 17:00 (to 18:00 in Golden
  // Week and from June to September); last entry 30 minutes before.
  // Closed the fourth Monday of each month (the next day after a holiday)
  // and 30 December to 1 January (sannaimaruyama.pref.aomori.jp,
  // information/museum and the home page's notice). Nebutan bus stop at
  // the gate (information/access).
  draft({ id: "aom-sannai-maruyama", city: c, name: "Sannai-Maruyama Jomon site", nameJa: "三内丸山遺跡", category: "museum", shelter: "partly", lat: 40.8110, lon: 140.6976,
    station: "sannai-maruyama-iseki-mae", walk: 2, tags: ["history"], energy: 0.4, crowd: 0.3, discovery: 0.4, signature: 0.75, physical: 0.3,
    taste: 30, typical: 75, full: 120, opens: "09:00", closes: "17:00", hoursVary: true,
    crowdNote: "School groups on weekday mornings; quiet otherwise.",
    tip: "¥500. The excavated site of a large Jomon village from about 5,900 to 4,200 years ago, part of a World Heritage listing, with rebuilt pit dwellings, a great six-pillar tower and a museum of the finds. Mostly outdoors: dress for the weather. Last entry 30 minutes before closing. Closed the fourth Monday of each month (the Tuesday when that Monday is a holiday) and 30 December to 1 January.",
    cost: 500, closedWeekdays: [], closedYearly: ["12-30..01-01"], pairs: ["aom-museum-of-art"], sources: ["sannaimaruyama.pref.aomori.jp/information/museum/", "sannaimaruyama.pref.aomori.jp/information/access/"] }),

  // Collection ¥700 (special exhibitions priced separately). 9:30 to 17:00,
  // last entry 16:30. Closing days on its calendar. The passage to Yoshitomo
  // Nara's Aomori Dog closed from 7 November 2026. Closed for renovation
  // from 27 September 2027 to 14 April 2028 (aomori-museum.jp,
  // visit/?target=opening and home page notices).
  draft({ id: "aom-museum-of-art", city: c, name: "Aomori Museum of Art", nameJa: "青森県立美術館", category: "museum", lat: 40.8073, lon: 140.7009,
    station: "kenritsu-bijutsukan-mae", walk: 2, tags: ["art"], energy: 0.3, crowd: 0.2, discovery: 0.4, signature: 0.6, physical: 0.2,
    taste: 30, typical: 75, full: 120, opens: "09:30", closes: "17:00",
    crowdNote: "Quiet on weekdays.",
    tip: "¥700 for the collection; special exhibitions are priced separately. A white building set into the ground beside Sannai-Maruyama, with Chagall's huge backdrops for the ballet Aleko and works by Yoshitomo Nara, whose giant Aomori Dog stands outside (its passage closed from 7 November 2026 for the winter). Last entry 30 minutes before closing. It closes on some days each month, so check its calendar, and for renovation from 27 September 2027 to 14 April 2028.",
    cost: 700, closedWeekdays: [], pairs: ["aom-sannai-maruyama"], sources: ["aomori-museum.jp/visit/?target=opening", "aomori-museum.jp"] }),

  // ¥620. 9:00 to 18:00 September to April (last entry 17:30), to 19:00 May
  // to August. Closed 31 December to 1 January and 9 to 10 August. One
  // minute from Aomori station (nebuta.jp/warasse, foreign/english.html,
  // the winter-hours notice and access.html).
  draft({ id: "aom-warasse", city: c, name: "Nebuta Museum Wa Rasse", nameJa: "ねぶたの家 ワ・ラッセ", category: "museum", lat: 40.8296, lon: 140.7359,
    station: "aomori", walk: 1, tags: ["art", "history"], energy: 0.2, crowd: 0.6, discovery: 0.2, signature: 0.75, physical: 0.1,
    taste: 30, typical: 50, full: 75, opens: "09:00", closes: "18:00", hoursVary: true,
    crowdNote: "Busiest at midday and around the August festival.",
    tip: "¥620. The giant lit paper floats of the Nebuta festival up close, with drums and dance you can try at set times. Last entry 30 minutes before closing, which is 18:00 from September to April and later in summer. Closed 31 December to 1 January and 9 to 10 August, right after the festival.",
    cost: 620, closedWeekdays: [], closedYearly: ["12-31..01-01", "08-09..08-10"], pairs: ["aom-hakkoda-maru", "aom-a-factory"], sources: ["nebuta.jp/warasse/foreign/english.html", "nebuta.jp/warasse/event/2026/08/94.html", "nebuta.jp/warasse/access.html"] }),

  // Winter (November to March) 9:00 to 17:00, last entry 16:30, closed on
  // Mondays; summer 9:00 to 19:00, open daily. Also closed 31 December,
  // 1 January, and Monday to Friday of March's second week for the ship's
  // inspection. On 7 August (the fireworks) last entry is 16:00, so the
  // stored closing is 16:30, keeping the shortest visit inside it every day.
  // Wheelchair visitors call ahead or ring at the ship; the route is the
  // fourth and first decks, and the toilets have a step
  // (aomori-hakkoudamaru.com, opentime.html). ¥510 (gltjp.com and rurubu.jp; not on the ship's own
  // pages). 5 minutes from Aomori station (access.html).
  // The day after a holiday Monday, November to March: 2027's dates.
  draft({ id: "aom-hakkoda-maru", city: c, name: "Hakkoda-maru memorial ship", nameJa: "青函連絡船メモリアルシップ八甲田丸", category: "museum", lat: 40.8316, lon: 140.7364,
    station: "aomori", walk: 5, tags: ["history"], energy: 0.3, crowd: 0.2, discovery: 0.5, signature: 0.45, physical: 0.3,
    taste: 30, typical: 45, full: 70, opens: "09:00", closes: "16:30", hoursVary: true,
    crowdNote: "Quiet.",
    tip: "¥510. The last ferry of the Aomori–Hakodate line, moored where it docked until the Seikan Tunnel opened in 1988, with its bridge, engine room and a deck of railway carriages it carried. From November to March it closes on Mondays and takes its last visitors at 16:30 (16:00 on 7 August, the fireworks day); summer hours are longer. Also closed 31 December, 1 January and a week in mid-March for the ship's inspection. Wheelchair users can see the fourth and first decks: call ahead or ring at the ship; the toilets have a step.",
    cost: 510, closedWeekdays: [1], closedDates: ["2027-01-12", "2027-03-23"], closedYearly: ["12-31..01-01"], pairs: ["aom-warasse"], sources: ["aomori-hakkoudamaru.com/opentime.html", "aomori-hakkoudamaru.com/access.html", "gltjp.com/ja/directory/item/12558/"] }),

  // Aomori Gyosai Center (Furukawa market): build a rice bowl from the
  // stalls with tickets, 12 for ¥2,200 or ¥190 each. 7:00 to 16:00; the
  // December calendar shows Tuesdays closed. 5 minutes from Aomori station
  // (nokkedon.jp, about and nokkedon pages).
  draft({ id: "aom-nokkedon", city: c, name: "Nokke-don at Aomori Gyosai Center", nameJa: "青森魚菜センター のっけ丼", category: "food", lat: 40.8259, lon: 140.7358,
    station: "aomori", walk: 5, tags: ["food"], energy: 0.2, crowd: 0.6, discovery: 0.3, signature: 0.6, physical: 0.1,
    taste: 25, typical: 40, full: 60, opens: "07:00", closes: "16:00",
    crowdNote: "Queues at weekend lunchtimes; easier mid-morning.",
    tip: "Buy a strip of tickets (12 for ¥2,200, or ¥190 each), swap one for a bowl of rice, then walk the market's stalls trading tickets for sashimi, scallops and sides to pile on top. Closed Tuesdays; stalls start packing up in the afternoon.",
    cost: 2200, closedWeekdays: [2], pairs: ["aom-warasse"], sources: ["nokkedon.jp/nokkedon/", "nokkedon.jp/about/"] }),

  // Free to enter. Shops 10:00 to 19:00, restaurants 11:00 to 18:00
  // (afactory-abc.com). Over the New Year (a notice given as a picture,
  // news/2026-2027_business_hours_change): to 15:00 on 30 and 31 December,
  // closed 1 January, to 17:00 on 2 and 3 January; the shortest, 15:00, is
  // stored. Apple cider made on
  // site. By Aomori station; walk ESTIMATED.
  draft({ id: "aom-a-factory", city: c, name: "A-Factory", nameJa: "A-FACTORY", category: "shopping", lat: 40.8302, lon: 140.7352,
    station: "aomori", walk: 3, tags: ["food", "shopping"], energy: 0.1, crowd: 0.4, discovery: 0.2, signature: 0.35, physical: 0.1,
    taste: 15, typical: 30, full: 60, opens: "10:00", closes: "15:00", hoursVary: true,
    crowdNote: "Busy before trains leave.",
    tip: "Free. A food hall in a harbourside shed by the station, with cider made from Aomori apples brewed on site, local food and souvenirs. Open into the evening most of the year, but only to 15:00 on 30 and 31 December, and closed on 1 January.",
    cost: 0, closedWeekdays: [], closedYearly: ["01-01"], pairs: ["aom-warasse"], sources: ["afactory-abc.com", "afactory-abc.com/news/2026-2027_business_hours_change/"] }),

  // The prefecture's triangle-shaped tourist centre, with local produce
  // and a 13th-floor viewing deck, ¥500 (aspam/price.html). The deck and
  // shops 9:00 (shops 9:30) to 18:00 from 1 November to 31 March; closed
  // 31 December 2026 and 14 to 15 January 2027 for maintenance
  // (aomori-kanko.or.jp/aspam, winter-hours sheet img/hours/20261101.pdf).
  // Longer hours the rest of the year. Walk ESTIMATED.
  draft({ id: "aom-aspam", city: c, name: "ASPAM tourist centre", nameJa: "青森県観光物産館アスパム", category: "viewpoint", shelter: "indoor", lat: 40.8297, lon: 140.7410,
    station: "aomori", walk: 9, tags: ["shopping"], energy: 0.1, crowd: 0.2, discovery: 0.4, signature: 0.25, physical: 0.1,
    taste: 15, typical: 30, full: 45, opens: "09:00", closes: "18:00", hoursVary: true,
    crowdNote: "Quiet.",
    tip: "¥500 for the 13th-floor viewing deck over the bay, and the 360° theatre charges separately; entry to the triangular tower and its shopping floors, with the prefecture's crafts and produce, is free. Open to 18:00 from November to March, later the rest of the year. Closed 31 December, and on 14 and 15 January 2027 for maintenance.",
    cost: 500, closedWeekdays: [], closedYearly: ["12-31"], pairs: ["aom-warasse"], sources: ["aomori-kanko.or.jp/aspam/price.html", "aomori-kanko.or.jp/aspam/img/hours/20261101.pdf"] }),

  // Free. The white A-shaped bridge over the harbour by the station, with a
  // footway. The footway is shut for the winter against falling ice, from
  // 1 December 2026 to 31 March 2027 as planned; pedestrians are sent
  // through the station's free passage (pref.aomori.lg.jp, the port
  // office's notice of 1 December 2026). Walk and position ESTIMATED.
  draft({ id: "aom-bay-bridge", city: c, name: "Aomori Bay Bridge footway", nameJa: "青森ベイブリッジ", category: "viewpoint", lat: 40.8306, lon: 140.7385,
    station: "aomori", walk: 3, tags: ["nature"], energy: 0.3, crowd: 0.1, discovery: 0.4, signature: 0.25, physical: 0.3,
    taste: 15, typical: 25, full: 40,
    crowdNote: "Quiet.",
    tip: "Free. A walk over the harbour on the white cable-stayed bridge by the station, with views of the bay and the Hakkoda-maru. The footway is closed in winter against falling ice, from 1 December to the end of March.",
    cost: 0, closedWeekdays: [], closedYearly: ["12-01..03-31"], pairs: ["aom-warasse", "aom-hakkoda-maru"], sources: ["pref.aomori.lg.jp/soshiki/kendo/ao-kokan/20261201-osirase-tuukoudome_01.html"] }),
];
