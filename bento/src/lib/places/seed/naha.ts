import { draft, type PlaceSeed } from "./types";
import { afterHoliday } from "./holiday-shift";

const c = "naha";

/** Naha's drafted places, read on 23 December 2026 from the pages their
 *  comments name (and Codex's reading of them). Stays at stub coverage until
 *  eight are verified, and Naha stays a stub on live until flights reach it.
 *  Positions from Wikidata, except the market and Tsuboya (approximate, from
 *  the street map; no Wikidata position). */
export const naha: PlaceSeed[] = [
  // ¥1,000 adult from 23 November 2026, the same with or without the main
  // hall; 08:30–18:00 in winter (last admission 17:30), longer in summer;
  // main-hall slots by reservation (oki-park.jp/shurijo/info/14, /info/15/,
  // /ticket_guide/11413). From Shuri Station about 20 minutes to the
  // Suimuikan rest centre, 5 to Shureimon and 15 more to the paid area's
  // gate (the ticket guide's figures), so 40 here.
  draft({ id: "nah-shuri-castle", city: c, name: "Shuri Castle", nameJa: "首里城", category: "castle", lat: 26.217, lon: 127.7195,
    station: "shuri", walk: 40, tags: ["history"], energy: 0.5, crowd: 0.7, discovery: 0.1, signature: 0.95, physical: 0.4,
    taste: 45, typical: 90, full: 150, opens: "08:30", closes: "18:00", hoursVary: true,
    crowdNote: "Tour groups from mid-morning; the first hour is quietest.",
    tip: "The Ryukyu kings' palace, rebuilt after the 2019 fire; the main hall reopened in November 2026. One ticket (¥1,000) covers the paid area with or without the main hall. To go inside the main hall, reserve a timed slot: slots open at 13:00 on the 1st of the month two months before, and same-day slots go if any are left; pick a slot 40–50 minutes after you reach Shuri Station, as the walk up to the paid area takes about 40 minutes. Last admission 17:30 in winter. The way up from the station is a steady climb.",
    cost: 1000, pairs: ["nah-tamaudun"], sources: ["oki-park.jp/shurijo/info/14", "oki-park.jp/shurijo/info/15/", "oki-park.jp/shurijo/ticket_guide/11413"] }),

  // ¥300, daily 09:00–18:00, last admission 17:30 (city.naha.okinawa.jp
  // cultural sites page); about 15 minutes' walk from Shuri Station.
  draft({ id: "nah-tamaudun", city: c, name: "Tamaudun", nameJa: "玉陵", category: "history", shelter: "outdoor", lat: 26.2183, lon: 127.7147,
    station: "shuri", walk: 15, tags: ["history"], energy: 0.3, crowd: 0.2, discovery: 0.5, signature: 0.6, physical: 0.2,
    taste: 15, typical: 25, full: 40, opens: "09:00", closes: "18:00",
    crowdNote: "Quiet; a few minutes' walk from the castle.",
    tip: "¥300. The royal mausoleum of the Ryukyu kings, stone tombs built like a house; a World Heritage site. Last admission 17:30. Pairs naturally with Shuri Castle.",
    cost: 300, pairs: ["nah-shuri-castle"], sources: ["city.naha.okinawa.jp/kurasitetuduki/sankaku-kyoudou/1002706/1002707.html", "visitokinawajapan.com/discover/world-heritage-top/tamaudun-royal-mausoleum/"] }),

  // A street, free; Kenchomae at the west end, Makishi at the east. Pin at
  // Wikidata's point, about 8 minutes from Makishi. Shop hours vary.
  draft({ id: "nah-kokusai-dori", city: c, name: "Kokusai-dori", nameJa: "国際通り", category: "street", lat: 26.216, lon: 127.6873,
    station: "makishi", walk: 8, tags: ["shopping", "food"], energy: 0.3, crowd: 0.7, discovery: 0.1, signature: 0.7, physical: 0.2,
    taste: 20, typical: 60, full: 120,
    crowdNote: "Busiest in the evening and on Sunday afternoons, when part of it closes to cars.",
    tip: "Free. Naha's main street, about 1.6 km from Kenchomae to Makishi: souvenir shops, Okinawan food and side arcades. The street is always open; shops keep their own hours, most from about 10:00 into the evening.",
    cost: 0, pairs: ["nah-makishi-market", "nah-tsuboya"], sources: ["visitokinawajapan.com/plan-your-trip/recommended-trips/three-day-main-island/"] }),

  // The rebuilt First Makishi Public Market: building 08:00–22:00, shop hours
  // vary and food orders end earlier. Closed the fourth Sunday of the month
  // except December, 1–3 January, and lunar 16–17 July (the Obon days).
  // 9 minutes from Makishi, 10 from Miebashi (city.naha.okinawa.jp market
  // guide). The 2027 fourth Sundays are below, with Obon's 17–18 August
  // 2027 (lunar 16–17 July, the Okinawa Meteorological Observatory's 2027
  // calendar, as Codex read it). Pin: Naha City's own map link.
  draft({ id: "nah-makishi-market", city: c, name: "First Makishi Public Market", nameJa: "第一牧志公設市場", category: "market", shelter: "indoor", lat: 26.2146, lon: 127.6883,
    station: "makishi", walk: 9, tags: ["food", "shopping"], energy: 0.3, crowd: 0.6, discovery: 0.3, signature: 0.7, physical: 0.1,
    taste: 20, typical: 45, full: 75, opens: "08:00", closes: "22:00",
    closedYearly: ["01-01..01-03"],
    closedDates: ["2027-01-24", "2027-02-28", "2027-03-28", "2027-04-25", "2027-05-23", "2027-06-27", "2027-07-25", "2027-08-17", "2027-08-18", "2027-08-22", "2027-09-26", "2027-10-24", "2027-11-28"],
    crowdNote: "Busiest at lunch and in the evening.",
    tip: "Free to walk in. Fish, meat and Okinawan produce downstairs; buy fish there and have it cooked at an upstairs restaurant for a small charge. Shop hours vary and food orders end before the building closes. Closed the fourth Sunday of every month except December, 1–3 January, and two days at Okinawan Obon (16–17 of the seventh lunar month).",
    cost: 0, pairs: ["nah-kokusai-dori", "nah-tsuboya"], sources: ["city.naha.okinawa.jp/business/sangyou/1003586/1003595/1003597.html"] }),

  // A pottery street, free; about 10 minutes from Makishi. The visit is the
  // street; shop and museum hours are their own (visitokinawajapan.com).
  draft({ id: "nah-tsuboya", city: c, name: "Tsuboya Yachimun Street", nameJa: "壺屋やちむん通り", category: "street", lat: 26.2125, lon: 127.6915,
    station: "makishi", walk: 10, tags: ["art", "shopping", "history"], energy: 0.3, crowd: 0.3, discovery: 0.5, signature: 0.5, physical: 0.2,
    taste: 15, typical: 40, full: 75,
    crowdNote: "Quiet compared with Kokusai-dori.",
    tip: "Free. Naha's pottery quarter since the 17th century: a stone-paved street of potters' shops and old kilns. Shops keep their own hours, generally about 10:00–18:00.",
    cost: 0, pairs: ["nah-kokusai-dori", "nah-makishi-market"], sources: ["visitokinawajapan.com/travel-inspiration/visiting-tsuboya-yachimun-street/"] }),

  // Grounds open all day, free; about 15 minutes' walk from Asahibashi
  // (naminouegu.jp, naha-navi.or.jp).
  draft({ id: "nah-naminoue-shrine", city: c, name: "Naminoue Shrine", nameJa: "波上宮", category: "shrine", lat: 26.2206, lon: 127.6714,
    station: "asahibashi", walk: 15, tags: ["shrines", "history"], energy: 0.3, crowd: 0.4, discovery: 0.3, signature: 0.6, physical: 0.2,
    taste: 15, typical: 25, full: 40,
    crowdNote: "Busy at New Year; otherwise calm.",
    tip: "Free. Okinawa's chief shrine, on a cliff above Naminoue Beach; the view of it from the beach below is the classic one.",
    cost: 0, pairs: [], sources: ["naminouegu.jp/korea.html", "naha-navi.or.jp/en/sightseeing/naminoue-shrine/"] }),

  // ¥200 09:00–18:00, ¥300 18:00–21:00 (lit up); closed Wednesdays, the next
  // day when a Wednesday is a holiday (fksn-okinawa.jp). About 10 minutes
  // from Kenchomae.
  // The day after a holiday Wednesday; Okinawa Memorial Day, 23 June, counted too, as at Shikina-en (the city's page says only holiday): 2027's dates.
  draft({ id: "nah-fukushuen", city: c, name: "Fukushuen", nameJa: "福州園", category: "garden", lat: 26.218, lon: 127.6759,
    station: "kenchomae", walk: 10, tags: ["nature"], energy: 0.2, crowd: 0.2, discovery: 0.5, signature: 0.4, physical: 0.1,
    taste: 15, typical: 30, full: 45, opens: "09:00", closes: "21:00",
    closedWeekdays: [3], closedDates: ["2027-05-06", "2027-06-24", "2027-08-12", "2027-11-04"],
    crowdNote: "Rarely busy.",
    tip: "¥200 by day; ¥300 from 18:00, when the garden is lit up. A Chinese garden built for Naha's sister city, Fuzhou. Closed Wednesdays; when a Wednesday is a holiday it opens and closes the next day instead.",
    cost: 200, pairs: [], sources: ["fksn-okinawa.jp/about/", "fksn-okinawa.jp/"] }),

  // History exhibition ¥530, art collection ¥400 separately; 09:00–18:00,
  // later on Fridays and Saturdays; closed Mondays (the next day when a
  // Monday is a holiday) and 29 December – 3 January (okimu.jp guide).
  // 10 minutes from Omoromachi.
  draft({ id: "nah-museum", city: c, name: "Okinawa Prefectural Museum & Art Museum", nameJa: "沖縄県立博物館・美術館", category: "museum", lat: 26.2266, lon: 127.6941,
    station: "omoromachi", walk: 10, tags: ["history", "art"], energy: 0.3, crowd: 0.2, discovery: 0.3, signature: 0.6, physical: 0.2,
    taste: 40, typical: 90, full: 150, opens: "09:00", closes: "18:00",
    closedWeekdays: [1], closedDates: afterHoliday([1]), closedYearly: ["12-29..01-03"],
    crowdNote: "Quiet on weekday mornings.",
    tip: "¥530 for the history exhibition, Okinawa from prehistory through the Ryukyu Kingdom to today; the art collection is ¥400 more. Open later on Fridays and Saturdays. Closed Mondays and 29 December – 3 January; when a Monday is a public holiday, a substitute holiday or Okinawa Memorial Day (23 June), it opens and closes on the next weekday that isn't a holiday instead.",
    cost: 530, pairs: [], sources: ["okimu.jp/guide/information/", "okimu.jp/sp/en/guide/access/"] }),

  // ¥400; 09:00–18:00 (last entry 17:30), October to March until 17:30 (last
  // 17:00): the winter hours stored. Closed Wednesdays, the next day when a
  // Wednesday is a national holiday or Okinawa Memorial Day, 23 June (the
  // city's page; Article 4 of its regulation for Tamaudun and Shikina-en):
  // the Thursdays after 2027's such Wednesdays are listed (5 May, 23 June,
  // 11 August, 3 November), and those Wednesdays stay closed here though the
  // garden opens. A strolling garden round a pond. Position from Wikidata; the gate
  // is a couple of minutes from the stop.
  draft({ id: "nah-shikinaen", city: c, name: "Shikina-en", nameJa: "識名園", category: "garden", lat: 26.2042, lon: 127.7153,
    station: "shikinaen-mae", walk: 5, tags: ["history", "nature"], energy: 0.2, crowd: 0.2, discovery: 0.5, signature: 0.6, physical: 0.2,
    taste: 30, typical: 45, full: 75, opens: "09:00", closes: "17:30", hoursVary: true,
    closedWeekdays: [3], closedDates: ["2027-05-06", "2027-06-24", "2027-08-12", "2027-11-04"],
    crowdNote: "Our guess: rarely busy.",
    tip: "¥400. The Ryukyu kings' second residence and its garden, a World Heritage site: a path round a pond, with the view changing as you walk. Last entry 17:00, half an hour later from April to September. Closed Wednesdays; when a Wednesday is a public holiday or Okinawa Memorial Day (23 June) it opens and closes the next day instead.",
    cost: 400, pairs: [], sources: ["city.naha.okinawa.jp/kurasitetuduki/sankaku-kyoudou/1002706/1002707.html", "www1.g-reiki.net/naha/reiki_honbun/q902RG00001136.html", "daiichibus.jp/map/PriceSearch"] }),
];
