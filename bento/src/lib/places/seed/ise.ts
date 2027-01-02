import { draft, type PlaceSeed } from "./types";
import { afterHoliday } from "./holiday-shift";

const c = "ise";

/** Ise — 8 drafts: the Inner and Outer Shrines, the old street before the
 *  Inner one, the shrine museum, the Wedded Rocks and the sea-life park
 *  beside them, and Toba's aquarium and pearl island, the next town along.
 *  Facts from each place's own pages, read 27 December 2026. Positions from
 *  OpenStreetMap. Walks from the operators where given, otherwise ESTIMATED
 *  from the map; visit lengths ours unless a page gives one.
 *  Left out: Kongosho-ji on Mount Asama (its bus runs only at weekends), the
 *  Ninja Kingdom, Ago Bay. */
export const ise: PlaceSeed[] = [
  // Free. 5:00 to 17:00 October to December, 18:00 January to April and
  // September, 19:00 May to August; all night on 31 December to 3 January
  // (isejingu.or.jp/visit). Its own courses take 60 and 90 minutes.
  draft({ id: "ise-naiku", city: c, name: "Ise Jingu, the Inner Shrine (Naiku)", nameJa: "皇大神宮（内宮）", category: "shrine", lat: 34.4587, lon: 136.7232,
    station: "naiku-mae", walk: 2, tags: ["shrines", "history", "nature"], energy: 0.4, crowd: 0.7, discovery: 0.1, signature: 0.98, physical: 0.3,
    taste: 60, typical: 75, full: 90, opens: "05:00", closes: "17:00", hoursVary: true, window: ["early_morning", "morning"],
    crowdNote: "Our guess: calm before 9:00, busiest late morning, at weekends and all through early January.",
    tip: "Free. Japan's most revered shrine, to the sun goddess Amaterasu, reached over the Uji Bridge and a long gravel path under huge cedars. The main hall is rebuilt every 20 years and stands behind fences: you see its roof, and photos stop at the foot of the steps. The usual order is the Outer Shrine first.",
    cost: 0, pairs: ["ise-geku", "ise-okage-yokocho"], sources: ["isejingu.or.jp/visit/", "isejingu.or.jp/about/naiku/", "sanco.co.jp/krs/stops/7351"] }),

  // Free, the same hours. Courses of 30 and 60 minutes. Sengukan: 9:00 to 16:30, last entry 16:00,
  // closed the second and fourth Tuesdays, the next day after a holiday (sengukan.jp/en).
  draft({ id: "ise-geku", city: c, name: "Ise Jingu, the Outer Shrine (Geku)", nameJa: "豊受大神宮（外宮）", category: "shrine", lat: 34.4874, lon: 136.7037,
    station: "geku-mae", walk: 5, tags: ["shrines", "history", "nature"], energy: 0.3, crowd: 0.4, discovery: 0.2, signature: 0.8, physical: 0.2,
    taste: 30, typical: 45, full: 60, opens: "05:00", closes: "17:00", hoursVary: true, window: ["early_morning", "morning"],
    crowdNote: "Our guess: quieter than the Inner Shrine all day.",
    tip: "Free. The shrine of Toyouke, who provides the sun goddess's food, in a wood a short walk from Ise-shi station. People come here first, then take the bus to the Inner Shrine. The Sengukan museum by the pond shows how the shrines are rebuilt, with part of the main hall at full size; it has its own ticket, takes the last visitors at 16:00 and is closed on the second and fourth Tuesdays (the next day when that Tuesday is a holiday).",
    cost: 0, pairs: ["ise-naiku"], sources: ["isejingu.or.jp/visit/", "isejingu.or.jp/about/geku/", "sengukan.jp/en/"] }),

  // Free, every day. 9:30 to 17:00 November to February, 17:30 otherwise,
  // 18:00 in August and September; earlier openings at New Year (okageyokocho.com). The hours are Okage
  // Yokocho's; the shops of Oharaimachi keep their own.
  draft({ id: "ise-okage-yokocho", city: c, name: "Okage Yokocho and Oharaimachi", nameJa: "おかげ横丁・おはらい町", category: "street", lat: 34.4624, lon: 136.7229,
    station: "naiku-mae", walk: 5, tags: ["food", "shopping", "history"], energy: 0.3, crowd: 0.7, discovery: 0.2, signature: 0.7, physical: 0.1,
    taste: 30, typical: 60, full: 120, opens: "09:30", closes: "17:00", hoursVary: true, window: ["late_morning", "afternoon"],
    crowdNote: "Our guess: packed from late morning to mid-afternoon at weekends.",
    tip: "Free. The old street that pilgrims walked to the Inner Shrine, and a lane of rebuilt wooden shops off it: akafuku rice cakes, Ise udon, grilled seafood. Okage Yokocho is open every day, usually from 9:30 and earlier over New Year (check its site for holiday hours); the shops along Oharaimachi keep their own hours.",
    cost: 0, pairs: ["ise-naiku"], sources: ["okageyokocho.com", "en.ise-kanko.jp/purpose/oharaimachi-okageyokocho/"] }),

  // ¥500 (¥700 with the art museum). 9:00 to 16:30, last entry 16:00.
  // Closed Thursdays (the next weekday after a holiday) and 29 to 31
  // December (museum.isejingu.or.jp). Its annex alone shuts on 26 March 2027.
  draft({ id: "ise-chokokan", city: c, name: "Jingu Chokokan and Agriculture Museum", nameJa: "神宮徴古館・農業館", category: "museum", lat: 34.4859, lon: 136.7249,
    station: "chokokan-mae", walk: 3, tags: ["history", "art"], energy: 0.2, crowd: 0.1, discovery: 0.7, signature: 0.35, physical: 0.2,
    taste: 35, typical: 60, full: 90, opens: "09:00", closes: "16:30",
    crowdNote: "Our guess: quiet most days.",
    tip: "¥500. The shrine's own museum: treasures made for the rebuildings and taken down after 20 years, so you can see close up what stays hidden at the shrine. Bus 51 stops outside, between the two shrines; bus 55 goes another way. Last entry 16:00. Closed Thursdays (the next weekday when Thursday is a holiday) and 29 to 31 December.",
    cost: 500, closedWeekdays: [4], closedDates: afterHoliday([4]), closedYearly: ["12-29..12-31"], pairs: ["ise-geku", "ise-naiku"], sources: ["museum.isejingu.or.jp/guide/", "sanco.co.jp/krs/stops/7253"] }),

  // Free, always open; 15 minutes from Futaminoura. The sun rises between
  // the rocks in May, June and July, in the middle on 21 June
  // (futamiokitamajinja.or.jp, FAQ).
  draft({ id: "ise-meoto-iwa", city: c, name: "Meoto Iwa, the Wedded Rocks", nameJa: "夫婦岩・二見興玉神社", category: "shrine", lat: 34.5083, lon: 136.7888,
    station: "futaminoura", walk: 15, tags: ["shrines", "nature"], energy: 0.3, crowd: 0.4, discovery: 0.3, signature: 0.65, physical: 0.2,
    taste: 20, typical: 40, full: 60, window: ["early_morning", "morning"],
    crowdNote: "Our guess: calm except at dawn around the summer solstice and in early January.",
    tip: "Free, always open. Two rocks in the sea tied together with a thick straw rope, at a small shrine on the shore. From May to July the sun rises between them, in the very middle around 21 June, at about 4:30. The rest of the year it's a pleasant short stop.",
    cost: 0, pairs: ["ise-sea-paradise"], sources: ["futamiokitamajinja.or.jp"] }),

  // ¥2,400 to ¥2,800 by date. The shortest day is 9:30 to 16:30, last entry
  // 30 minutes before; closed 13 and 14 April and 7 to 10 December 2027
  // (ise-seaparadise.com).
  draft({ id: "ise-sea-paradise", city: c, name: "Ise Sea Paradise", nameJa: "伊勢シーパラダイス", category: "aquarium", lat: 34.5074, lon: 136.7913,
    station: "futaminoura", walk: 20, tags: ["nature", "offbeat"], energy: 0.4, crowd: 0.5, discovery: 0.4, signature: 0.35, physical: 0.2,
    taste: 60, typical: 90, full: 150, opens: "09:30", closes: "16:30", hoursVary: true,
    crowdNote: "Our guess: busy with families at weekends and in school holidays.",
    tip: "¥2,400 to ¥2,800, depending on the date. A small aquarium beside the Wedded Rocks, known for how close you get to its walruses and seals. Last entry 30 minutes before closing. If you only have time for one aquarium, Toba's is much bigger.",
    cost: 2400, closedDates: ["2027-04-13", "2027-04-14", "2027-12-07", "2027-12-08", "2027-12-09", "2027-12-10"], pairs: ["ise-meoto-iwa"], sources: ["ise-seaparadise.com"] }),

  // ¥2,800. 9:30 to 17:00, 9:00 to 17:30 on 1 to 5 May and 24 July to 25
  // August; last entry 16:00; open all year; 10 minutes from Toba
  // (aquarium.co.jp/eigyo). 1,200 species, the only dugong (aquarium.co.jp/en).
  draft({ id: "ise-toba-aquarium", city: c, name: "Toba Aquarium", nameJa: "鳥羽水族館", category: "aquarium", lat: 34.4820, lon: 136.8453,
    station: "toba", walk: 10, tags: ["nature", "popculture"], energy: 0.4, crowd: 0.6, discovery: 0.2, signature: 0.65, physical: 0.2,
    taste: 75, typical: 120, full: 180, opens: "09:30", closes: "17:00", hoursVary: true,
    crowdNote: "Our guess: busiest at weekends and in school holidays, most of all by the sea otters.",
    tip: "¥2,800. In Toba, the next town from Ise. More than 1,200 species, the most in Japan by its own count, with sea otters and the only dugong in an aquarium in East Asia. Last entry is 16:00, or 16:30 from 1 to 5 May and 24 July to 25 August. The CAN bus runs here straight from the Inner Shrine, about once an hour: take the 14:14 at the latest, or the 15:34 on those longer days.",
    cost: 2800, pairs: ["ise-pearl-island"], sources: ["aquarium.co.jp/eigyo/", "aquarium.co.jp/en/", "sanco.co.jp/shuttle/shuttle03-01/"] }),

  // ¥1,650, ¥1,800 from 1 April 2027. 9:00 to 16:30 from 27 November
  // to 22 December, 17:00 or 17:30 otherwise; tickets stop 60 minutes
  // before, so the shortest visit is an hour, to start by 15:30; closed three days from the
  // second Tuesday of December; 5 minutes from Toba
  // (mikimoto-pearl-island.jp).
  draft({ id: "ise-pearl-island", city: c, name: "Mikimoto Pearl Island", nameJa: "ミキモト真珠島", category: "museum", shelter: "partly", lat: 34.4834, lon: 136.8469,
    station: "toba", walk: 5, tags: ["history", "shopping", "offbeat"], energy: 0.3, crowd: 0.4, discovery: 0.4, signature: 0.5, physical: 0.2,
    taste: 60, typical: 75, full: 110, opens: "09:00", closes: "16:30", hoursVary: true,
    crowdNote: "Our guess: calm on weekdays.",
    tip: "¥1,650, ¥1,800 from 1 April 2027. In Toba, the next town from Ise: the small island where pearls were first cultured, with a pearl museum and, every day, women divers (ama) in white showing how they gathered the shells. Check the diving times first. Tickets stop an hour before closing, as early as 15:30 in December.",
    cost: 1650, closedDates: ["2027-12-14", "2027-12-15", "2027-12-16"], pairs: ["ise-toba-aquarium"], sources: ["mikimoto-pearl-island.jp", "mikimoto-pearl-island.jp/en/"] }),
];
