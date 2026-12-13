import { draft, type PlaceSeed } from "./types";

const c = "hiraizumi";

/** Hiraizumi — 8 drafts: the World Heritage town of the Oshu Fujiwara, who
 *  ruled the north in the 12th century: Chusonji and its Golden Hall,
 *  Motsuji's Pure Land garden, the sites of their other temples and their
 *  government house, Yoshitsune's hill, and the two visitor centres. Facts
 *  from the temples' own sites and the Hiraizumi Tourism Association
 *  (hiraizumi.or.jp), read December 2026. Positions from OpenStreetMap.
 *  Walks from Hiraizumi station: the temples' own where given, otherwise
 *  ESTIMATED from the map. Seed values throughout. */
export const hiraizumi: PlaceSeed[] = [
  // ¥1,000 for the Golden Hall (Konjikido) and the treasure hall
  // (Sankozo). Grounds open all year; 8:30 to 17:00 from 1 March to
  // 3 November, to 16:30 from 4 November to the end of February; tickets
  // stop 10 minutes before closing. Allow one to two hours. The nearest car
  // park, Sakanoue, is the one for visitors who can't walk far; otherwise
  // the main approach is the Tsukimizaka slope (chusonji.or.jp, worship
  // and faq pages). Walk ESTIMATED: about 1.6 km to the foot of
  // Tsukimizaka and 800 m up it to the Golden Hall.
  draft({ id: "hrz-chusonji", city: c, name: "Chusonji and the Golden Hall", nameJa: "中尊寺・金色堂", category: "temple", lat: 39.0009, lon: 141.1021,
    station: "hiraizumi", walk: 35, tags: ["history"], energy: 0.5, crowd: 0.7, discovery: 0.1, signature: 0.95, physical: 0.6,
    taste: 45, typical: 90, full: 120, opens: "08:30", closes: "16:30", hoursVary: true,
    crowdNote: "Packed in the autumn colour and at New Year; tour groups from mid-morning; quieter at opening.",
    tip: "¥1,000 for the Golden Hall (Konjikido), covered inside and out in gold leaf in 1124 and holding the remains of the Fujiwara lords, and the treasure hall beside it. The walk up from the town is the Tsukimizaka, a long, steep slope through old cedars; visitors who can't manage it can take a taxi to the Sakanoue car park, nearest the halls. Tickets stop 10 minutes before closing, which is 16:30 from November to February and later the rest of the year. The town's Runrun loop bus (¥200) stops at the foot of the slope when it runs, which isn't all year.",
    cost: 1000, closedWeekdays: [], pairs: ["hrz-gikeido", "hrz-heritage-center"], sources: ["chusonji.or.jp/worship/index.html", "chusonji.or.jp/faq/index.html", "iwatekenkotsu.co.jp/runrun_0419.html"] }),

  // ¥700. 8:30 to 17:00; 8:30 to 16:30 from 5 November to 4 March. Allow
  // 30 to 40 minutes for the garden. Step-free: no steep slopes, a lift in
  // the treasure hall, wheelchairs to borrow. 10 minutes from Hiraizumi
  // station (motsuji.or.jp, seeing and faq pages).
  draft({ id: "hrz-motsuji", city: c, name: "Motsuji", nameJa: "毛越寺", category: "garden", lat: 38.9882, lon: 141.1073,
    station: "hiraizumi", walk: 10, tags: ["history", "nature"], energy: 0.3, crowd: 0.4, discovery: 0.2, signature: 0.85, physical: 0.2,
    taste: 25, typical: 40, full: 60, opens: "08:30", closes: "16:30", hoursVary: true,
    crowdNote: "Busy in the iris season and autumn colour; calm in winter.",
    tip: "¥700. A Pure Land garden round a large pond, laid out in the 12th century when the temple was larger than Chusonji; only foundation stones remain of its halls. Step-free, with wheelchairs to borrow and a lift in the treasure hall. Open to 16:30 from November to early March, and later the rest of the year.",
    cost: 700, closedWeekdays: [], pairs: ["hrz-kanjizaio-in"], sources: ["motsuji.or.jp/seeing/index.html", "motsuji.or.jp/site/faq.html"] }),

  // Free, always open. The site of a temple said to have been built by the
  // wife of the second lord, Motohira, with its Pure Land garden's pond
  // almost complete (hiraizumi.or.jp, kanji page). Next to Motsuji. Walk
  // ESTIMATED.
  draft({ id: "hrz-kanjizaio-in", city: c, name: "Kanjizaio-in temple site", nameJa: "観自在王院跡", category: "garden", lat: 38.9881, lon: 141.1103,
    station: "hiraizumi", walk: 10, tags: ["history", "nature"], energy: 0.2, crowd: 0.1, discovery: 0.6, signature: 0.3, physical: 0.1,
    taste: 10, typical: 20, full: 30,
    crowdNote: "Quiet.",
    tip: "Free. A grassy temple site beside Motsuji with the pond of its Pure Land garden almost intact; the halls are gone. A calm walk after Motsuji.",
    cost: 0, closedWeekdays: [], pairs: ["hrz-motsuji"], sources: ["hiraizumi.or.jp/archive/sightseeing/kanji.html"] }),

  // Free, always open. The third lord Hidehira's temple, modelled on the
  // Byodoin's Phoenix Hall but larger, set so the sun went down behind
  // Kinkeisan (hiraizumi.or.jp, muryo page). Walk ESTIMATED.
  draft({ id: "hrz-muryokoin", city: c, name: "Muryokoin temple site", nameJa: "無量光院跡", category: "garden", lat: 38.9930, lon: 141.1163,
    station: "hiraizumi", walk: 9, tags: ["history"], energy: 0.2, crowd: 0.1, discovery: 0.6, signature: 0.3, physical: 0.1,
    taste: 10, typical: 15, full: 25,
    crowdNote: "Quiet.",
    tip: "Free. The pond and islands of the temple the third Fujiwara lord built to outdo the Byodoin's Phoenix Hall in Uji, lined up so the sun set behind Kinkeisan hill. Only the earthworks and foundation stones remain.",
    cost: 0, closedWeekdays: [], pairs: ["hrz-yanaginogosho"], sources: ["hiraizumi.or.jp/archive/sightseeing/muryo.html"] }),

  // ¥300. 8:30 to 16:30; closed for the winter from 21 November to
  // 14 March. Run by Motsuji. The hill where Minamoto no Yoshitsune is said
  // to have died, looking over the Kitakami River (hiraizumi.or.jp,
  // gikeido page). Walk ESTIMATED.
  draft({ id: "hrz-gikeido", city: c, name: "Takadachi Gikeido", nameJa: "高館義経堂", category: "viewpoint", lat: 38.9973, lon: 141.1136,
    station: "hiraizumi", walk: 17, tags: ["history", "nature"], energy: 0.3, crowd: 0.2, discovery: 0.4, signature: 0.45, physical: 0.4,
    taste: 15, typical: 25, full: 40, opens: "08:30", closes: "16:30",
    crowdNote: "Quiet.",
    tip: "¥300. A small hall on Takadachi hill, where the warrior Minamoto no Yoshitsune is said to have died in 1189, with a wide view over the Kitakami River; Basho wrote one of his best-known haiku here. Closed for the winter, from 21 November to 14 March.",
    cost: 300, closedWeekdays: [], closedYearly: ["11-21..03-14"], pairs: ["hrz-chusonji"], sources: ["hiraizumi.or.jp/archive/sightseeing/gikeido.html", "motsuji.or.jp/gikeido/"] }),

  // Free. 9:00 to 17:00 April to October (entry to 16:30); 9:00 to 16:30
  // November to March (entry to 16:00). Closed 29 December to 3 January.
  // The town's visitor centre, with finds from the digs (hiraizumi.or.jp,
  // bunka page). Walk ESTIMATED.
  draft({ id: "hrz-heritage-center", city: c, name: "Hiraizumi Cultural Heritage Center", nameJa: "平泉文化遺産センター", category: "museum", lat: 38.9929, lon: 141.1111,
    station: "hiraizumi", walk: 12, tags: ["history"], energy: 0.2, crowd: 0.1, discovery: 0.5, signature: 0.3, physical: 0.1,
    taste: 30, typical: 40, full: 60, opens: "09:00", closes: "16:30", hoursVary: true,
    crowdNote: "Quiet.",
    tip: "Free. The town's visitor centre: a short introduction to the Fujiwara and their World Heritage temples, with finds from the excavations. Last entry 30 minutes before closing, which is 16:30 from November to March and later the rest of the year. Closed 29 December to 3 January.",
    cost: 0, closedWeekdays: [], closedYearly: ["12-29..01-03"], pairs: ["hrz-chusonji"], sources: ["hiraizumi.or.jp/archive/sightseeing/bunka.html"] }),

  // ¥320. 9:00 to 17:00 April to October, to 16:30 November to March;
  // last entry 30 minutes before. Closed 29 December to 3 January, and for
  // other days in winter (open every day from February to November; check
  // its notices) (hiraizumi.or.jp, gaidans page). Walk ESTIMATED.
  draft({ id: "hrz-guidance-center", city: c, name: "Hiraizumi World Heritage Guidance Center", nameJa: "平泉世界遺産ガイダンスセンター", category: "museum", lat: 38.9923, lon: 141.1207,
    station: "hiraizumi", walk: 8, tags: ["history"], energy: 0.2, crowd: 0.1, discovery: 0.5, signature: 0.3, physical: 0.1,
    taste: 30, typical: 45, full: 60, opens: "09:00", closes: "16:30", hoursVary: true,
    crowdNote: "Quiet.",
    tip: "¥320. The prefecture's centre explaining why Hiraizumi is World Heritage, with models of the lost temples; a good first stop. Last entry 30 minutes before closing, which is 16:30 from November to March and later the rest of the year. Closed 29 December to 3 January, and on some other days in December and January, so check its notices in winter.",
    cost: 320, closedWeekdays: [], closedYearly: ["12-29..01-03"], pairs: ["hrz-yanaginogosho"], sources: ["hiraizumi.or.jp/archive/sightseeing/gaidans.html"] }),

  // Free. Park open 9:00 to 17:00 (November to March to 16:30); closed over
  // the New Year (dates not given). Thought to be the Fujiwara's
  // government house, Hiraizumi-no-tachi; a site park since April 2010
  // (hiraizumi.or.jp, yanagi page).
  draft({ id: "hrz-yanaginogosho", city: c, name: "Yanaginogosho site park", nameJa: "柳之御所遺跡", category: "park", lat: 38.9945, lon: 141.1185,
    station: "hiraizumi", walk: 11, tags: ["history"], energy: 0.2, crowd: 0.1, discovery: 0.7, signature: 0.2, physical: 0.2,
    taste: 10, typical: 20, full: 35, opens: "09:00", closes: "16:30", hoursVary: true,
    crowdNote: "Quiet.",
    tip: "Free. An open site park by the Kitakami River where the Fujiwara's government house is thought to have stood, with its moats and pond marked out. Open to 16:30 from November to March and later the rest of the year; closed over the New Year.",
    cost: 0, closedWeekdays: [], pairs: ["hrz-guidance-center"], sources: ["hiraizumi.or.jp/archive/sightseeing/yanagi.html"] }),
];
