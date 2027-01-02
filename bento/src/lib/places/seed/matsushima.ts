import { draft, type PlaceSeed } from "./types";

const c = "matsushima";

/** Matsushima — 8 drafts: the bay of pine-clad islands, one of Japan's
 *  three celebrated views, and the Date lords' temples on its shore, all
 *  within a short walk of Matsushima-Kaigan station. Facts from the places'
 *  own sites, the town's pages and the Matsushima tourist association
 *  (matsushima-kanko.com), read December 2026. Positions from
 *  OpenStreetMap. Walks from those pages. Seed values throughout. */
export const matsushima: PlaceSeed[] = [
  // ¥1,000 from 1 April 2026. Gate 8:30; closes 15:30 in December and
  // January, 16:00 in February and November, 16:30 in March and October,
  // 17:00 April to September; last entry 30 minutes before. Visit takes
  // 30 to 40 minutes. Wheelchairs only in the treasure hall, not in the
  // main hall or kuri. 10 minutes from Matsushima-Kaigan
  // (zuiganji.or.jp/guide/).
  draft({ id: "mts-zuiganji", city: c, name: "Zuiganji", nameJa: "瑞巌寺", category: "temple", lat: 38.3722, lon: 141.0596,
    station: "matsushima-kaigan", walk: 10, skipIf: ["wheelchair", "step_free"], tags: ["history"], energy: 0.3, crowd: 0.7, discovery: 0.2, signature: 0.85, physical: 0.3,
    taste: 30, typical: 40, full: 75, opens: "08:30", closes: "15:30", hoursVary: true,
    crowdNote: "Packed at New Year and in Golden Week; tour groups late morning; quieter at opening.",
    tip: "¥1,000. The Zen temple Date Masamune rebuilt as his family temple, finished in 1609; the main hall and kitchen building (kuri) are National Treasures, with painted sliding doors restored to their first colours. Caves along the approach are carved with memorial stones. Wheelchairs can go only into the treasure hall, not the main hall. Last entry 30 minutes before closing, which is 15:30 in December and January and later the rest of the year.",
    cost: 1000, closedWeekdays: [], pairs: ["mts-entsuin", "mts-godaido"], sources: ["zuiganji.or.jp/guide/", "matsushima-kanko.com/miru/detail.php?id=140"] }),

  // Free; closes in the evening (no hours published). Rebuilt by Date
  // Masamune in 1604, the oldest Momoyama building left in Tohoku. Its five
  // statues are shown once every 33 years, next in 2039. Reached over
  // see-through bridges a wheelchair can't cross. 7 minutes from the
  // station, by the central pier (matsushima-kanko.com, id 141).
  draft({ id: "mts-godaido", city: c, name: "Godaido", nameJa: "五大堂", category: "temple", shelter: "outdoor", lat: 38.3697, lon: 141.0642,
    station: "matsushima-kaigan", walk: 7, skipIf: ["wheelchair"], tags: ["history"], energy: 0.2, crowd: 0.6, discovery: 0.2, signature: 0.75, physical: 0.2,
    taste: 10, typical: 15, full: 25,
    crowdNote: "Busy when the boats come in; calm early.",
    tip: "Free. The small hall on a rock in the bay that stands for Matsushima, rebuilt by Date Masamune in 1604, with the twelve zodiac animals carved under its eaves. The statues inside are shown only once every 33 years (next in 2039). You reach it over short bridges with gaps between the boards, which a wheelchair can't cross. It closes in the evening.",
    cost: 0, closedWeekdays: [], pairs: ["mts-bay-cruise", "mts-kanrantei"], sources: ["matsushima-kanko.com/miru/detail.php?id=141"] }),

  // Free, always open. Over the red Togetsu bridge; caves and memorial
  // stones from when Matsushima was a place to pray for the dead; haiku
  // stones of Basho and Sora. 6 minutes from the station
  // (matsushima-kanko.com, id 142).
  draft({ id: "mts-oshima", city: c, name: "Oshima island", nameJa: "雄島", category: "island", lat: 38.3653, lon: 141.0626,
    station: "matsushima-kaigan", walk: 6, tags: ["history", "nature"], energy: 0.3, crowd: 0.2, discovery: 0.6, signature: 0.4, physical: 0.4,
    taste: 15, typical: 30, full: 45,
    crowdNote: "Quiet; most visitors stay by the pier.",
    tip: "Free. A small island over a red bridge, once a place of retreat and prayer for the dead, with caves and memorial stones cut into the rock and haiku stones of Basho and his companion Sora. Paths are unpaved and uneven; step-free access isn't published.",
    cost: 0, closedWeekdays: [], pairs: ["mts-godaido"], sources: ["matsushima-kanko.com/miru/detail.php?id=142"] }),

  // ¥500. 9:00 to 15:30 from 1 December (notice of the temple), 9:00 to
  // 16:00 otherwise (tourist association). The mausoleum of Date Mitsumune,
  // Masamune's grandson, who died at 19 in 1645; a Western rose painted
  // inside his shrine; moss and rose gardens. 5 minutes from
  // Matsushima-Kaigan (entuuin.or.jp, home and news/article02).
  draft({ id: "mts-entsuin", city: c, name: "Entsuin", nameJa: "円通院", category: "temple", shelter: "outdoor", lat: 38.3713, lon: 141.0600,
    station: "matsushima-kaigan", walk: 5, tags: ["history", "nature"], energy: 0.3, crowd: 0.5, discovery: 0.4, signature: 0.55, physical: 0.3,
    taste: 20, typical: 35, full: 50, opens: "09:00", closes: "15:30", hoursVary: true,
    crowdNote: "Crowded in autumn colour; quiet in winter.",
    tip: "¥500. The mausoleum of Date Mitsumune, Masamune's grandson, who died at 19, beside Zuiganji: a moss garden, a rose garden, and a shrine whose door is painted with a Western rose. Open to 15:30 from December, and a little later the rest of the year.",
    cost: 500, closedWeekdays: [], pairs: ["mts-zuiganji", "mts-tenrinin"], sources: ["entuuin.or.jp", "entuuin.or.jp/news/article02.html", "matsushima-kanko.com/miru/detail.php?id=143"] }),

  // ¥300 with the small Matsushima museum. Hours 8:30 to 17:00 April to
  // October, to 16:30 November to March (walkerplus.com and rurubu.jp; the
  // town's page gives no hours). Tea and a sweet from ¥600 more. A tea
  // pavilion from Fushimi castle, given to Masamune by Hideyoshi and moved
  // here by the second lord, Tadamune. 7 minutes from the station
  // (town.miyagi-matsushima.lg.jp, Kanrantei page).
  draft({ id: "mts-kanrantei", city: c, name: "Kanrantei", nameJa: "観瀾亭", category: "museum", lat: 38.3694, lon: 141.0617,
    station: "matsushima-kaigan", walk: 7, tags: ["history", "food"], energy: 0.1, crowd: 0.3, discovery: 0.5, signature: 0.45, physical: 0.1,
    taste: 15, typical: 30, full: 45, opens: "08:30", closes: "16:30", hoursVary: true,
    crowdNote: "Quiet.",
    tip: "¥300, with the small Matsushima museum. A tea pavilion that came from Hideyoshi's Fushimi castle, moved here by the Date lords to look over the bay; sit on the veranda with matcha and a sweet (from ¥600 more). Open to 16:30 from November to March, and later the rest of the year.",
    cost: 300, closedWeekdays: [], pairs: ["mts-godaido"], sources: ["town.miyagi-matsushima.lg.jp/index.cfm/8,0,30,260,html", "walkerplus.com/spot/ar0204s69770/data.html"] }),

  // ¥300 for the 252 m red Fukuura bridge; 8:30 to 17:00 April to October,
  // to 16:30 November to March. A wooded island with paths, a viewpoint and
  // a Benten hall. 15 minutes from the station (town.miyagi-matsushima.lg.jp
  // page 1578; matsushima-kanko.com, id 176).
  draft({ id: "mts-fukuurajima", city: c, name: "Fukuurajima and the Fukuura bridge", nameJa: "福浦島・福浦橋", category: "island", lat: 38.3671, lon: 141.0713,
    station: "matsushima-kaigan", walk: 15, tags: ["nature"], energy: 0.4, crowd: 0.3, discovery: 0.4, signature: 0.45, physical: 0.4,
    taste: 25, typical: 45, full: 70, opens: "08:30", closes: "16:30", hoursVary: true,
    crowdNote: "Busy on spring and autumn weekends.",
    tip: "¥300 to cross the 252 m red bridge onto a wooded island, with walking paths, a viewpoint over the bay and a small Benten hall. Open to 16:30 from November to March, and later the rest of the year. Paths are unpaved; step-free access isn't published.",
    cost: 300, closedWeekdays: [], pairs: ["mts-godaido"], sources: ["town.miyagi-matsushima.lg.jp/page/1578.html", "matsushima-kanko.com/miru/detail.php?id=176"] }),

  // The Nioumaru round-the-bay cruise: ¥1,500, 50 minutes, back to the same
  // pier; hourly from 9:00 to 15:00, plus 16:00 except in winter; sailings
  // stop in bad weather. The pier is 10 to 15 minutes from the station
  // (matsushima.or.jp/timesheet/).
  draft({ id: "mts-bay-cruise", city: c, name: "Matsushima Bay cruise", nameJa: "松島島巡り観光船 (仁王丸コース)", category: "nature", shelter: "partly", lat: 38.3693, lon: 141.0630,
    station: "matsushima-kaigan", walk: 10, tags: ["nature"], energy: 0.1, crowd: 0.5, discovery: 0.2, signature: 0.75, physical: 0.1,
    taste: 50, typical: 50, full: 50, opens: "09:00", closes: "15:50", hoursVary: true,
    crowdNote: "Holiday boats fill up; queue early for a window seat.",
    tip: "Adults ¥1,500, 50 minutes round the bay's pine-covered islands and back to the central pier, with a commentary in Japanese. Boats leave on the hour from 9:00 to 15:00, with one more outside winter; the upper deck costs ¥600 more. Sailings stop in bad weather.",
    cost: 1500, closedWeekdays: [], pairs: ["mts-godaido"], sources: ["matsushima.or.jp/timesheet/"] }),

  // Free, 8:00 to 17:00. The family temple of Iroha-hime, Date Masamune's
  // daughter. 6 minutes from the station, next to Entsuin
  // (matsushima-kanko.com, id 145).
  draft({ id: "mts-tenrinin", city: c, name: "Tenrinin", nameJa: "天麟院", category: "temple", shelter: "outdoor", lat: 38.3703, lon: 141.0593,
    station: "matsushima-kaigan", walk: 6, tags: ["history"], energy: 0.2, crowd: 0.1, discovery: 0.7, signature: 0.2, physical: 0.3,
    taste: 10, typical: 15, full: 25, opens: "08:00", closes: "17:00",
    crowdNote: "Quiet.",
    tip: "Free. The small temple of Iroha-hime, Date Masamune's daughter, next to Entsuin: one of Matsushima's three Date mausoleum temples, and far quieter than the other sights.",
    cost: 0, closedWeekdays: [], pairs: ["mts-entsuin"], sources: ["matsushima-kanko.com/miru/detail.php?id=145"] }),
];
