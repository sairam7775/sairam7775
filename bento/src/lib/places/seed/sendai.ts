import { draft, type PlaceSeed } from "./types";
import { afterHoliday } from "./holiday-shift";

const c = "sendai";

/** Sendai — 8 drafts: the Date lords' city, its mausoleum, castle site,
 *  museum and shrine on the Loople bus loop, the zelkova avenue and the
 *  Mediatheque in the centre, the art museum, and the morning market by
 *  the station. Facts from the places' own sites and the city's pages,
 *  read December 2026. Positions from OpenStreetMap. Walks from the
 *  places' own pages where given, otherwise ESTIMATED from the map. Seed
 *  values throughout. */
export const sendai: PlaceSeed[] = [
  // Hours 9:00 to 16:50 (last entry 16:30) from February to November; to
  // 16:20 (last entry 16:00) from December to January, the shorter stored.
  // Closed 31 December; on 1 January only the main hall opens. ¥570. The
  // mausoleum of Date Masamune, founder of the Sendai domain. Loople
  // Zuihoden-mae, about 7 minutes' walk; steps on the approach and in the
  // grounds (zuihoden.com and its information page).
  draft({ id: "sen-zuihoden", city: c, name: "Zuihoden", nameJa: "瑞鳳殿", category: "memorial", lat: 38.2505, lon: 140.8667,
    station: "zuihoden-mae", walk: 7, skipIf: ["limited_mobility", "wheelchair", "step_free"], tags: ["history"], energy: 0.4, crowd: 0.3, discovery: 0.3, signature: 0.75, physical: 0.5,
    taste: 30, typical: 45, full: 75, opens: "09:00", closes: "16:20", hoursVary: true,
    crowdNote: "Quiet on weekdays.",
    tip: "¥570. The mausoleum of Date Masamune, the lord who founded Sendai, on a wooded hill near the river, with the halls of later lords beside it. The approach and grounds have steps; wheelchair visits need several helpers. Last entry 20 minutes before closing. Closed 31 December. On 1 January only Zuihoden itself opens; Kansenden, Zennoden and the museum stay closed.",
    cost: 570, closedWeekdays: [], closedYearly: ["12-31"], pairs: ["sen-castle-site"], sources: ["zuihoden.com", "zuihoden.com/info/"] }),

  // Free. The castle's buildings burned in wartime air raids; on the main
  // enclosure now: Date Masamune's equestrian statue, the stone walls and a
  // rebuilt corner tower. The visitor building (Kenbunkan) free, 9:00 to
  // 17:00, open every day. Loople Sendai-jo ato, about 20 minutes from the
  // station (city.sendai.jp/shisekichosa/sendaijoqa.html).
  draft({ id: "sen-castle-site", city: c, name: "Sendai Castle Site", nameJa: "仙台城跡", category: "castle", shelter: "outdoor", lat: 38.2530, lon: 140.8568,
    station: "sendai-jo-ato", walk: 1, tags: ["history"], energy: 0.3, crowd: 0.4, discovery: 0.2, signature: 0.7, physical: 0.3,
    taste: 20, typical: 40, full: 60,
    crowdNote: "Tour buses at midday; calm early and late.",
    tip: "Free. The site of the Date lords' castle on Aobayama, its buildings lost in wartime air raids: stone walls, a rebuilt corner tower and the famous statue of Date Masamune on horseback, with the city spread below. The small visitor building, free, explains the castle.",
    cost: 0, closedWeekdays: [], pairs: ["sen-city-museum", "sen-zuihoden"], sources: ["city.sendai.jp/shisekichosa/sendaijoqa.html"] }),

  // Hours 9:00 to 16:45, last entry 16:15. Closed Mondays (open on a
  // holiday), the day after a holiday, and 28 December to 4 January.
  // Permanent galleries ¥460. On the castle's third enclosure. Loople stop
  // about 3 minutes' walk (city.sendai.jp/museum/, facilities, fee and
  // access pages).
  // The day after any holiday, unless a weekend, a holiday or the day after
  // October's; 30 April is left open, as its 2026 calendar had it.
  draft({ id: "sen-city-museum", city: c, name: "Sendai City Museum", nameJa: "仙台市博物館", category: "museum", lat: 38.2560, lon: 140.8569,
    station: "hakubutsukan-mae", walk: 3, tags: ["history"], energy: 0.3, crowd: 0.2, discovery: 0.4, signature: 0.45, physical: 0.2,
    taste: 30, typical: 60, full: 90, opens: "09:00", closes: "16:45",
    crowdNote: "Quiet.",
    tip: "¥460 for the permanent galleries; special exhibitions cost more. The city's history museum at the foot of the castle hill, with displays on the Date lords. Last entry 30 minutes before closing. Closed Mondays, the day after a holiday, and over the New Year.",
    cost: 460, closedWeekdays: [1], closedDates: ["2027-01-12", "2027-02-12", "2027-02-24", "2027-03-23", "2027-05-06", "2027-07-20", "2027-08-12", "2027-09-21", "2027-09-24", "2027-11-04", "2027-11-24"], closedYearly: ["12-28..01-04"], pairs: ["sen-castle-site"], sources: ["city.sendai.jp/museum/shisetsuannai/index.html", "city.sendai.jp/museum/shisetsuannai/hakubutsukan/waribiki/index.html"] }),

  // Free. The main shrine buildings, built 1604–1607 under Date Masamune,
  // are a National Treasure (1952); no visiting hours published
  // (oosaki-hachiman.or.jp, origin page). Steps from the bus stop; wheelchair
  // visitors to use the north approach's car park (sentabi.jp/spots/3).
  // Walk from the Loople stop ESTIMATED.
  draft({ id: "sen-osaki-hachimangu", city: c, name: "Osaki Hachimangu", nameJa: "大崎八幡宮", category: "shrine", lat: 38.2716, lon: 140.8449,
    station: "osaki-hachimangu-mae", walk: 3, skipIf: ["limited_mobility", "wheelchair", "step_free"], tags: ["shrines", "history"], energy: 0.3, crowd: 0.7, discovery: 0.3, signature: 0.6, physical: 0.4,
    taste: 20, typical: 30, full: 50,
    crowdNote: "Packed at New Year; quiet otherwise.",
    tip: "Free. A shrine built for Date Masamune in 1604–1607, whose main halls are a National Treasure. Steps lead from the bus stop to the shrine; wheelchair visitors should come by car or taxi to the north approach's car park.",
    cost: 0, closedWeekdays: [], pairs: ["sen-mediatheque"], sources: ["oosaki-hachiman.or.jp/origin/", "sentabi.jp/spots/3"] }),

  // The building open 9:00 to 22:00, free to enter; closed for upkeep on the
  // fourth Thursday from January to November and 29 December to 3 January.
  // Designed by Toyo Ito, completed 2000 (smt.jp, access and architecture
  // pages).
  draft({ id: "sen-mediatheque", city: c, name: "Sendai Mediatheque", nameJa: "せんだいメディアテーク", category: "museum", lat: 38.2655, lon: 140.8655,
    station: "mediatheque-mae", walk: 1, tags: ["art", "offbeat"], energy: 0.2, crowd: 0.2, discovery: 0.5, signature: 0.35, physical: 0.1,
    taste: 15, typical: 30, full: 60, opens: "09:00", closes: "22:00",
    crowdNote: "Quiet.",
    tip: "Free to walk in. Toyo Ito's glass building on Jozenji-dori, completed in 2000, with a library and galleries; worth seeing for the architecture alone. Closed one Thursday a month for upkeep and over the New Year.",
    cost: 0, closedWeekdays: [], closedYearly: ["12-29..01-03"], pairs: ["sen-jozenji-dori"], sources: ["smt.jp/info/access/", "smt.jp/info/about/character/"] }),

  // The zelkova avenue planted after the 1945 air raid, with bronze
  // statues on its central walk; the Pageant of Starlight lights it in
  // winter (sentabi.jp, the city's tourism site, central area guide).
  draft({ id: "sen-jozenji-dori", city: c, name: "Jozenji-dori", nameJa: "定禅寺通", category: "street", lat: 38.2665, lon: 140.8736,
    station: "jozenji-dori-shiyakusho-mae", walk: 2, tags: ["nature"], energy: 0.2, crowd: 0.3, discovery: 0.3, signature: 0.45, physical: 0.1,
    taste: 15, typical: 25, full: 45,
    crowdNote: "Crowded on winter evenings during the Pageant of Starlight.",
    tip: "Free. Sendai's broad avenue of zelkova trees, planted after the city was burned in 1945, with bronze statues along a walk down the middle; strung with lights for the SENDAI Pageant of Starlight in winter.",
    cost: 0, closedWeekdays: [], pairs: ["sen-mediatheque"], sources: ["sentabi.jp/sendai-areaguide-center"] }),

  // Hours 9:30 to 17:00, tickets to 16:30. Closed Mondays (the next weekday
  // after a Monday holiday) and for maintenance and the New Year, 26
  // December to 6 January in 2026–27. Collection ¥350; reopened in June
  // 2026 after renovation. Kokusai Center station 7 minutes' walk
  // (pref.miyagi.jp/site/mmoa/, information pages 01 and 02).
  draft({ id: "sen-miyagi-museum", city: c, name: "Miyagi Museum of Art", nameJa: "宮城県美術館", category: "museum", lat: 38.2639, lon: 140.8552,
    station: "kokusai-center-eki-mae", walk: 7, tags: ["art"], energy: 0.2, crowd: 0.2, discovery: 0.5, signature: 0.35, physical: 0.2,
    taste: 30, typical: 60, full: 90, opens: "09:30", closes: "17:00",
    crowdNote: "Quiet on weekdays.",
    tip: "¥350 for the collection, including the Sato Churyo memorial gallery; special exhibitions cost more. The prefecture's art museum, reopened in 2026 after renovation. Tickets on sale until 30 minutes before closing. Closed Mondays and for a few weeks over the New Year.",
    cost: 350, closedWeekdays: [1], closedDates: afterHoliday([1]), closedYearly: ["12-26..01-06"], pairs: ["sen-castle-site"], sources: ["pref.miyagi.jp/site/mmoa/information-information-02.html"] }),

  // About 70 stalls of fish, vegetables and fruit; 8:00 to 18:00 (varying a
  // little by shop); closed Sundays and holidays; 5 minutes' walk from JR
  // Sendai (sentabi.jp/spots/38).
  draft({ id: "sen-asaichi", city: c, name: "Sendai Asaichi market", nameJa: "仙台朝市", category: "market", lat: 38.2586, lon: 140.8785,
    station: "sendai", walk: 5, tags: ["food"], energy: 0.3, crowd: 0.5, discovery: 0.3, signature: 0.4, physical: 0.1,
    taste: 15, typical: 30, full: 45, opens: "08:00", closes: "18:00",
    crowdNote: "Busy late afternoon with shoppers.",
    tip: "Free to walk. Sendai's kitchen: about 70 stalls of fish, vegetables and fruit in a narrow street by the station; each stall keeps its own hours. Closed Sundays and holidays.",
    cost: 0, closedWeekdays: [0], pairs: [], sources: ["sentabi.jp/spots/38"] }),
];
