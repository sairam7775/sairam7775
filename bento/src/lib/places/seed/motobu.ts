import { afterHoliday } from "./holiday-shift";
import { draft, type PlaceSeed } from "./types";

const c = "motobu";

/** Motobu's drafted places (with Nakijin Castle next door), read on 24
 *  December 2026 from the pages their comments name. A stub until verified,
 *  and Okinawa stays a stub on live until flights reach it. Positions: the
 *  aquarium and the castle from Wikidata; Bise from OpenStreetMap (the
 *  village, approximate). Ocean Expo Park's garden, museum and dolphin
 *  theatre and Kouri Island were read on 25 December 2026; their positions
 *  are OpenStreetMap's and their walks ESTIMATED from the map.
 *
 *  The park shuts its south side on Wednesdays (the next weekday when that
 *  Wednesday is a holiday), a trial from 1 July 2026 to 31 March 2027
 *  (oki-park.jp/kaiyohaku/info/31). Stored for every Wednesday: check in
 *  April 2027 whether it goes on. The aquarium stays open. */
export const motobu: PlaceSeed[] = [
  // ¥2,180 adult (churaumi.okinawa/en/guide/info/). Off season 08:30–18:30,
  // last admission 17:30; longer in the peak seasons (Golden Week, late July,
  // August: 08:30–20:00 or 21:00), so hoursVary with the off-season hours.
  // No scheduled closing days until 31 March 2027, typhoons apart; open over
  // New Year 08:30–18:30 (/hour/). About 10 minutes' walk from the
  // Kinen-koen-mae stop (/access/).
  draft({ id: "mtb-churaumi-aquarium", city: c, name: "Okinawa Churaumi Aquarium", nameJa: "沖縄美ら海水族館", category: "aquarium", lat: 26.6944, lon: 127.8779,
    station: "kinen-koen-mae", walk: 10, tags: ["nature"], energy: 0.3, crowd: 0.8, discovery: 0.05, signature: 0.95, physical: 0.3,
    taste: 60, typical: 120, full: 180, opens: "08:30", closes: "18:30", hoursVary: true,
    crowdNote: "Our guess: busiest from late morning to mid-afternoon.",
    tip: "¥2,180. Whale sharks and manta rays in the Kuroshio Sea tank, one of the world's largest. Last admission 17:30 (later in Golden Week, late July and August). The last Yanbaru Express bus back to Naha leaves Kinen-koen-mae at 17:15, so a day trip by bus leaves before closing time. Typhoons can close it at short notice.",
    cost: 2180, pairs: ["mtb-bise-fukugi", "mtb-okichan-theater"], sources: ["churaumi.okinawa/en/guide/info/", "churaumi.okinawa/en/guide/hour/", "churaumi.okinawa/en/guide/access/", "yanbaru-expressbus.com/timetable/"] }),

  // Free, a lived-in village: about 1 km of lanes lined with fukugi trees
  // out to Bise Point (motobu-ka.com/tourist_info/tourist_info-post-687/);
  // about 10 minutes' walk from the aquarium (fukugi-namiki.com), so about
  // 20 from the Kinen-koen-mae stop.
  draft({ id: "mtb-bise-fukugi", city: c, name: "Bise Fukugi tree-lined lanes", nameJa: "備瀬のフクギ並木", category: "street", lat: 26.703, lon: 127.8844,
    station: "kinen-koen-mae", walk: 20, tags: ["nature", "offbeat"], energy: 0.3, crowd: 0.4, discovery: 0.4, signature: 0.6, physical: 0.3,
    taste: 30, typical: 60, full: 90,
    crowdNote: "Our guess: quieter early and late in the day.",
    tip: "Free. Lanes under old fukugi trees planted as windbreaks round the houses, about 1 km out to Bise Point and the sea. People live here, so please be considerate. Bicycles can be rented in the village.",
    cost: 0, pairs: ["mtb-churaumi-aquarium"], sources: ["motobu-ka.com/tourist_info/tourist_info-post-687/", "fukugi-namiki.com/find/fukugi/"] }),

  // ¥1,000 adult since 1 September 2025; 08:00–18:00, last entry 17:30;
  // 1 May–31 August until 19:00 (last 18:30); open every day (the history
  // centre beside it has its own closures); no eating or drinking inside the
  // walls; cherry blossom festival 30 January–7 February 2027
  // (nakijinjoseki-osi.jp news). In Nakijin village, next to Motobu. From
  // the entrance stop about 1 km uphill: 15 minutes.
  draft({ id: "mtb-nakijin-castle", city: c, name: "Nakijin Castle ruins", nameJa: "今帰仁城跡", category: "castle", shelter: "outdoor", lat: 26.6908, lon: 127.9303,
    station: "nakijin-castle-entrance", walk: 15, tags: ["history"], energy: 0.4, crowd: 0.3, discovery: 0.4, signature: 0.7, physical: 0.4,
    taste: 30, typical: 60, full: 90, opens: "08:00", closes: "18:00", hoursVary: true,
    crowdNote: "Our guess: quiet most of the year. Busy at the cherry blossom festival (late January to early February).",
    tip: "¥1,000. The winding stone walls of a 13th–15th-century castle in Nakijin village, a World Heritage site with views to the sea. Last entry 17:30 (an hour later from May to August, when it stays open longer). No eating or drinking inside the walls. Okinawa's earliest cherry blossoms, in late January and early February. The last Yanbaru Express bus to Naha leaves the entrance stop at 16:58, before last entry.",
    cost: 1000, pairs: [], sources: ["nakijinjoseki-osi.jp", "yanbaru-expressbus.com/timetable/"] }),

  // 8:30–17:30, last entry 17:00; ¥760, under 16 free (oki-park.jp
  // inst/38/39 and info/32). Closed Wednesdays (above).
  draft({ id: "mtb-dream-center", city: c, name: "Tropical Dream Center", nameJa: "美ら島植物園（熱帯ドリームセンター）", category: "garden", shelter: "partly", lat: 26.6857, lon: 127.8765,
    station: "kinen-koen-mae", walk: 12, tags: ["nature"], energy: 0.2, crowd: 0.2, discovery: 0.4, signature: 0.4, physical: 0.2,
    taste: 30, typical: 60, full: 90, opens: "08:30", closes: "17:30",
    closedWeekdays: [3], closedDates: afterHoliday([3]),
    crowdNote: "Our guess: much quieter than the aquarium.",
    tip: "¥760, cash only; free for children up to junior high school. Ocean Expo Park's greenhouses of orchids, tropical fruit and giant water lilies. Last entry 17:00. Closed on Wednesdays, or on the next weekday when that Wednesday is a public holiday. That is announced until 31 March 2027; check after that.",
    cost: 760, pairs: ["mtb-churaumi-aquarium"], sources: ["oki-park.jp/kaiyohaku/inst/38/39", "oki-park.jp/kaiyohaku/info/31", "oki-park.jp/kaiyohaku/info/32"] }),

  // 8:30–17:30, last entry 17:00; ¥190, the planetarium included (oki-park.jp
  // info/31 and info/32). Shows half-hourly or so, 9:00 to 16:30, no going in
  // or out during one (info/33). Closed Wednesdays (above).
  draft({ id: "mtb-oceanic-culture-museum", city: c, name: "Oceanic Culture Museum and Planetarium", nameJa: "海洋文化館 プラネタリウム", category: "museum", lat: 26.6903, lon: 127.878,
    station: "kinen-koen-mae", walk: 5, tags: ["history"], energy: 0.2, crowd: 0.2, discovery: 0.5, signature: 0.35, physical: 0.1,
    taste: 30, typical: 60, full: 90, opens: "08:30", closes: "17:30",
    closedWeekdays: [3], closedDates: afterHoliday([3]),
    crowdNote: "Our guess: quiet, busier when it rains.",
    tip: "¥190, cash only; free for children up to junior high school. Full-size canoes from across the Pacific, and a planetarium with 30-minute shows from 9:00 to 16:30. You can't enter once a show has started. Last entry 17:00. Closed on Wednesdays, or on the next weekday when that Wednesday is a public holiday. That is announced until 31 March 2027; check after that.",
    cost: 190, pairs: ["mtb-churaumi-aquarium"], sources: ["oki-park.jp/kaiyohaku/inst/35/37", "oki-park.jp/kaiyohaku/info/31", "oki-park.jp/kaiyohaku/info/32", "oki-park.jp/kaiyohaku/info/33"] }),

  // Free, 8:30–17:30 (to 19:00 on the aquarium's long summer days). The
  // Wednesday list (info/31) names it neither open nor shut, though the
  // dolphin lagoon and turtles beside it are open. Shows 10:30, 11:30, 13:00, 15:00,
  // 17:00 (info/33). No dolphin show 4–9 January 2027, for repairs
  // (inst/77): stored closed, though the turtles and manatees stay open.
  draft({ id: "mtb-okichan-theater", city: c, name: "Okichan Theater dolphin show", nameJa: "オキちゃん劇場", category: "aquarium", shelter: "partly", lat: 26.6928, lon: 127.8759,
    station: "kinen-koen-mae", walk: 10, tags: ["nature"], energy: 0.3, crowd: 0.7, discovery: 0.1, signature: 0.6, physical: 0.2,
    taste: 30, typical: 45, full: 75, opens: "08:30", closes: "17:30", hoursVary: true, closedDates: ["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07", "2027-01-08", "2027-01-09"],
    crowdNote: "Our guess: seats fill before the late-morning and early-afternoon shows.",
    tip: "Free. Dolphins jump with the blue sea behind them. Shows at 10:30, 11:30, 13:00, 15:00 and 17:00: plan your visit around one. The 17:00 show ends too late for the last Yanbaru Express bus to Naha, at 17:15. The sea turtles and manatees beside it are free too. No dolphin show from 4 to 9 January 2027.",
    cost: 0, pairs: ["mtb-churaumi-aquarium"], sources: ["oki-park.jp/kaiyohaku/inst/77", "oki-park.jp/kaiyohaku/info/33", "oki-park.jp/kaiyohaku/info/31"] }),

  // 10:00–18:00, last entry 17:30; ¥1,000 from 16 up; open all year, storms
  // apart (kouri-oceantower.com/facility.html).
  draft({ id: "mtb-kouri-ocean-tower", city: c, name: "Kouri Ocean Tower", nameJa: "古宇利オーシャンタワー", category: "viewpoint", shelter: "partly", lat: 26.7001, lon: 128.0242,
    station: "kouri-ocean-tower-stop", walk: 2, tags: ["nature"], energy: 0.2, crowd: 0.5, discovery: 0.2, signature: 0.6, physical: 0.1,
    taste: 30, typical: 60, full: 90, opens: "10:00", closes: "18:00",
    crowdNote: "Our guess: busiest around midday.",
    tip: "¥1,000. A cart drives you up through the garden to a tower 82 m above the sea, looking over Kouri Bridge, with a museum of more than 10,000 shells. Last entry 17:30. Buses are few: check the time of the next one when you arrive. The last island bus that meets a Yanbaru Express to the aquarium or Naha leaves here at 16:15. Storms can close it.",
    cost: 1000, pairs: ["mtb-kouri-beach"], sources: ["kouri-oceantower.com/facility.html", "kouri-oceantower.com", "yanbaru-expressbus.com/santosen/"] }),

  // Open ground, free; toilets, showers and rentals (kouri-oceantower.com/
  // kouri-island.html).
  draft({ id: "mtb-kouri-beach", city: c, name: "Kouri Beach and Kouri Bridge", nameJa: "古宇利ビーチ", category: "nature", lat: 26.6945, lon: 128.0207,
    station: "kouri-sorahashi", walk: 5, tags: ["nature"], energy: 0.3, crowd: 0.6, discovery: 0.2, signature: 0.75, physical: 0.2,
    taste: 30, typical: 60, full: 120,
    crowdNote: "Our guess: busy on summer afternoons, quiet in winter.",
    tip: "Free. White sand and clear green-blue water at the foot of the long bridge to Kouri Island, with toilets, showers and rentals. You can watch the sunset from here if you have a car: the last bus that meets a Yanbaru Express to the aquarium leaves Sorahashi at 16:30, and the last straight to Naha at 17:05.",
    cost: 0, pairs: ["mtb-kouri-ocean-tower"], sources: ["kouri-oceantower.com/kouri-island.html", "tokyobus.jp/okinawa/one-city-bus05"] }),

  // Tinu Beach, open ground, free on foot; the car parks charge
  // (kouri-oceantower.com/kouri-island.html).
  draft({ id: "mtb-kouri-heart-rock", city: c, name: "Heart Rock (Tinu Beach)", nameJa: "ハートロック（ティーヌ浜）", category: "nature", lat: 26.7135, lon: 128.0145,
    station: "tokei-hama", walk: 8, tags: ["nature", "popculture"], energy: 0.3, crowd: 0.6, discovery: 0.3, signature: 0.6, physical: 0.4,
    taste: 15, typical: 30, full: 60,
    crowdNote: "Our guess: queues for photos around midday.",
    tip: "Free; the car parks charge. Two rocks in the shallows, cut by the waves into the shape of a heart, on a small beach at the north end of Kouri Island. The bus goes one way round the island, so from here the next stop is the Ocean Tower. The last island bus that meets a Yanbaru Express to the aquarium or Naha leaves at 16:10.",
    cost: 0, pairs: ["mtb-kouri-ocean-tower"], sources: ["kouri-oceantower.com/kouri-island.html", "yanbaru-expressbus.com/santosen/"] }),

  // Junglia Okinawa, read 25 December 2026 (junglia.jp: ticket, access and
  // opening-hours pages). ¥8,800 for visitors, 12 and up; residents ¥6,930
  // with proof of address. 10:00–17:00 (to 18:00, 28 December–3 January).
  // Closed Mondays from January 2027, "except holidays and busy periods".
  // The dates to 26 April are the park's calendar, which runs to 30 April;
  // the May and June ones are PROVISIONAL, by that rule: check them, and add
  // July onwards, as the park publishes each month (four months ahead).
  // No station: the one public bus from Motobu (the Orion Hotel) runs on
  // Fridays, weekends and holidays, 12:10 out and 14:50 back, and is listed
  // only to the end of February 2027; the better-timed ones are for hotel
  // guests. An edge from Naha alone would send people staying in Motobu
  // through Naha. In Nakijin village; position from OpenStreetMap.
  draft({ id: "mtb-junglia", city: c, name: "Junglia Okinawa", nameJa: "ジャングリア沖縄", category: "park", lat: 26.6415, lon: 127.9705,
    station: null, walk: null, tags: ["nature"], energy: 0.7, crowd: 0.6, discovery: 0.2, signature: 0.6, physical: 0.5,
    taste: 240, typical: 360, full: 360, opens: "10:00", closes: "17:00", hoursVary: true,
    closedDates: ["2027-01-18", "2027-01-25", "2027-02-01", "2027-02-08", "2027-03-01", "2027-03-08", "2027-03-15", "2027-04-05", "2027-04-12", "2027-04-19", "2027-04-26",
      "2027-05-10", "2027-05-17", "2027-05-24", "2027-05-31", "2027-06-07", "2027-06-14", "2027-06-21", "2027-06-28"],
    crowdNote: "Our guess: busiest at weekends and in the school holidays.",
    tip: "¥8,800 for a day ticket (¥4,950 from 13:00); Japan residents pay ¥6,930 with proof of address. A theme park of dinosaur rides and jungle adventures in the forest near Nakijin. Closed on most Mondays: check the park's calendar, posted about four months ahead. Rides can stop without notice in bad weather. From Motobu, go by car or taxi, about 30 minutes. On a day trip from Naha, take the direct buses both ways, about two hours each. The last two back leave 30 and 90 minutes after the usual 17:00 closing; the first of them takes no bookings and can fill up.",
    cost: 8800, pairs: [], sources: ["junglia.jp/ticket", "junglia.jp/access", "junglia.jp/opening-hours", "tokyobus.jp/okinawa"] }),
];
