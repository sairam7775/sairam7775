import { draft, type PlaceSeed } from "./types";

const c = "kinosaki-onsen";

/** Kinosaki Onsen — 8 drafts: six of the town's seven public bathhouses
 *  (the seventh, Satono-yu by the station, is shut for rebuilding), the
 *  willow-lined river street between them, and the ropeway up Daishi-yama.
 *  Facts from the Kinosaki Onsen tourism association (kinosaki-spa.gr.jp,
 *  its baths page and New Year notice for 2026–27) and Visit Kinosaki,
 *  read December 2026. A short day over the New Year is that date's own
 *  hours (`datedHours`). Positions from OpenStreetMap; Ichino-yu,
 *  Yanagi-yu and Jizo-yu APPROXIMATE. Walks ESTIMATED from the map.
 *  Seed values throughout. */
const bathSources = ["kinosaki-spa.gr.jp/about/spa/", "kinosaki-spa.gr.jp/news/30832/", "visitkinosaki.com/faqs-visitor-info/guides/tattoos-in-kinosaki-onsen/"];
const tattoos = "All seven of Kinosaki's public baths allow tattoos, uncovered. ¥800 a bath, or ¥1,500 for a day pass (Yumepa) to all of them; last entry 30 minutes before closing.";

export const kinosaki: PlaceSeed[] = [
  // 7:00 to 23:00 (last entry 22:30); closed Wednesdays; ¥800. On
  // 30 December 2026 it opens only 15:00 to 23:00 (the notice).
  // Named "the best in the land" by the Edo doctor Kagawa Shutoku.
  draft({ id: "kns-ichino-yu", city: c, name: "Ichino-yu bathhouse", nameJa: "一の湯", category: "onsen", lat: 35.6252, lon: 134.8088,
    station: "kinosaki-onsen", walk: 7, tags: ["onsen"], energy: 0.2, crowd: 0.7, discovery: 0.1, signature: 0.8, physical: 0.2,
    taste: 30, typical: 45, full: 60, opens: "07:00", closes: "23:00", datedHours: [{ date: "2026-12-30", opens: "15:00", closes: "23:00" }],
    crowdNote: "Busiest in the evening, after the inns' check-in.",
    tip: `${tattoos} Once called Arayu, the "new bath", and renamed Ichino-yu after an Edo-period doctor praised it as the best in the land. Closed Wednesdays. It opens in the morning, but only at 15:00 on 30 December 2026.`,
    cost: 800, closedWeekdays: [3], pairs: ["kns-otani-river"], sources: bathSources }),

  // 7:00 to 23:00; closed Thursdays; ¥800; open 7:00 to 23:00 every day
  // over the New Year. Named after a 1267 visit by the sister of the
  // emperor Go-Horikawa; an open-air bath against the hill.
  draft({ id: "kns-goshono-yu", city: c, name: "Goshono-yu bathhouse", nameJa: "御所の湯", category: "onsen", lat: 35.6259, lon: 134.8074,
    station: "kinosaki-onsen", walk: 9, tags: ["onsen"], energy: 0.2, crowd: 0.7, discovery: 0.1, signature: 0.75, physical: 0.2,
    taste: 30, typical: 45, full: 60, opens: "07:00", closes: "23:00",
    crowdNote: "Busiest in the evening, after the inns' check-in.",
    tip: `${tattoos} Named after an imperial princess's visit in 1267, with an open-air bath looking onto the wooded hill behind. Closed Thursdays.`,
    cost: 800, closedWeekdays: [4], pairs: ["kns-ichino-yu"], sources: bathSources }),

  // 7:00 to 23:00; closed Tuesdays; ¥800. On 29 December 2026 it opens only
  // 15:00 to 23:00 (the notice). Legend says a stork healing its
  // leg found the spring.
  draft({ id: "kns-kono-yu", city: c, name: "Kono-yu bathhouse", nameJa: "鴻の湯", category: "onsen", lat: 35.6263, lon: 134.8045,
    station: "kinosaki-onsen", walk: 13, tags: ["onsen"], energy: 0.2, crowd: 0.5, discovery: 0.2, signature: 0.6, physical: 0.2,
    taste: 30, typical: 45, full: 60, opens: "07:00", closes: "23:00", datedHours: [{ date: "2026-12-29", opens: "15:00", closes: "23:00" }],
    crowdNote: "Quieter than the baths in the centre.",
    tip: `${tattoos} The bath of the stork legend, at the top of the town by the ropeway. Closed Tuesdays. It opens in the morning, but only at 15:00 on 29 December 2026.`,
    cost: 800, closedWeekdays: [2], pairs: ["kns-ropeway"], sources: bathSources }),

  // 15:00 to 23:00; closed Wednesdays; closed 30 December 2026; ¥800. Named
  // after the sutra the founding priest recited; an open-air bath.
  draft({ id: "kns-mandara-yu", city: c, name: "Mandara-yu bathhouse", nameJa: "まんだら湯", category: "onsen", lat: 35.6245, lon: 134.8057,
    station: "kinosaki-onsen", walk: 11, tags: ["onsen"], energy: 0.2, crowd: 0.5, discovery: 0.3, signature: 0.5, physical: 0.2,
    taste: 30, typical: 40, full: 60, opens: "15:00", closes: "23:00",
    crowdNote: "Busiest in the evening.",
    tip: `${tattoos} Named after the sutra recited by the priest said to have found Kinosaki's springs 1,300 years ago, with a small open-air bath. Afternoons and evenings only. Closed Wednesdays and on 30 December.`,
    cost: 800, closedWeekdays: [3], closedYearly: ["12-30"], pairs: ["kns-goshono-yu"], sources: bathSources }),

  // 15:00 to 23:00; closed Thursdays; closed 31 December 2026; ¥800. The
  // smallest of the baths; its spring rose under a willow from China's
  // West Lake.
  draft({ id: "kns-yanagi-yu", city: c, name: "Yanagi-yu bathhouse", nameJa: "柳湯", category: "onsen", lat: 35.6250, lon: 134.8095,
    station: "kinosaki-onsen", walk: 6, tags: ["onsen"], energy: 0.2, crowd: 0.6, discovery: 0.3, signature: 0.45, physical: 0.2,
    taste: 30, typical: 35, full: 50, opens: "15:00", closes: "23:00",
    crowdNote: "Small, so it fills quickly in the evening.",
    tip: `${tattoos} The smallest bathhouse, on the willow-lined river. Afternoons and evenings only. Closed Thursdays and on 31 December.`,
    cost: 800, closedWeekdays: [4], closedYearly: ["12-31"], pairs: ["kns-otani-river"], sources: bathSources }),

  // 7:00 to 23:00; closed Mondays; closed 4 January 2027; ¥800. A statue of
  // Jizo was found at its spring; a small children's bath.
  draft({ id: "kns-jizo-yu", city: c, name: "Jizo-yu bathhouse", nameJa: "地蔵湯", category: "onsen", lat: 35.6243, lon: 134.8117,
    station: "kinosaki-onsen", walk: 3, tags: ["onsen"], energy: 0.2, crowd: 0.5, discovery: 0.3, signature: 0.45, physical: 0.2,
    taste: 30, typical: 40, full: 60, opens: "07:00", closes: "23:00",
    crowdNote: "Busiest in the evening.",
    tip: `${tattoos} The villagers' bath of old, near the station, named for a statue of Jizo found at its spring; it has a small bath for children and wheelchairs to borrow. Closed Mondays and on 4 January.`,
    cost: 800, closedWeekdays: [1], closedYearly: ["01-04"], pairs: ["kns-yanagi-yu"], sources: [...bathSources, "kinosaki-spa.gr.jp/news/23821/"] }),

  // Free. The willow-lined Otani river through the town, with arched stone
  // bridges; visitors walk it in the yukata their inn lends, especially
  // after 16:00 (visitkinosaki.com, strolling-the-town-in-yukata). Walk
  // ESTIMATED.
  draft({ id: "kns-otani-river", city: c, name: "Otani River willow street", nameJa: "大谿川沿いの柳並木", category: "street", lat: 35.6252, lon: 134.8085,
    station: "kinosaki-onsen", walk: 6, tags: ["nature", "history"], energy: 0.2, crowd: 0.6, discovery: 0.1, signature: 0.75, physical: 0.1,
    taste: 15, typical: 30, full: 60,
    crowdNote: "Busiest in the evening, when guests walk between baths in yukata.",
    tip: "Free. The heart of the town: a narrow river under willows, crossed by arched stone bridges and lined with old inns. Best in the evening, when guests walk between the baths in the cotton yukata their inns lend.",
    cost: 0, closedWeekdays: [], pairs: ["kns-ichino-yu", "kns-yanagi-yu"], sources: ["visitkinosaki.com/about-kinosaki/strolling-the-town-in-yukata/"] }),

  // ¥1,200 return. About 7 minutes up Daishi-yama, by a middle station at
  // Onsenji temple, to a summit café (gltjp.com item 18558, which gives
  // 9:10 to 17:10 and closing on the second and fourth Thursdays except
  // holidays). Winter, 1 November to 31 January: last ride up 16:30, down
  // 16:50 (kinosaki-spa.gr.jp/news/30784/); 31 December to 3 January 9:20 to
  // 16:10 (news/30832/), the shortest, stored. 20 minutes from the station
  // (gltjp.com; the operator's FAQ, kinosaki-ropeway.jp/qa/). 97 steps
  // up from the street to the lower station and stepped platforms at each
  // station: wheelchair users need a helper (the same FAQ).
  draft({ id: "kns-ropeway", city: c, name: "Kinosaki Onsen Ropeway", nameJa: "城崎温泉ロープウェイ", category: "viewpoint", lat: 35.6240, lon: 134.8006,
    station: "kinosaki-onsen", walk: 20, skipIf: ["limited_mobility", "wheelchair", "step_free"], tags: ["nature"], energy: 0.3, crowd: 0.5, discovery: 0.3, signature: 0.5, physical: 0.4,
    taste: 30, typical: 60, full: 90, opens: "09:20", closes: "16:10", hoursVary: true,
    crowdNote: "Queues on autumn weekends.",
    tip: "¥1,200 return. A 7-minute ride up Daishi-yama over the town to a summit café with a view to the Sea of Japan; you can stop at Onsenji temple on the way. The lower station is up 97 steps from the street and every platform is stepped, so wheelchair users need a helper. Closed the second and fourth Thursdays (unless a holiday) and in bad weather. Runs to 16:10 over the New Year, later the rest of the year.",
    cost: 1200, closedWeekdays: [], pairs: ["kns-kono-yu"], sources: ["kinosaki-ropeway.jp/qa/", "gltjp.com/ja/directory/item/18558/", "kinosaki-spa.gr.jp/news/30784/", "kinosaki-spa.gr.jp/news/30832/"] }),
];
