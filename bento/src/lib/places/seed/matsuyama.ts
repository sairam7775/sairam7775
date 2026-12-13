import { draft, type PlaceSeed } from "./types";

const c = "matsuyama";

/** Matsuyama — 8 drafts: the castle on its hill above the centre, the
 *  French-style villa below it, and Dogo: the two public baths, the
 *  arcade between them and the tram, the castle-ruin park, the shrine up
 *  its steps and Ishite-ji. Facts from the places' own sites, the city's
 *  pages and the prefecture's tourism site, read December 2026. Positions
 *  from OpenStreetMap; Asuka-no-yu's APPROXIMATE. Walks from the places'
 *  own access pages where given, otherwise ESTIMATED from the map. Seed
 *  values throughout. Left out: the Shiki Memorial Museum (its closing
 *  days change by season with no fixed weekday) and the Saka no Ue no
 *  Kumo Museum (closing days only on a calendar). */
export const matsuyama: PlaceSeed[] = [
  // The keep: 9:00 to 17:00, to 17:30 in August and 16:30 in December and
  // January (the shortest, stored); last entry 30 minutes before closing.
  // Closed the third Wednesday of December for cleaning (a weekday rule
  // closedYearly can't hold: the tip says so). Keep ¥520 (matsuyamajo.jp/
  // guide/). 10 minutes' walk from the ropeway's top station (its access
  // page); paths up on foot take 30 to 40 minutes. Wheelchairs can reach
  // the main enclosure with two or three helpers but cannot enter the keep,
  // which has steep stairs and no lift (the city's castle FAQ, updated 31
  // August 2026). The chairlift is closed for works 12 January to 4 March
  // 2027; the ropeway runs (the city's notice of 2 December 2026).
  draft({ id: "mty-castle", city: c, name: "Matsuyama Castle", nameJa: "松山城", category: "castle", lat: 33.8457, lon: 132.7655,
    station: "chojagana-ru", walk: 10, skipIf: ["limited_mobility", "wheelchair", "step_free"], tags: ["history"], energy: 0.5, crowd: 0.4, discovery: 0.2, signature: 0.9, physical: 0.5,
    taste: 60, typical: 90, full: 150, opens: "09:00", closes: "16:30", hoursVary: true,
    crowdNote: "Busiest late morning at weekends; the ropeway queues then too.",
    tip: "Keep ¥520; the ropeway up ¥270 one way, ¥520 return (the chairlift beside it stops in rain and sometimes for works). One of Japan's original castle keeps, on a hill in the middle of the city, with views to the Inland Sea. From the top station it is a 10-minute walk up to the keep. The keep has steep stairs and no wheelchair access. Last entry 30 minutes before closing. Closed the third Wednesday of December.",
    cost: 520, closedWeekdays: [], pairs: ["mty-bansuiso"], sources: ["matsuyamajo.jp/guide/", "matsuyamajo.jp/guide/access.html"] }),

  // Hours: 9:00 to 18:00 (may change for events). Closed Mondays, open on a
  // Monday holiday. ¥400. An Important Cultural Property. Okaido tram stop
  // 5 minutes' walk (bansuisou.org/information/). Built in 1922 as the
  // villa of Count Hisamatsu Sadakoto (matsuyama-sightseeing.com, the
  // city's tourism site).
  draft({ id: "mty-bansuiso", city: c, name: "Bansuiso", nameJa: "萬翠荘", category: "museum", lat: 33.8425, lon: 132.7682,
    station: "okaido", walk: 5, tags: ["history", "art"], energy: 0.2, crowd: 0.2, discovery: 0.5, signature: 0.4, physical: 0.2,
    taste: 20, typical: 40, full: 60, opens: "09:00", closes: "18:00",
    crowdNote: "Quiet.",
    tip: "¥400. A French-style mansion of 1922 on the castle hill's lower slope, built for Count Hisamatsu, descendant of Matsuyama's lords; an Important Cultural Property, with stained glass and exhibitions inside. Closed Mondays, but open on a Monday holiday.",
    cost: 400, closedWeekdays: [1], pairs: ["mty-castle"], sources: ["bansuisou.org/information/", "matsuyama-sightseeing.com/spot/6-2/"] }),

  // Bath only (Kami-no-yu, ground floor): ¥700, 6:00 to 23:00, last entry
  // 22:30. Upstairs rest rooms cost more and close earlier. The repair
  // work finished on 20 December 2024 (dogo.jp/onsen/honkan). Closed all
  // day for its yearly cleaning on 1 December 2026 (dogo.jp news 4416,
  // and the city's closure page). Bath rules from dogo.jp/manners: wash
  // first, no swimwear, no photos in the changing room or bath.
  draft({ id: "mty-dogo-honkan", city: c, name: "Dogo Onsen Honkan", nameJa: "道後温泉本館", category: "onsen", lat: 33.8521, lon: 132.7864,
    station: "dogo-onsen", walk: 5, tags: ["onsen", "history"], energy: 0.2, crowd: 0.6, discovery: 0.1, signature: 0.95, physical: 0.1,
    taste: 30, typical: 50, full: 60, opens: "06:00", closes: "23:00",
    crowdNote: "Queues in the evening and at weekends; quietest first thing in the morning.",
    tip: "¥700 for the ground-floor bath, which allows an hour inside, changing included; ¥1,300 and up with a rest room upstairs and tea. The old wooden public bathhouse at the heart of Dogo, fully open again since its repairs ended in December 2024. Wash before you get in; no swimsuits, and no photos in the baths or changing rooms. Last entry 30 minutes before closing. Closed one day a year for cleaning, early in December.",
    cost: 700, closedWeekdays: [], closedYearly: ["12-01"], pairs: ["mty-haikara-dori"], sources: ["dogo.jp/onsen/honkan", "dogo.jp/news/4416.html"] }),

  // Bath only (ground floor): ¥610, 6:00 to 23:00, last entry 22:30; spring
  // water neither heated nor diluted (dogo.jp/onsen/asuka). Closed all day
  // for its yearly cleaning on 2 December 2026 (dogo.jp news 4416).
  draft({ id: "mty-asuka-no-yu", city: c, name: "Dogo Onsen Asuka-no-yu", nameJa: "道後温泉別館 飛鳥乃湯泉", category: "onsen", lat: 33.8507, lon: 132.7862,
    station: "dogo-onsen", walk: 5, tags: ["onsen"], energy: 0.2, crowd: 0.4, discovery: 0.3, signature: 0.5, physical: 0.1,
    taste: 30, typical: 60, full: 90, opens: "06:00", closes: "23:00",
    crowdNote: "Calmer than the Honkan.",
    tip: "¥610 for the ground-floor bath; more with a rest room upstairs. Dogo's newer public bathhouse, a few minutes from the Honkan, with the same spring water, neither heated nor diluted. Wash before you get in; no swimsuits, and no photos in the baths or changing rooms. Last entry 30 minutes before closing. Closed one day a year for cleaning, early in December.",
    cost: 610, closedWeekdays: [], closedYearly: ["12-02"], pairs: ["mty-dogo-honkan"], sources: ["dogo.jp/onsen/asuka", "dogo.jp/news/4416.html"] }),

  // About 250 m of L-shaped covered arcade from the tram station to the
  // Honkan (matsuyama-sightseeing.com, spot 19-2). Shops keep their own
  // hours.
  draft({ id: "mty-haikara-dori", city: c, name: "Dogo Haikara-dori", nameJa: "道後ハイカラ通り", category: "shopping", lat: 33.8514, lon: 132.7852,
    station: "dogo-onsen", walk: 1, tags: ["shopping", "food"], energy: 0.2, crowd: 0.6, discovery: 0.1, signature: 0.4, physical: 0.1,
    taste: 15, typical: 30, full: 60,
    crowdNote: "Busy in the evening, when bathers stroll in yukata.",
    tip: "Free to walk. The covered shopping street from the tram station to the Honkan, about 250 m, with souvenir shops, sweets and snacks. Each shop keeps its own hours.",
    cost: 0, closedWeekdays: [], pairs: ["mty-dogo-honkan"], sources: ["matsuyama-sightseeing.com/spot/19-2/"] }),

  // The park is open round the clock and free; the exhibition rooms 9:00 to
  // 17:00, free, closed Mondays (the next weekday after a Monday holiday)
  // and 29 December to 3 January (dogokouen.jp/access/). A national
  // historic site, the ruins of Yuzuki Castle.
  draft({ id: "mty-dogo-park", city: c, name: "Dogo Park (Yuzuki Castle ruins)", nameJa: "道後公園（湯築城跡）", category: "park", lat: 33.8484, lon: 132.7868,
    station: "dogo-onsen", walk: 3, tags: ["history", "nature"], energy: 0.2, crowd: 0.2, discovery: 0.4, signature: 0.3, physical: 0.2,
    taste: 15, typical: 40, full: 60,
    crowdNote: "Quiet.",
    tip: "Free. The site of Yuzuki Castle, the medieval lords' seat, now a park with moats, earthworks and a small hill to climb for the view. Its exhibition rooms and rebuilt samurai house are free too, but close on Mondays and over the New Year.",
    cost: 0, closedWeekdays: [], pairs: ["mty-dogo-honkan"], sources: ["dogokouen.jp/access/", "matsuyama-sightseeing.com/spot/18-2/"] }),

  // Up 135 stone steps; built in a style handed down from the Momoyama
  // period (iyokannet.jp, the prefecture's tourism site; isaniwa.official.jp).
  draft({ id: "mty-isaniwa", city: c, name: "Isaniwa Shrine", nameJa: "伊佐爾波神社", category: "shrine", lat: 33.8508, lon: 132.7890,
    station: "dogo-onsen", walk: 5, tags: ["shrines", "history"], energy: 0.4, crowd: 0.2, discovery: 0.5, signature: 0.4, physical: 0.5,
    taste: 15, typical: 30, full: 45,
    crowdNote: "Quiet.",
    tip: "Free. A lacquered shrine at the top of 135 stone steps above Dogo, built in the ornate style of the Momoyama period, with a view back over the town. The steps are steep.",
    cost: 0, closedWeekdays: [], pairs: ["mty-dogo-honkan"], sources: ["isaniwa.official.jp", "iyokannet.jp/spot/1697"] }),

  // Temple 51 of the Shikoku pilgrimage, founded in 729; its Niomon gate
  // (1318) is a National Treasure, and most of its halls are National
  // Treasures or Important Cultural Properties (88shikokuhenro.jp/
  // 51ishiteji/). Walk from Dogo Onsen ESTIMATED from the map.
  draft({ id: "mty-ishiteji", city: c, name: "Ishite-ji", nameJa: "石手寺", category: "temple", lat: 33.8468, lon: 132.7964,
    station: "dogo-onsen", walk: 20, tags: ["shrines", "history", "offbeat"], energy: 0.3, crowd: 0.3, discovery: 0.4, signature: 0.5, physical: 0.3,
    taste: 30, typical: 50, full: 75,
    crowdNote: "Pilgrims through the day; rarely crowded.",
    tip: "Free to enter the grounds. Temple 51 of the Shikoku pilgrimage, about 20 minutes' walk east of Dogo, entered through a gate of 1318 that is a National Treasure, with a three-storey pagoda and main hall among its listed buildings.",
    cost: 0, closedWeekdays: [], pairs: ["mty-dogo-honkan"], sources: ["88shikokuhenro.jp/51ishiteji/"] }),
];
