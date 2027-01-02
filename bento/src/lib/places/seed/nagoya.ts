import { draft, type PlaceSeed } from "./types";
import { afterHoliday } from "./holiday-shift";

const c = "nagoya";

/** Nagoya — 11 drafts: the castle and its rebuilt palace, the Tokugawa
 *  lords' museum and garden, Atsuta Shrine, Osu's temple and arcades, the
 *  railway and Toyota museums, the aquarium, the zoo, the tower in Sakae,
 *  and Ghibli Park in Nagakute next door. Facts from each operator's own
 *  pages, read 26 December 2026. Positions from OpenStreetMap, the tower's
 *  from ja.wikipedia. Walks from the operators where given, otherwise
 *  ESTIMATED from the map; visit lengths ours unless a page gives one.
 *  Left out: the City Science Museum (its site refuses automated reads). */
export const nagoya: PlaceSeed[] = [
  // ¥1,000 since 1 October 2026 (¥500 before; info/faq). 9:00 to 16:30,
  // the palace's door to 16:00, 10 minutes from either gate; closed 29 to
  // 31 December and 1 January (info). 1 to 1½ hours for all of it (faq).
  // The keep is closed (guide/tenshu). 5 minutes from exit 7 (home page).
  draft({ id: "ngy-castle", city: c, name: "Nagoya Castle", nameJa: "名古屋城", category: "castle", lat: 35.1850, lon: 136.8997,
    station: "nagoyajo", walk: 5, tags: ["history"], energy: 0.4, crowd: 0.6, discovery: 0.1, signature: 0.95, physical: 0.3,
    taste: 60, typical: 80, full: 110, opens: "09:00", closes: "16:30",
    crowdNote: "Our guess: busiest late morning, and at weekends.",
    tip: "¥1,000. The sight is the Honmaru Palace, the lords' residence of 1615, burned in 1945 and rebuilt with its gold-leaf screens and carved transoms. The main keep with the golden shachihoko is closed: you see it from outside. Be at the palace door by 16:00, about 10 minutes' walk from the gates. Closed 29 December to 1 January.",
    cost: 1000, closedYearly: ["12-29..01-01"], pairs: ["ngy-tokugawa-museum", "ngy-mirai-tower"], sources: ["nagoyajo.city.nagoya.jp/info/", "nagoyajo.city.nagoya.jp/info/fee", "nagoyajo.city.nagoya.jp/info/faq/", "nagoyajo.city.nagoya.jp/guide/honmarugoten/"] }),

  // ¥2,000. 10:00 to 17:00, last entry 16:30. Closed Mondays (the next
  // weekday after a holiday) and this winter 14 December to 4 January; the
  // page gives no yearly New Year rule. 60 to 90 minutes. 15 minutes from
  // exit E5 of the subway's Ozone, 10 from JR's south exit
  // (tokugawa-art-museum.jp/visitor-information).
  draft({ id: "ngy-tokugawa-museum", city: c, name: "Tokugawa Art Museum", nameJa: "徳川美術館", category: "museum", lat: 35.1837, lon: 136.9331,
    station: "ozone", walk: 15, tags: ["art", "history"], energy: 0.3, crowd: 0.3, discovery: 0.4, signature: 0.6, physical: 0.2,
    taste: 50, typical: 75, full: 100, opens: "10:00", closes: "17:00",
    crowdNote: "Our guess: quiet on weekdays.",
    tip: "¥2,000. The treasures of the Owari Tokugawa, the lords of Nagoya: swords, armour, tea things and robes. It owns the oldest scrolls of the Tale of Genji, a National Treasure, but they are not always on show: check its site. Last entry 16:30. The garden next door has its own ticket, ¥300. Closed Mondays (the next weekday when Monday is a holiday) and over New Year; this winter until 4 January.",
    cost: 2000, closedWeekdays: [1], closedDates: ["2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20", "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04", ...afterHoliday([1])], pairs: ["ngy-tokugawaen", "ngy-castle"], sources: ["tokugawa-art-museum.jp/visitor-information/"] }),

  // ¥300. 9:30 to 17:30, last entry 17:00. Closed Mondays (the next weekday
  // after a holiday) and 29 December to 1 January
  // (tokugawaen.aichi.jp/guide). Next to the museum.
  draft({ id: "ngy-tokugawaen", city: c, name: "Tokugawaen garden", nameJa: "徳川園", category: "garden", lat: 35.1848, lon: 136.9329,
    station: "ozone", walk: 15, tags: ["nature", "history"], energy: 0.3, crowd: 0.3, discovery: 0.5, signature: 0.35, physical: 0.3,
    taste: 25, typical: 40, full: 60, opens: "09:30", closes: "17:30",
    crowdNote: "Our guess: busiest for the peonies in April and the maples in late November.",
    tip: "¥300. A lord's strolling garden round a pond, with a waterfall and a stream, next to the Tokugawa Art Museum. Peonies in April, irises around the start of June, maples in late November. Last entry 17:00. Closed Mondays (the next weekday when Monday is a holiday) and 29 December to 1 January.",
    cost: 300, closedWeekdays: [1], closedDates: afterHoliday([1]), closedYearly: ["12-29..01-01"], pairs: ["ngy-tokugawa-museum"], sources: ["tokugawaen.aichi.jp/guide/index.html", "tokugawaen.aichi.jp"] }),

  // Free, with no hours on its pages. 7 minutes from Jingu Nishi or
  // Temma-cho, 8 from JR Atsuta (atsutajingu.or.jp/jingu/access). Founded
  // about 1,900 years ago; the sword (en/intro).
  draft({ id: "ngy-atsuta", city: c, name: "Atsuta Shrine", nameJa: "熱田神宮", category: "shrine", lat: 35.1254, lon: 136.9093,
    station: "atsuta-jingu-nishi", walk: 7, tags: ["shrines", "history", "nature"], energy: 0.2, crowd: 0.4, discovery: 0.2, signature: 0.7, physical: 0.2,
    taste: 30, typical: 50, full: 80,
    crowdNote: "Our guess: calm most days, packed in the first days of January.",
    tip: "Free. One of Japan's great shrines, about 1,900 years old by tradition, in its own wood. It is the home of the sword Kusanagi, one of the three imperial treasures. From Nagoya station the cheapest way is JR to Atsuta (¥200, 8 minutes), then 8 minutes on foot.",
    cost: 0, pairs: ["ngy-osu"], sources: ["atsutajingu.or.jp/en/intro/", "atsutajingu.or.jp/jingu/access/"] }),

  // The temple is beside exit 2 of Osu Kannon station (osu-kannon.jp/access).
  // The arcades: osu.nagoya. Shops' hours are their own; ours to plan by.
  draft({ id: "ngy-osu", city: c, name: "Osu Kannon and the Osu arcades", nameJa: "大須観音・大須商店街", category: "street", shelter: "partly", lat: 35.1597, lon: 136.8993,
    station: "osu-kannon", walk: 2, tags: ["shopping", "food", "shrines"], energy: 0.4, crowd: 0.6, discovery: 0.3, signature: 0.6, physical: 0.2,
    taste: 40, typical: 80, full: 150, opens: "11:00", closes: "19:00",
    crowdNote: "Our guess: busy on weekend afternoons.",
    tip: "Free. A big temple hall by the station, rebuilt in 1970, then covered streets of old clothes, electronics, sweets and street food. Shops keep their own hours; Bento plans this for 11:00 to 19:00, which is our guess.",
    cost: 0, pairs: ["ngy-atsuta", "ngy-mirai-tower"], sources: ["osu-kannon.jp/access/index.html", "osu.nagoya"] }),

  // ¥1,200. 10:00 to 17:30, last entry 17:00. Closed 28 December to 1
  // January and most Tuesdays: the dates are its own calendars'
  // (facilities/_pdf/calendar_2026.pdf and _2027.pdf), which open 27 April,
  // 4 May, 10 August, 21 September and 23 November 2027 and run to MARCH
  // 2028: add the next year's by then. 2 minutes from Kinjo-futo (access).
  draft({ id: "ngy-scmaglev", city: c, name: "SCMaglev and Railway Park", nameJa: "リニア・鉄道館", category: "museum", lat: 35.0489, lon: 136.8512,
    station: "kinjo-futo", walk: 2, tags: ["history", "art"], energy: 0.4, crowd: 0.5, discovery: 0.3, signature: 0.6, physical: 0.2,
    taste: 75, typical: 120, full: 180, opens: "10:00", closes: "17:30",
    crowdNote: "Our guess: families at weekends and in school holidays.",
    tip: "¥1,200. JR Central's hall of real trains, 39 of them, from steam engines to the first Shinkansen and a maglev that set a speed record. The Shinkansen driving simulator is ¥500 more. Last entry 17:00. Closed most Tuesdays and 28 December to 1 January; its calendar shows the Tuesdays it opens.",
    cost: 1200, closedYearly: ["12-28..01-01"],
    closedDates: ["2027-01-05", "2027-01-12", "2027-01-19", "2027-01-26", "2027-02-02", "2027-02-09", "2027-02-16", "2027-02-24", "2027-03-02", "2027-03-09", "2027-03-16", "2027-03-23", "2027-03-30",
      "2027-04-06", "2027-04-13", "2027-04-20", "2027-05-11", "2027-05-18", "2027-05-25", "2027-06-01", "2027-06-08", "2027-06-15", "2027-06-22", "2027-06-29", "2027-07-06", "2027-07-13", "2027-07-20", "2027-07-27",
      "2027-08-03", "2027-08-17", "2027-08-24", "2027-08-31", "2027-09-07", "2027-09-14", "2027-09-28", "2027-10-05", "2027-10-12", "2027-10-19", "2027-10-26", "2027-11-02", "2027-11-09", "2027-11-16", "2027-11-24", "2027-11-30", "2027-12-07", "2027-12-14", "2027-12-21",
      "2028-01-04", "2028-01-11", "2028-01-18", "2028-01-25", "2028-02-01", "2028-02-08", "2028-02-15", "2028-02-22", "2028-02-29", "2028-03-07", "2028-03-14", "2028-03-21", "2028-03-28"],
    pairs: [], sources: ["museum.jr-central.co.jp/facilities/", "museum.jr-central.co.jp/access/"] }),

  // ¥1,000. 9:30 to 17:00, last entry 16:30. Closed Mondays (the next day
  // after a holiday) and over New Year (tcmit.org/visit). Its calendar, to
  // MAY 2027, gives this winter's dates and four maintenance days
  // (visit/calendar); no yearly New Year rule, so next winter's need adding.
  // 10 minutes from Kamejima (visit/access).
  draft({ id: "ngy-toyota-museum", city: c, name: "Toyota Commemorative Museum of Industry and Technology", nameJa: "トヨタ産業技術記念館", category: "museum", lat: 35.1825, lon: 136.8765,
    station: "kamejima", walk: 10, tags: ["history", "art"], energy: 0.4, crowd: 0.3, discovery: 0.4, signature: 0.5, physical: 0.2,
    taste: 75, typical: 120, full: 180, opens: "09:30", closes: "17:00",
    crowdNote: "Our guess: quiet on weekdays, apart from school groups.",
    tip: "¥1,000. Toyota began with looms: a brick mill about a century old, where staff still run the machines, then a hall on how cars are made, from casting to assembly. Last entry 16:30. Closed Mondays (the next day when Monday is a holiday) and over New Year, this winter 26 December to 4 January; also 2 to 5 February 2027. Its site has a calendar.",
    cost: 1000, closedWeekdays: [1], closedDates: ["2026-12-26", "2026-12-27", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03", "2027-02-02", "2027-02-03", "2027-02-04", "2027-02-05", ...afterHoliday([1])], pairs: [], sources: ["tcmit.org/visit/", "tcmit.org/visit/calendar/", "tcmit.org/english/visit/admission/", "tcmit.org/english/visit/access/"] }),

  // ¥2,030. 9:30 to 17:30; to 17:00 December to mid-March, 20:00 in Golden
  // Week and the summer; last entry an hour before. Closed Mondays (the
  // next day after a holiday), but open every day in Golden Week, July to
  // September, New Year and the spring holidays (nagoyaaqua.jp/faq, fee).
  // Bento keeps those Mondays closed. 18 to 22 January 2027 is shut too, by
  // its calendar, which runs to MARCH 2027 (calendar). Walk ESTIMATED.
  draft({ id: "ngy-aquarium", city: c, name: "Port of Nagoya Public Aquarium", nameJa: "名古屋港水族館", category: "aquarium", lat: 35.0910, lon: 136.8780,
    station: "nagoyako", walk: 6, tags: ["nature"], energy: 0.4, crowd: 0.6, discovery: 0.2, signature: 0.5, physical: 0.2,
    taste: 90, typical: 150, full: 210, opens: "09:30", closes: "17:00", hoursVary: true,
    crowdNote: "Our guess: busiest at weekends and in the summer holidays.",
    tip: "¥2,030. Orcas, belugas and a dolphin show (20 minutes, a few times a day), then tanks that follow the sea from Japan to the Antarctic. Last entry an hour before closing. Closed Mondays (the next day when Monday is a holiday), but open every day in Golden Week, July to September and the New Year and spring holidays. Shut 18 to 22 January 2027.",
    cost: 2030, closedWeekdays: [1], closedDates: ["2027-01-19", "2027-01-20", "2027-01-21", "2027-01-22", ...afterHoliday([1])], pairs: [], sources: ["nagoyaaqua.jp/fee/", "nagoyaaqua.jp/faq/", "nagoyaaqua.jp/calendar/"] }),

  // ¥800. 9:00 to 16:50, last entry 16:30; some animals go in from about
  // 16:00. Closed Mondays (the next weekday after a holiday) and 29
  // December to 1 January (higashiyama.city.nagoya.jp/01_annai/01_01kaien).
  // Walk ESTIMATED.
  draft({ id: "ngy-zoo", city: c, name: "Higashiyama Zoo and Botanical Gardens", nameJa: "東山動植物園", category: "park", shelter: "partly", lat: 35.1565, lon: 136.9760,
    station: "higashiyama-koen", walk: 5, tags: ["nature"], energy: 0.6, crowd: 0.5, discovery: 0.3, signature: 0.4, physical: 0.4,
    taste: 90, typical: 150, full: 240, opens: "09:00", closes: "16:50",
    crowdNote: "Our guess: families at weekends.",
    tip: "¥800. A big zoo and botanical garden on one ticket, with koalas, gorillas and about 450 kinds of animal. Last entry 16:30, and some animals go in from about 16:00. Closed Mondays (the next weekday when Monday is a holiday) and 29 December to 1 January.",
    cost: 800, closedWeekdays: [1], closedDates: afterHoliday([1]), closedYearly: ["12-29..01-01"], pairs: [], sources: ["higashiyama.city.nagoya.jp/01_annai/01_01kaien/"] }),

  // ¥1,300. 10:00 to 21:00, last entry 20:40; to 21:40 on Saturdays, last
  // entry 21:20 (nagoya-tv-tower.co.jp/fee). To 28 February 2027 the deck
  // shuts from 16:00 to 17:00 (16:30 to 17:30 from 12 January, 17:00 to
  // 18:00 in February) and the evening is ¥1,800, a light show
  // (news/202611011053). Shut 25 to 27 January 2027 (news/202611261695),
  // and about two days every year. 3 minutes from Sakae. Oasis 21's roof is closed 4
  // November 2026 to 30 April 2027, parts below to the end of July
  // (sakaepark.co.jp/?p=8135).
  draft({ id: "ngy-mirai-tower", city: c, name: "Chubu Electric Power Mirai Tower", nameJa: "中部電力 MIRAI TOWER", category: "viewpoint", shelter: "indoor", lat: 35.1723, lon: 136.9083,
    station: "nagoya-sakae", walk: 3, tags: ["nature", "nightlife"], energy: 0.2, crowd: 0.4, discovery: 0.2, signature: 0.45, physical: 0.1,
    taste: 25, typical: 40, full: 60, window: ["evening"], opens: "10:00", closes: "21:00",
    crowdNote: "Our guess: busiest around sunset.",
    tip: "¥1,300 for the deck. The 1954 television tower in the park at Sakae, now an Important Cultural Property; best after dark. Until 28 February 2027 evenings are a light show at ¥1,800, and the deck shuts for an hour before it, from between 16:00 and 17:00. Last entry 20:40. Shut 25 to 27 January 2027. Next door is Oasis 21, the bus terminal under a glass roof of water: its roof is closed for works until 30 April 2027, but it's still lit every night.",
    cost: 1300, closedDates: ["2027-01-25", "2027-01-26", "2027-01-27"], pairs: ["ngy-castle", "ngy-osu"], sources: ["nagoya-tv-tower.co.jp/fee/", "nagoya-tv-tower.co.jp/news/202611261695/", "nagoya-tv-tower.co.jp/news/202611011053/", "sakaepark.co.jp/?p=8135"] }),

  // Timed tickets, bought ahead: the all-areas pass ¥7,300 on weekdays and
  // ¥7,800 at weekends, the Standard ¥3,300 and ¥3,800; on sale on the 10th
  // two months before. The Grand Warehouse within an hour of the ticket's
  // time (ghibli-park.jp/en/ticket). 10:00 to 17:00, from 9:00 at weekends.
  // The dates are its calendar's to SEPTEMBER 2027, Tuesdays apart; two
  // holiday Tuesdays it opens (23 February, 4 May) stay closed here
  // (en/calendar). In Nagakute. Walk ESTIMATED.
  draft({ id: "ngy-ghibli-park", city: c, name: "Ghibli Park", nameJa: "ジブリパーク", category: "park", shelter: "partly", lat: 35.1736, lon: 137.0893,
    station: "ai-chikyuhaku-kinen-koen", walk: 10, tags: ["popculture", "art", "nature"], energy: 0.6, crowd: 0.6, discovery: 0.2, signature: 0.8, physical: 0.4,
    taste: 180, typical: 270, full: 390, opens: "10:00", closes: "17:00",
    booking: "required", lead: 60,
    crowdNote: "Our guess: busiest at weekends and in school holidays; entry is by timed ticket.",
    tip: "Buy a timed ticket ahead: they go on sale on the 10th, two months before. The Standard pass (¥3,300 on weekdays, ¥3,800 at weekends) covers three of the five areas: the Grand Warehouse, Mononoke Village and the Valley of Witches. The Premium pass (¥7,300 or ¥7,800) covers all five and the houses inside. Enter the Grand Warehouse within an hour of your time. No rides like a theme park: you walk through the films' buildings, spread across a big park. Closed most Tuesdays and some other days: check its calendar.",
    cost: 3300, closedWeekdays: [2],
    closedDates: ["2026-12-28", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03", "2027-02-24", "2027-05-06", "2027-06-14", "2027-06-16", "2027-06-17", "2027-06-18", "2027-06-19", "2027-06-20", "2027-06-21"],
    pairs: [], sources: ["ghibli-park.jp/en/ticket/", "ghibli-park.jp/en/calendar/", "ghibli-park.jp/en/directions/"] }),
];
