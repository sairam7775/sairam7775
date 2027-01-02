import { draft, type PlaceSeed } from "./types";
import { afterHoliday } from "./holiday-shift";

const c = "kanazawa";

/** Kanazawa — 10 drafts: the garden and castle, the geisha and samurai
 *  quarters, the market and the temples. Facts from the places' own pages,
 *  Kanazawa's and Ishikawa's tourism sites, and japan-guide.com. Read
 *  December 2026. Positions from OpenStreetMap (© OpenStreetMap
 *  contributors, ODbL). Seed values throughout. Walks marked ESTIMATED are
 *  from the map.
 *
 *  Left out: the 21st Century Museum of Contemporary Art, closed from
 *  6 May 2027 to March 2028 for building work. */
export const kanazawa: PlaceSeed[] = [
  // Walk ESTIMATED: the Katsurazaka gate, up the slope from the stop.
  draft({ id: "kzw-kenrokuen", city: c, name: "Kenrokuen Garden", nameJa: "兼六園", category: "garden", lat: 36.5624, lon: 136.6624,
    station: "kenrokuen-shita", walk: 5, tags: ["nature", "history"], energy: 0.3, crowd: 0.7, discovery: 0.05, signature: 0.95, physical: 0.3,
    taste: 45, typical: 90, full: 150, window: ["before 10:00"], opens: "08:00", closes: "17:00", hoursVary: true,
    crowdNote: "Tour groups fill the paths by the pond from mid-morning; the first hour is calm in every season.",
    tip: "Adults ¥320. One of Japan's three most celebrated gardens, beautiful under snow too, when ropes hold up the pines. Last entry 30 minutes before closing. From March to mid-October it opens an hour earlier and closes an hour later.",
    cost: 320, closedWeekdays: [], seasons: ["sakura", "koyo"], pairs: ["kzw-castle"], sources: ["kenrokuen.or.jp/information/", "shiro-niwa.pref.ishikawa.lg.jp/kenrokuen-garden/info.html"] }),

  // Walk ESTIMATED: to the Ishikawa-mon gate.
  draft({ id: "kzw-castle", city: c, name: "Kanazawa Castle Park", nameJa: "金沢城公園", category: "castle", shelter: "outdoor", lat: 36.5657, lon: 136.6595,
    station: "kenrokuen-shita", walk: 5, tags: ["history"], energy: 0.4, crowd: 0.4, discovery: 0.2, signature: 0.65, physical: 0.3,
    taste: 30, typical: 60, full: 105, opens: "08:00", closes: "17:00", hoursVary: true,
    crowdNote: "The grounds are wide and rarely feel busy, even when Kenrokuen across the road does.",
    tip: "The grounds are free; the rebuilt storehouse and turrets, open 9:00 to 16:30, charge a small fee. White walls with lead-tiled roofs, and stone walls of many different styles. From March to mid-October the park opens an hour earlier and closes an hour later.",
    cost: 0, closedWeekdays: [], seasons: ["sakura"], pairs: ["kzw-kenrokuen", "kzw-oyama-shrine"], sources: ["pref.ishikawa.jp/siro-niwa/kanazawajou/", "japan-guide.com/e/e4202.html"] }),

  draft({ id: "kzw-higashi-chaya", city: c, name: "Higashi Chaya District", nameJa: "ひがし茶屋街", category: "district", lat: 36.5726, lon: 136.6667,
    station: "hashibacho", walk: 5, tags: ["history", "shopping", "food"], energy: 0.3, crowd: 0.7, discovery: 0.1, signature: 0.9, physical: 0.2,
    taste: 30, typical: 75, full: 120, window: ["before 10:00", "after 17:00"],
    crowdNote: "Busiest from late morning to mid-afternoon. Early, or at dusk when the lamps come on, the lanes are quiet, though the shops are shut.",
    tip: "Free to walk. Wooden teahouses where geisha still entertain, now with gold-leaf shops and tea rooms between them. Shops keep roughly 10:00 to 17:00. People live and work here, so keep voices down and ask before taking a photo of anyone.",
    cost: 0, closedWeekdays: [], pairs: ["kzw-shima"], sources: ["kanazawa-kankoukyoukai.or.jp/spot/detail_10212.html", "japan-guide.com/e/e4206.html"] }),

  draft({ id: "kzw-shima", city: c, name: "Shima Teahouse", nameJa: "志摩", category: "museum", lat: 36.5726, lon: 136.6669,
    station: "hashibacho", walk: 6, tags: ["history", "art"], energy: 0.2, crowd: 0.4, discovery: 0.4, signature: 0.55, physical: 0.2,
    taste: 15, typical: 30, full: 50, opens: "09:30", closes: "17:00", hoursVary: true,
    crowdNote: "Small rooms, so it feels full around midday; the first half hour is the calmest.",
    tip: "Adults ¥500. A geisha house kept as it was, with the rooms where guests were entertained. Open half an hour longer from March to November.",
    cost: 500, closedWeekdays: [], pairs: ["kzw-higashi-chaya"], sources: ["hot-ishikawa.jp/spot/detail_5253.html", "japan-guide.com/e/e4206.html"] }),

  draft({ id: "kzw-omicho", city: c, name: "Omicho Market", nameJa: "近江町市場", category: "market", shelter: "indoor", lat: 36.5719, lon: 136.6558,
    station: "musashigatsuji", walk: 1, tags: ["food", "shopping"], energy: 0.3, crowd: 0.8, discovery: 0.1, signature: 0.75, physical: 0.2,
    taste: 30, typical: 60, full: 90, opens: "09:00", closes: "17:30", manyClosedWeekdays: [0, 3],
    crowdNote: "Packed around lunch, with long queues for seafood bowls; go before 10:30 or after 14:00.",
    tip: "Free. Kanazawa's kitchen for 300 years, known for crab in winter and sweet shrimp. Each shop keeps its own hours and days off, and many close on Sundays, Wednesdays, holidays and over New Year.",
    cost: 0, closedWeekdays: [], sources: ["ohmicho-ichiba.com", "japan-guide.com/e/e4207.html"] }),

  // Walk ESTIMATED.
  draft({ id: "kzw-nagamachi", city: c, name: "Nagamachi Samurai District", nameJa: "長町武家屋敷跡", category: "street", lat: 36.5636, lon: 136.6508,
    station: "korinbo", walk: 5, tags: ["history"], energy: 0.2, crowd: 0.4, discovery: 0.2, signature: 0.65, physical: 0.2,
    taste: 20, typical: 40, full: 70,
    crowdNote: "Quiet at either end of the day; small groups come through around midday.",
    tip: "Free to walk. Lanes of earthen walls and canals where samurai families lived. From December the walls are hung with straw mats against the snow.",
    cost: 0, closedWeekdays: [], pairs: ["kzw-nomura"], sources: ["japan-guide.com/e/e4204.html"] }),

  // Walk ESTIMATED.
  draft({ id: "kzw-nomura", city: c, name: "Nomura Samurai House", nameJa: "武家屋敷跡 野村家", category: "museum", lat: 36.5641, lon: 136.6500,
    station: "korinbo", walk: 7, tags: ["history", "nature"], energy: 0.2, crowd: 0.4, discovery: 0.3, signature: 0.6, physical: 0.2,
    taste: 20, typical: 35, full: 50, opens: "08:30", closes: "16:30", hoursVary: true, closedYearly: ["12-26..12-27", "01-01..01-02"],
    crowdNote: "Busiest around midday; before 10:00 the garden room is often empty.",
    tip: "Adults ¥550, rising to ¥750 in April. A samurai family's house with a small, much-admired garden of old stones and a stream. Last entry 30 minutes before closing; open an hour longer from April to September.",
    cost: 550, closedWeekdays: [], pairs: ["kzw-nagamachi"], sources: ["kanazawa-kankoukyoukai.or.jp/spot/detail_50073.html", "japan-guide.com/e/e4204.html"] }),

  draft({ id: "kzw-suzuki-museum", city: c, name: "D.T. Suzuki Museum", nameJa: "鈴木大拙館", category: "museum", lat: 36.5578, lon: 136.6611,
    station: "honda-machi", walk: 4, tags: ["art", "offbeat"], energy: 0.1, crowd: 0.2, discovery: 0.6, signature: 0.5, physical: 0.1,
    taste: 25, typical: 45, full: 75, opens: "09:30", closes: "17:00", closedYearly: ["12-29..01-03"],
    crowdNote: "Nearly always calm; that is the point of it.",
    tip: "Adults ¥310. A small museum about the writer who brought Zen to the West, built around a still pool of water made for sitting by. Last entry 30 minutes before closing. Closed on Mondays (the next weekday when Monday is a holiday).",
    cost: 310, closedWeekdays: [1], closedDates: afterHoliday([1]), sources: ["kanazawa-museum.jp/daisetz/access.html"] }),

  // Walk ESTIMATED.
  draft({ id: "kzw-oyama-shrine", city: c, name: "Oyama Shrine", nameJa: "尾山神社", category: "shrine", lat: 36.5660, lon: 136.6554,
    station: "minami-cho", walk: 4, tags: ["shrines", "history"], energy: 0.2, crowd: 0.3, discovery: 0.4, signature: 0.5, physical: 0.2,
    taste: 10, typical: 25, full: 40,
    crowdNote: "Rarely busy outside New Year.",
    tip: "Free and always open. Its gate has stained glass in the top floor, a Dutch-influenced oddity from 1875, lit up after dark.",
    cost: 0, closedWeekdays: [], pairs: ["kzw-castle"], sources: ["japan-guide.com/e/e4203.html"] }),

  draft({ id: "kzw-myoryuji", city: c, name: "Myoryuji (Ninja Temple)", nameJa: "妙立寺", category: "temple", shelter: "indoor", lat: 36.5554, lon: 136.6490,
    station: "hirokoji", walk: 5, tags: ["history", "offbeat"], energy: 0.3, crowd: 0.5, discovery: 0.3, signature: 0.6, physical: 0.4,
    taste: 45, typical: 60, full: 75, booking: "required", lead: 14, opens: "09:00", closes: "16:00", closedYearly: ["01-01..01-02"],
    crowdNote: "Tours are timed and limited, so it is never a crush.",
    worthIf: ["you like hidden doors and trick staircases"], skipIf: ["limited_mobility"],
    tip: "Adults ¥1,300. Not a ninja's temple: a place of worship built with hidden stairs and traps to protect the lords. By guided tour only. Book by phone (076-241-0888), up to a month ahead. Children below school age aren't admitted. Also closed on some ceremony days.",
    cost: 1300, closedWeekdays: [], sources: ["myouryuji.or.jp/reservation/", "myouryuji.or.jp/67.html", "japan-guide.com/e/e4205.html"] }),
];
