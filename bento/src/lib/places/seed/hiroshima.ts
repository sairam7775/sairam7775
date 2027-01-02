import { draft, type PlaceSeed } from "./types";
import { afterHoliday } from "./holiday-shift";
import { datesFrom } from "./dates-from";

const c = "hiroshima-city";

/** The Carp's 2027 home games at Mazda Stadium, league and interleague (the
 *  dark and grey days of the club's 2027 schedule, as of 4 November 2026,
 *  linked from carp.co.jp/news/20261104_02, read 31 December 2026). Start
 *  times aren't announced yet. Away games, off days and reserve days
 *  (21–24 June, and the home reserves of 10 and 22 September) are not here. */
export const CARP_HOME_2027 = [
  "2027-03-30", "2027-03-31",
  "2027-04-01", "2027-04-06", "2027-04-07", "2027-04-13", "2027-04-14", "2027-04-15", "2027-04-16", "2027-04-17", "2027-04-18",
  "2027-04-23", "2027-04-24", "2027-04-25", "2027-04-30",
  "2027-05-01", "2027-05-02", "2027-05-07", "2027-05-08", "2027-05-09", "2027-05-11", "2027-05-12", "2027-05-13",
  "2027-05-18", "2027-05-19", "2027-05-28", "2027-05-29", "2027-05-30",
  "2027-06-04", "2027-06-05", "2027-06-06", "2027-06-15", "2027-06-16", "2027-06-17", "2027-06-18", "2027-06-19", "2027-06-20",
  "2027-06-29", "2027-06-30",
  "2027-07-01", "2027-07-02", "2027-07-03", "2027-07-04", "2027-07-09", "2027-07-10", "2027-07-11",
  "2027-07-24", "2027-07-25", "2027-07-27", "2027-07-28",
  "2027-08-06", "2027-08-07", "2027-08-08", "2027-08-13", "2027-08-14", "2027-08-15", "2027-08-17", "2027-08-18", "2027-08-19",
  "2027-08-24", "2027-08-25", "2027-08-26", "2027-08-27", "2027-08-28", "2027-08-29",
  "2027-09-11", "2027-09-12", "2027-09-17", "2027-09-18", "2027-09-19", "2027-09-20", "2027-09-23",
];

/** Hiroshima — 20 drafts. Seed values throughout; verify hours and prices. */
export const hiroshima: PlaceSeed[] = [
  draft({ id: "hir-peace-park", city: c, name: "Peace Memorial Park", nameJa: "平和記念公園", category: "memorial", lat: 34.3925, lon: 132.4525,
    station: "genbaku-domu-mae", walk: 3, tags: ["history"], energy: 0.25, crowd: 0.6, discovery: 0.05, signature: 0.95,
    taste: 30, typical: 75, full: 150,
    crowdNote: "Busy but never noisy. School groups in the morning; quiet after five.",
    tip: "Walk it slowly, north to south: the Dome, the Children's Monument, the Cenotaph, then the museum. Allow the whole morning with the museum. It is free and always open.",
    cost: 0, pairs: ["hir-atomic-dome", "hir-peace-museum", "hir-childrens-monument"], sources: ["hpmmuseum.jp"] }),

  draft({ id: "hir-atomic-dome", city: c, name: "Atomic Bomb Dome", nameJa: "原爆ドーム", category: "memorial", lat: 34.3955, lon: 132.4536,
    station: "genbaku-domu-mae", walk: 1, tags: ["history"], energy: 0.1, crowd: 0.7, discovery: 0.05, signature: 0.95,
    taste: 15, typical: 30, full: 45, window: ["before 08:30", "after 18:00"],
    crowdNote: "Coach groups from nine. At dawn or after dark it is you and the building.",
    tip: "You cannot go in; you walk around it. Come early or at night when it is lit, and stand on the far bank of the river for the view the photographs use.",
    cost: 0, pairs: ["hir-peace-park"], sources: ["wikivoyage"] }),

  // Closed 30–31 Dec (休館日 「12月30日及び31日」): hpmmuseum.jp, read 20 Nov 2026.
  draft({ id: "hir-peace-museum", city: c, name: "Peace Memorial Museum", nameJa: "広島平和記念資料館", category: "museum", lat: 34.3915, lon: 132.4530,
    station: "genbaku-domu-mae", walk: 8, tags: ["history"], energy: 0.15, crowd: 0.85, discovery: 0.05, signature: 0.95,
    taste: 60, typical: 100, full: 150, window: ["before 09:00"], opens: "08:30", closes: "18:00", hoursVary: true,
    crowdNote: "The queue to get in can be an hour by late morning; the exhibits inside are shoulder to shoulder. At 8:30 you walk straight in.",
    tip: "Two hundred yen and the reason to come to Hiroshima. It is hard. Go first thing, before you are tired, and give yourself the rest of the morning to sit by the river afterwards.",
    cost: 200, pairs: ["hir-peace-park"], closedYearly: ["12-30..12-31"], sources: ["hpmmuseum.jp"] }),

  draft({ id: "hir-childrens-monument", city: c, name: "Children's Peace Monument", nameJa: "原爆の子の像", category: "memorial", lat: 34.3935, lon: 132.4525,
    station: "genbaku-domu-mae", walk: 5, tags: ["history"], energy: 0.05, crowd: 0.6, discovery: 0.1, signature: 0.7,
    taste: 10, typical: 15, full: 30,
    crowdNote: "Groups of children ringing the bell; the glass cases of paper cranes around it.",
    tip: "Sadako Sasaki's statue, and the millions of paper cranes sent every year from schools around the world. Fold one before you come; there is a place to leave it.",
    cost: 0, pairs: ["hir-peace-park"], sources: ["wikivoyage"] }),

  // Closed 30–31 Dec (休館日 「12月30日・12月31日」): hiro-tsuitokinenkan.go.jp/visit/, read 20 Nov 2026.
  draft({ id: "hir-memorial-hall", city: c, name: "Peace Memorial Hall for the Victims", nameJa: "国立広島原爆死没者追悼平和祈念館", category: "museum", lat: 34.3920, lon: 132.4520,
    station: "genbaku-domu-mae", walk: 6, tags: ["history"], energy: 0.1, crowd: 0.3, discovery: 0.5, signature: 0.6,
    taste: 20, typical: 40, full: 60, opens: "08:30", closes: "17:00", hoursVary: true,
    crowdNote: "Quiet — most people go to the museum and miss this.",
    tip: "Free, underground, and a different register from the museum: a single circular room and the names. If the museum was too much, this is where to sit.",
    cost: 0, pairs: ["hir-peace-museum"], closedYearly: ["12-30..12-31"], sources: ["hiro-tsuitokinenkan.go.jp"] }),

  draft({ id: "hir-orizuru-tower", city: c, name: "Orizuru Tower", nameJa: "おりづるタワー", category: "viewpoint", shelter: "partly", lat: 34.3948, lon: 132.4548,
    station: "genbaku-domu-mae", walk: 2, tags: ["popculture"], energy: 0.1, crowd: 0.4, discovery: 0.3, signature: 0.5,
    taste: 30, typical: 45, full: 75, opens: "10:00", closes: "18:00",
    crowdNote: "Rarely a wait.",
    tip: "The open-air roof looks straight down on the Dome and across to Miyajima on a clear day. Expensive for what it is; the paper-crane wall you fold and drop into is the memorable part. Skip if money is tight.",
    cost: 2200, pairs: ["hir-atomic-dome"], sources: ["orizurutower.jp"] }),

  // The keep, and the museum in it, have been closed since 22 March 2026
  // (city.hiroshima.lg.jp, history/1026883/1026891/1044406.html): what is
  // left is the grounds and the rebuilt second bailey, free, whose hours
  // these are, 9:00–16:30 (17:30 April to September), shut 29–31 December
  // this winter (hiroshimacastle.jp and its /information/). The moat and
  // grounds stay open then, so no closure is stored. Read 30 December 2026.
  // A new museum beside the moat is due from 1 June 2027: look again then.
  draft({ id: "hir-castle", city: c, name: "Hiroshima Castle", nameJa: "広島城", category: "castle", lat: 34.4027, lon: 132.4593,
    station: "kamiyacho-nishi", walk: 12, tags: ["history"], energy: 0.3, crowd: 0.4, discovery: 0.3, signature: 0.5,
    taste: 30, typical: 60, full: 90, opens: "09:00", closes: "16:30", hoursVary: true,
    crowdNote: "Comfortable. Locals walk the moat path; visitors are few.",
    tip: "The keep, a 1958 reconstruction of the one the bomb destroyed, is closed: no museum and no view from the top, only its outside. Come for the moat and the grounds, which are free, and the rebuilt wooden gate and turrets of the second bailey, free to go inside. Twenty minutes from the Peace Park on foot.",
    cost: 0, pairs: ["hir-gokoku-shrine"], seasons: ["sakura"], sources: ["hiroshimacastle.jp"] }),

  draft({ id: "hir-gokoku-shrine", city: c, name: "Hiroshima Gokoku Shrine", nameJa: "広島護国神社", category: "shrine", lat: 34.4010, lon: 132.4590,
    station: "kamiyacho-nishi", walk: 12, tags: ["shrines"], energy: 0.1, crowd: 0.3, discovery: 0.5, signature: 0.3,
    taste: 10, typical: 20, full: 30,
    crowdNote: "Quiet except at New Year, when half the city comes.",
    tip: "Inside the castle grounds; the Carp baseball team prays here before each season. Ten minutes on the way to the keep.",
    cost: 0, pairs: ["hir-castle"], sources: ["wikivoyage"] }),

  // Closed 29–31 Dec (休園日 「12月29日～31日」): shukkeien.jp, read 20 Nov 2026.
  draft({ id: "hir-shukkeien", city: c, name: "Shukkeien Garden", nameJa: "縮景園", category: "garden", lat: 34.4000, lon: 132.4680,
    station: "shukkeien-mae", walk: 2, tags: ["nature"], energy: 0.2, crowd: 0.3, discovery: 0.5, signature: 0.6,
    taste: 30, typical: 50, full: 80, opens: "09:00", closes: "17:00", hoursVary: true,
    crowdNote: "Calm. Busiest for the maples in late November and still not crowded.",
    tip: "A 1620 stroll garden, rebuilt after the bomb, with a pond you cross on a rainbow-arched bridge. The best hour of quiet in Hiroshima. The prefectural art museum is next door.",
    cost: 260, seasons: ["koyo", "sakura"], pairs: ["hir-prefectural-art"], closedYearly: ["12-29..12-31"], sources: ["shukkeien.jp"] }),

  // Closed 25 Dec – 1 Jan (休館日 「年末年始 (12/25～1/1)」): hpam.jp/museum/, read 20 Nov 2026.
  draft({ id: "hir-prefectural-art", city: c, name: "Hiroshima Prefectural Art Museum", nameJa: "広島県立美術館", category: "museum", lat: 34.3997, lon: 132.4672,
    station: "shukkeien-mae", walk: 2, tags: ["art"], energy: 0.1, crowd: 0.2, discovery: 0.5, signature: 0.4,
    taste: 40, typical: 75, full: 120, opens: "09:00", closes: "17:00", closedWeekdays: [1],
    crowdNote: "Quiet.",
    tip: "Closed Mondays. Dalí's 'Dream of Venus' and a strong local collection; the third-floor window frames Shukkeien. A combined ticket with the garden is cheaper.",
    cost: 510, pairs: ["hir-shukkeien"], closedYearly: ["12-25..01-01"], sources: ["hpam.jp"] }),

  // The weekday after a holiday Monday, but open during special exhibitions: 23 March is in one (its 2027 calendar).
  draft({ id: "hir-museum-of-art", city: c, name: "Hiroshima Museum of Art", nameJa: "ひろしま美術館", category: "museum", lat: 34.3990, lon: 132.4600,
    station: "kamiyacho-higashi", walk: 5, tags: ["art"], energy: 0.1, crowd: 0.2, discovery: 0.55, signature: 0.5,
    taste: 40, typical: 75, full: 120, opens: "09:00", closes: "17:00", closedWeekdays: [1], closedDates: ["2027-01-12", "2027-05-06", "2027-07-20", "2027-09-21", "2027-10-12"],
    crowdNote: "Quiet; a few people per room.",
    tip: "Closed Mondays. A small round building with Monet, Van Gogh, Picasso — bought by a bank as a gift to the city after the war. The best small art museum in western Japan.",
    cost: 1500, pairs: ["hir-castle"], sources: ["hiroshima-museum.jp"] }),

  draft({ id: "hir-hondori", city: c, name: "Hondori", nameJa: "本通", category: "shopping", lat: 34.3930, lon: 132.4595,
    station: "hondori", walk: 1, tags: ["shopping", "food"], energy: 0.2, crowd: 0.6, discovery: 0.2, signature: 0.4,
    taste: 20, typical: 45, full: 90,
    crowdNote: "The city's main covered street; busy after work and at weekends, never a crush.",
    tip: "A kilometre of shops under a roof from the Peace Park to the department stores. Useful for a rainy hour; the okonomiyaki floors of the buildings around it are the reason to come.",
    cost: 0, pairs: ["hir-okonomimura"], sources: ["wikivoyage"] }),

  draft({ id: "hir-okonomimura", city: c, name: "Okonomimura", nameJa: "お好み村", category: "food", lat: 34.3915, lon: 132.4620,
    station: "hatchobori", walk: 5, tags: ["food"], energy: 0.05, crowd: 0.7, discovery: 0.3, signature: 0.7,
    taste: 40, typical: 60, full: 90, opens: "11:00", closes: "22:00",
    crowdNote: "Twenty-five stalls on three floors; at peak hours you wait for a counter seat, then it is fast.",
    tip: "Hiroshima okonomiyaki is layered, not mixed, with noodles inside — a different dish from Osaka's. Pick any stall with a free seat; they are all decent. Cash.",
    cost: 0, pairs: ["hir-hondori"], sources: ["okonomimura.jp"] }),

  draft({ id: "hir-ekie", city: c, name: "Ekie okonomiyaki floor", nameJa: "エキエ", category: "food", lat: 34.3978, lon: 132.4750,
    station: "hiroshima", walk: 1, tags: ["food"], energy: 0.05, crowd: 0.6, discovery: 0.3, signature: 0.4,
    taste: 30, typical: 45, full: 60, opens: "11:00", closes: "22:00",
    crowdNote: "Queues at lunchtime, quick turnover.",
    tip: "Inside the station: a floor of okonomiyaki counters, good ones, ten metres from the Shinkansen gate. The practical answer when you have forty minutes before a train.",
    cost: 0, sources: ["wikivoyage"] }),

  draft({ id: "hir-mazda-museum", city: c, name: "Mazda Museum", nameJa: "マツダミュージアム", category: "museum", lat: 34.3780, lon: 132.5038,
    station: null, walk: null, tags: ["popculture", "history"], energy: 0.1, crowd: 0.3, discovery: 0.6, signature: 0.5,
    taste: 60, typical: 90, full: 90, booking: "required", lead: 14, opens: "09:00", closes: "16:00", closedWeekdays: [0, 6],
    crowdNote: "Small guided groups; never crowded.",
    tip: "Weekday guided tours only, booked ahead online; you see the assembly line, which is the point. Twenty minutes from the station on the JR Kure line to Mukainada. For people who like factories.",
    cost: 0, sources: ["mazda.com"] }),

  draft({ id: "hir-mitaki-dera", city: c, name: "Mitaki-dera", nameJa: "三瀧寺", category: "temple", shelter: "outdoor", lat: 34.4140, lon: 132.4390,
    station: null, walk: null, tags: ["shrines", "nature"], energy: 0.5, crowd: 0.15, discovery: 0.85, signature: 0.6, physical: 0.5,
    taste: 30, typical: 60, full: 90, opens: "08:00", closes: "17:00", hoursVary: true,
    crowdNote: "A handful of locals. On November weekends, a few more.",
    tip: "A temple on a wooded hillside with three waterfalls and a pagoda moved here from Wakayama as a memorial. The best maples in Hiroshima and almost nobody knows. Fifteen minutes' walk uphill from Mitaki station.",
    cost: 0, skipIf: ["limited_mobility"], seasons: ["koyo"], sources: ["wikivoyage"] }),

  draft({ id: "hir-hijiyama", city: c, name: "Hijiyama Park", nameJa: "比治山公園", category: "park", lat: 34.3850, lon: 132.4720,
    station: null, walk: null, tags: ["nature", "art"], energy: 0.4, crowd: 0.2, discovery: 0.6, signature: 0.4, physical: 0.4,
    taste: 30, typical: 60, full: 120,
    crowdNote: "Quiet; families at weekends, cherry-blossom picnics in April.",
    tip: "A wooded hill east of the centre with the city's contemporary art museum on top and a view over the delta. A good place to walk off the Peace Park. Fifteen minutes from Hijiyama-shita tram stop, uphill.",
    cost: 0, skipIf: ["limited_mobility"], seasons: ["sakura", "koyo"], pairs: ["hir-mocha"], sources: ["wikivoyage"] }),

  // Closed 27 Dec – 1 Jan (休館日 「年末年始（12月27日—1月1日）」): hiroshima-moca.jp/moca/guide, read 20 Nov 2026.
  draft({ id: "hir-mocha", city: c, name: "Hiroshima City Museum of Contemporary Art", nameJa: "広島市現代美術館", category: "museum", lat: 34.3845, lon: 132.4735,
    station: null, walk: null, tags: ["art"], energy: 0.15, crowd: 0.2, discovery: 0.6, signature: 0.4,
    taste: 40, typical: 75, full: 120, opens: "10:00", closes: "17:00", closedWeekdays: [1], closedDates: afterHoliday([1]),
    crowdNote: "Quiet.",
    tip: "Closed Mondays. Reopened 2023 after renovation, on top of Hijiyama; a strong collection on the theme of the city. Kurokawa's building is half the reason.",
    cost: 400, pairs: ["hir-hijiyama"], closedYearly: ["12-27..01-01"], sources: ["hiroshima-moca.jp"] }),

  // Two minutes' walk from Fudoin-mae on the Astram Line: dive-hiroshima.com/en/explore/3237
  // and ja.wikipedia (不動院 (広島市), which gives the position), read 23 Nov 2026.
  draft({ id: "hir-fudoin", city: c, name: "Fudoin", nameJa: "不動院", category: "temple", shelter: "outdoor", lat: 34.427028, lon: 132.471111,
    station: "fudoin-mae", walk: 2, tags: ["shrines", "history"], energy: 0.15, crowd: 0.1, discovery: 0.9, signature: 0.5,
    taste: 15, typical: 30, full: 45, opens: "09:00", closes: "17:00",
    crowdNote: "Empty.",
    tip: "The only National Treasure building in Hiroshima that survived the bomb — a 1540 hall four kilometres from the hypocentre. Nobody comes. Astram line to Fudoin-mae, two minutes.",
    cost: 0, sources: ["wikivoyage", "dive-hiroshima.com"] }),

  // Gate open 6:10 to 19:00 (開門 6:10 閉門 19:00), the amulet office 9:00 to
  // 16:00: hiroshima-toshogu.or.jp/info/gokigan.html, read 31 Dec 2026.
  draft({ id: "hir-toshogu", city: c, name: "Hiroshima Toshogu", nameJa: "広島東照宮", category: "shrine", lat: 34.4045, lon: 132.4770,
    station: "hiroshima", walk: 10, tags: ["shrines"], energy: 0.3, crowd: 0.15, discovery: 0.7, signature: 0.4, physical: 0.3,
    taste: 15, typical: 30, full: 45, opens: "06:10", closes: "19:00",
    crowdNote: "Empty apart from local walkers.",
    tip: "Up a long staircase behind the station, with a view back over the city and a shrine that survived 1945 with its gate intact. Ten minutes from the Shinkansen — a good use of a spare half hour.",
    cost: 0, sources: ["wikivoyage"] }),

  draft({ id: "hir-kagura", city: c, name: "Hiroshima Kagura night", nameJa: "広島神楽定期公演", category: "performance", lat: 34.3940, lon: 132.4580,
    station: "kamiyacho-nishi", walk: 3, tags: ["history", "offbeat"], energy: 0.05, crowd: 0.4, discovery: 0.7, signature: 0.6,
    taste: 60, typical: 75, full: 90, window: ["after 17:30"], eveningOnly: true, opens: "19:00", closes: "20:30", closedWeekdays: [0, 1, 2, 4, 5, 6],
    crowdNote: "A few hundred seats and rarely full on an ordinary Wednesday.",
    tip: "Every Wednesday evening at the Prefectural Culture Centre: masked, drum-driven mythological dance from the mountain villages — a hero, a serpent, a great deal of smoke. Hiroshima's own tradition and the best-value ticket in the city. English synopsis on the sheet.",
    cost: 1500, booking: "recommended", lead: 7, sources: ["hiroshima-kankou.com"] }),

  draft({ id: "hir-nagarekawa", city: c, name: "Nagarekawa", nameJa: "流川", category: "district", lat: 34.3905, lon: 132.4665,
    station: "hatchobori", walk: 5, tags: ["nightlife", "food"], energy: 0.15, crowd: 0.6, discovery: 0.3, signature: 0.5,
    taste: 30, typical: 90, full: 180, window: ["after 17:30"], eveningOnly: true,
    crowdNote: "Quiet until eight, then busy until late; Friday and Saturday are the loud nights.",
    tip: "The bar district: several hundred small places across a few blocks, most of them a counter and ten stools. Grilled oysters and local sake are the order. Pick a door with a handwritten menu and go in.",
    cost: 0, pairs: ["hir-okonomimura"], sources: ["wikivoyage"] }),

  // A game is a dated event, not a place with daily hours: closed on every
  // day of 2027 without a home game (CARP_HOME_2027 above); no hours until
  // the start times are published.
  draft({ id: "hir-carp-game", city: c, name: "Carp game at Mazda Stadium", nameJa: "マツダスタジアム", category: "sport", lat: 34.3925, lon: 132.4845,
    station: "hiroshima", walk: 10, tags: ["popculture"], energy: 0.15, crowd: 0.8, discovery: 0.4, signature: 0.6,
    taste: 90, typical: 180, full: 240,
    crowdNote: "Sells out most weekends; weeknight games are easier and the atmosphere is the same.",
    tip: "Hiroshima's baseball team has the loudest, most coordinated fans in Japan, and a home game is the best evening the city has from late March to early October. Buy online ahead — the cheap outfield seats are the fun ones. Ten minutes' walk from the station along a road painted red. Home game dates for 2027 are out, but start times for 2027 aren't announced yet: check the club's schedule before you plan the day.",
    cost: 2500, booking: "required", lead: 30, closedDates: datesFrom("2027-01-01", "2027-12-31").filter((d) => !CARP_HOME_2027.includes(d)), sources: ["carp.co.jp/news/20261104_02", "carp.co.jp"] }),

  draft({ id: "hir-ogonzan", city: c, name: "Mount Ogonzan", nameJa: "黄金山", category: "viewpoint", lat: 34.3745, lon: 132.4885,
    station: null, walk: null, tags: ["nature"], energy: 0.5, crowd: 0.1, discovery: 0.9, signature: 0.4, physical: 0.5,
    taste: 30, typical: 60, full: 90, window: ["after 17:30"], eveningOnly: true,
    crowdNote: "Couples in parked cars at night; otherwise nobody.",
    tip: "A 220-metre hill south-east of the centre with the city's night view: the whole delta, the port, and the Inland Sea islands. A steep forty-minute walk up from the bottom, or a taxi to the top. Bring the walk down for the lights.",
    cost: 0, skipIf: ["limited_mobility"], sources: ["wikivoyage"] }),

  draft({ id: "hir-botanical-garden", city: c, name: "Hiroshima Botanical Garden", nameJa: "広島市植物公園", category: "garden", shelter: "partly", lat: 34.3720, lon: 132.3970,
    station: null, walk: null, tags: ["nature"], energy: 0.3, crowd: 0.2, discovery: 0.7, signature: 0.3,
    taste: 45, typical: 90, full: 150, opens: "09:00", closes: "16:30", closedWeekdays: [5],
    crowdNote: "Families at weekends; near-empty on weekdays.",
    tip: "Closed Fridays. A large hillside garden with a good greenhouse, half an hour west of the centre by JR to Itsukaichi and a bus up. A rainy-day or with-children option, not a must; the cherry avenue is real in early April.",
    cost: 510, seasons: ["sakura"], sources: ["hiroshima-bot.jp"] }),
];
