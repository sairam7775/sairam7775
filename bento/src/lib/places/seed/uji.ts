import { draft, type PlaceSeed } from "./types";
import { afterHoliday } from "./holiday-shift";

const c = "uji";

/** Uji — 8 drafts: Byodoin's Phoenix Hall, the oldest shrine building in
 *  Japan, the Tale of Genji museum, a city tea house, and the river,
 *  islands and tea-shop street between them. Facts from Byodoin's site,
 *  Uji city's Genji museum pages and the Uji tourism association
 *  (kyoto-uji-kankou.or.jp), read December 2026. Positions from
 *  OpenStreetMap. Walks from those pages where given, otherwise ESTIMATED
 *  from the map. Seed values throughout. */
export const uji: PlaceSeed[] = [
  // ¥700 for the garden and the Hoshokan museum; the garden 8:45 to 17:30
  // (entry to 17:15), the museum 9:00 to 17:00 (entry to 16:45), every
  // day. Inside the Phoenix Hall: ¥300 more, 9:30 to 16:10, 35 people
  // every 20 minutes, first come; on 28 December 2026 only from 12:30.
  // No New Year closing (byodoin.or.jp, guide page and December notices). Built 1052 from Fujiwara no Yorimichi's villa;
  // World Heritage 1994 (kyoto-uji-kankou.or.jp/tourism.html). Walk ESTIMATED.
  draft({ id: "uji-byodoin", city: c, name: "Byodoin", nameJa: "平等院", category: "temple", lat: 34.8895, lon: 135.8075,
    station: "uji", walk: 10, tags: ["history", "art"], energy: 0.3, crowd: 0.8, discovery: 0.1, signature: 0.9, physical: 0.2,
    taste: 30, typical: 60, full: 90, opens: "08:45", closes: "17:30",
    crowdNote: "Tour groups from mid-morning, and packed in the autumn colour; calm at opening.",
    tip: "¥700 for the garden and the museum. The Phoenix Hall of 1052, the temple on the ¥10 coin, reflected in its pond, with the hall's original bronze phoenixes and carved musician bodhisattvas in the museum. Going inside the hall costs ¥300 more, in groups of 35 every 20 minutes from 9:30 to 16:10, first come: get a slot early. The museum closes at 17:00, last entry 16:45; the garden takes people until 17:15.",
    cost: 700, closedWeekdays: [], pairs: ["uji-omotesando", "uji-tonoshima"], sources: ["byodoin.or.jp/guide/", "byodoin.or.jp", "kyoto-uji-kankou.or.jp/tourism.html"] }),

  // Free to walk. The approach to Byodoin lined with tea merchants
  // (kyoto-uji-kankou.or.jp). Walk ESTIMATED.
  draft({ id: "uji-omotesando", city: c, name: "Byodoin Omotesando", nameJa: "平等院表参道", category: "street", lat: 34.8898, lon: 135.8060,
    station: "uji", walk: 8, tags: ["food", "shopping"], energy: 0.2, crowd: 0.7, discovery: 0.2, signature: 0.5, physical: 0.1,
    taste: 15, typical: 30, full: 60,
    crowdNote: "Busy at weekends; shops keep their own hours.",
    tip: "Free. The short street to Byodoin, lined with old tea merchants selling Uji matcha, sencha and green-tea sweets; many shops let you taste.",
    cost: 0, closedWeekdays: [], pairs: ["uji-byodoin"], sources: ["kyoto-uji-kankou.or.jp", "kyoto-uji-kankou.or.jp/tourism.html"] }),

  // Free. Its main hall, a National Treasure, built in the late Heian
  // period, is the oldest shrine building standing in Japan; World Heritage
  // (kyoto-uji-kankou.or.jp/tourism.html). Its office opens at 9:00 and it
  // is 20 minutes from JR Uji (ujikamijinja.jp, visiting and map pages); the
  // gates close at 16:00 (walkerplus.com, discoverkyoto.com). They open
  // earlier than 9:00: not stored.
  draft({ id: "uji-ujigami", city: c, name: "Ujigami Shrine", nameJa: "宇治上神社", category: "shrine", lat: 34.8921, lon: 135.8115,
    station: "uji", walk: 20, tags: ["shrines", "history"], energy: 0.2, crowd: 0.3, discovery: 0.4, signature: 0.6, physical: 0.2,
    taste: 10, typical: 20, full: 30, opens: "09:00", closes: "16:00",
    crowdNote: "Quiet compared with Byodoin.",
    tip: "Free. A small World Heritage shrine across the river whose main hall, built in the late Heian period, is the oldest shrine building still standing in Japan. The gates close at 16:00.",
    cost: 0, closedWeekdays: [], pairs: ["uji-ujijinja", "uji-genji-museum"], sources: ["ujikamijinja.jp", "kyoto-uji-kankou.or.jp/tourism.html", "discoverkyoto.com/places-go/ujigami-jinja/"] }),

  // Free. Once one shrine with Ujigami Shrine; on the site said to be the
  // palace of Uji no Wakiiratsuko (kyoto-uji-kankou.or.jp/tourism.html).
  // Walk ESTIMATED.
  draft({ id: "uji-ujijinja", city: c, name: "Uji Shrine", nameJa: "宇治神社", category: "shrine", lat: 34.8909, lon: 135.8104,
    station: "uji", walk: 15, tags: ["shrines"], energy: 0.1, crowd: 0.3, discovery: 0.5, signature: 0.3, physical: 0.2,
    taste: 10, typical: 15, full: 25,
    crowdNote: "Quiet.",
    tip: "Free. The lower of Uji's two old shrines, by the river, on the site said to be the palace of a 5th-century prince; until 1868 it and Ujigami Shrine were one.",
    cost: 0, closedWeekdays: [], pairs: ["uji-ujigami"], sources: ["kyoto-uji-kankou.or.jp/tourism.html"] }),

  // ¥600. 9:00 to 17:00, last entry 16:30. Closed Mondays (the next day
  // after a Monday holiday) and over the New Year: in 2026–27 open to
  // 27 December, then 2 and 3 January. 15 minutes from JR Uji
  // (city.uji.kyoto.jp/site/genji/, home, 62918 and spot pages).
  draft({ id: "uji-genji-museum", city: c, name: "Tale of Genji Museum", nameJa: "宇治市源氏物語ミュージアム", category: "museum", lat: 34.8941, lon: 135.8102,
    station: "uji", walk: 15, tags: ["history", "art"], energy: 0.2, crowd: 0.3, discovery: 0.4, signature: 0.45, physical: 0.1,
    taste: 30, typical: 60, full: 90, opens: "09:00", closes: "17:00",
    crowdNote: "Quiet on weekdays.",
    tip: "¥600. A museum of the world of The Tale of Genji, whose last ten chapters are set in Uji, with models of Heian houses and costume and a short film. Last entry 30 minutes before closing. Closed Mondays and from 28 December to 1 January.",
    cost: 600, closedWeekdays: [1], closedDates: afterHoliday([1], "next day"), closedYearly: ["12-28..01-01"], pairs: ["uji-ujigami"], sources: ["city.uji.kyoto.jp/site/genji/", "city.uji.kyoto.jp/site/genji/62918.html", "kyoto-uji-kankou.or.jp/uji/others/spot/index.html"] }),

  // The city tea house: matcha with a sweet ¥1,500, about 20 to 30
  // minutes, 10:00 to 16:00, the last matcha at 15:30. Booked seats first, by
  // the day before; walk-ins if a seat is free. Closed 21 December to 9
  // January and the last weekday of each month (kyoto-uji-kankou.or.jp,
  // taihoan.html and its April 2026 FAQ). Walk ESTIMATED.
  draft({ id: "uji-taihoan", city: c, name: "Taiho-an tea house", nameJa: "市営茶室 対鳳庵", category: "food", lat: 34.8890, lon: 135.8087,
    station: "uji", walk: 12, tags: ["food", "history"], energy: 0.1, crowd: 0.3, discovery: 0.5, signature: 0.4, physical: 0.2,
    taste: 30, typical: 30, full: 45, opens: "10:00", closes: "16:00",
    crowdNote: "Seats ten at a time; you may wait at busy times.",
    tip: "¥1,500 for a bowl of Uji matcha and a sweet, made in front of you in a tea room by the river; about 20 to 30 minutes, the last at 15:30. Book online by the day before: people who walk in get a seat only if one is free, with a ticket from the tourist centre opposite. Closed 21 December to 9 January and on the last weekday of every month.",
    cost: 1500, booking: "recommended", lead: 1, closedWeekdays: [], closedYearly: ["12-21..01-09"], pairs: ["uji-byodoin", "uji-tonoshima"], sources: ["kyoto-uji-kankou.or.jp/taihoan.html", "kyoto-uji-kankou.or.jp/pdf/taihoan-faq202604.pdf"] }),

  // ¥500. Entry 10:00 to 16:00, closed at times for ceremonies; 30 minutes
  // from JR Uji (uji-koushouji.jp/access). Rebuilt in 1649, a Zen temple with a white Chinese-style gate,
  // reached up the Kotozaka slope, red maples in autumn
  // (kyoto-uji-kankou.or.jp/tourism.html).
  draft({ id: "uji-koshoji", city: c, name: "Koshoji", nameJa: "興聖寺", category: "temple", lat: 34.8895, lon: 135.8134,
    station: "uji", walk: 30, tags: ["history", "nature"], energy: 0.3, crowd: 0.4, discovery: 0.6, signature: 0.35, physical: 0.3,
    taste: 15, typical: 30, full: 45, opens: "10:00", closes: "16:00", seasons: ["koyo"],
    crowdNote: "Busy on the Kotozaka in the autumn colour.",
    tip: "¥500. A Zen temple rebuilt in 1649 with a white Chinese-style gate, reached up the Kotozaka, a gently climbing path under maples that turn red in autumn. It closes at times for temple ceremonies.",
    cost: 500, closedWeekdays: [], pairs: ["uji-ujigami"], sources: ["uji-koushouji.jp/access/", "kyoto-uji-kankou.or.jp/tourism.html"] }),

  // Free. The islands in the Uji River (Prefectural Uji Park), with a
  // stone pagoda about 15 m high raised in 1286 by the priest Eison
  // (kyoto-uji-kankou.or.jp/tourism.html). Position APPROXIMATE; walk
  // ESTIMATED.
  draft({ id: "uji-tonoshima", city: c, name: "Tonoshima island and the stone pagoda", nameJa: "塔の島・浮島十三重石塔", category: "park", lat: 34.8893, lon: 135.8096,
    station: "uji", walk: 13, tags: ["nature", "history"], energy: 0.2, crowd: 0.3, discovery: 0.4, signature: 0.4, physical: 0.2,
    taste: 10, typical: 20, full: 30,
    crowdNote: "Quiet except in cherry season.",
    tip: "Free. Small islands in the fast green Uji River between Byodoin and the shrines, linked by footbridges, with a stone pagoda of 1286, about 15 m tall, one of the largest in Japan.",
    cost: 0, closedWeekdays: [], pairs: ["uji-byodoin", "uji-ujijinja"], sources: ["kyoto-uji-kankou.or.jp/tourism.html"] }),
];
