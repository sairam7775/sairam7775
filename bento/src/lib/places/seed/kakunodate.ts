import { draft, type PlaceSeed } from "./types";

const c = "kakunodate";

/** Kakunodate — 8 drafts: the samurai district laid out in 1620, its
 *  houses open to visitors, the cherry-bark craft museum, a miso and soy
 *  brewer's brick storehouse, and the river bank of cherry trees. Facts
 *  from Semboku city's page on the samurai houses, read December 2026,
 *  and the places' listings where the city gives no hours (named in each
 *  record): the town's own tourism sites didn't resolve. Positions from
 *  OpenStreetMap; the three houses without an entry there APPROXIMATE,
 *  along the street. Walks from listings where given, otherwise ESTIMATED
 *  from the map. Seed values throughout. */
export const kakunodate: PlaceSeed[] = [
  // Free, always open. The street of samurai houses behind black board
  // fences under weeping cherries (Semboku city, sightseeing/travel/details/
  // 01-bukeyashiki.html; the weeping cherries and the festival of 20 April
  // to 5 May: nippon.com/ja/articles/-/7093). Walk ESTIMATED.
  draft({ id: "kak-bukeyashiki-dori", city: c, name: "Bukeyashiki-dori samurai street", nameJa: "武家屋敷通り", category: "district", lat: 39.6000, lon: 140.5620,
    station: "kakunodate", walk: 20, tags: ["history", "nature"], energy: 0.3, crowd: 0.8, discovery: 0.1, signature: 0.9, physical: 0.2,
    taste: 20, typical: 45, full: 90, seasons: ["sakura", "koyo"],
    crowdNote: "Shoulder to shoulder in the cherry festival, 20 April to 5 May; calm in winter.",
    tip: "Free. A broad street of samurai houses behind black board fences and old trees, with weeping cherries that flower in late April and red maples in autumn. Some houses charge to go in; others are free from April to November.",
    cost: 0, closedWeekdays: [], pairs: ["kak-aoyagi", "kak-ishiguro"], sources: ["city.semboku.akita.jp/sightseeing/travel/details/01-bukeyashiki.html", "nippon.com/ja/articles/-/7093"] }),

  // ¥500 (city page); open all year. 9:00 to 17:00, to 16:30 from
  // December to March (rurubu.jp spot 80004199; mapple.net article 96120).
  // A samurai family of the Ashina, later under the Satake-Kita; its gate is
  // dated 1860; now a museum of the family's belongings (city page).
  draft({ id: "kak-aoyagi", city: c, name: "Aoyagi samurai house", nameJa: "角館歴史村・青柳家", category: "museum", lat: 39.6005, lon: 140.5617,
    station: "kakunodate", walk: 20, tags: ["history"], energy: 0.3, crowd: 0.5, discovery: 0.2, signature: 0.65, physical: 0.3,
    taste: 25, typical: 45, full: 70, opens: "09:00", closes: "16:30", hoursVary: true,
    crowdNote: "Busy in the cherry festival.",
    tip: "¥500. A samurai house kept as a museum of the family's arms and belongings, with a gate dated 1860. Open to 16:30 from December to March and later the rest of the year.",
    cost: 500, closedWeekdays: [], pairs: ["kak-ishiguro"], sources: ["city.semboku.akita.jp/sightseeing/travel/details/01-bukeyashiki.html", "rurubu.jp/andmore/spot/80004199"] }),

  // ¥500; open all year (city page). 9:00 to 17:00 April to November, 9:00
  // to 16:00 December to March (media.jreast.co.jp/articles/1916). The
  // oldest samurai house left in Kakunodate: thatched, its gate dated 1809
  // (city page).
  draft({ id: "kak-ishiguro", city: c, name: "Ishiguro samurai house", nameJa: "武家屋敷 石黒家", category: "museum", lat: 39.6012, lon: 140.5616,
    station: "kakunodate", walk: 20, tags: ["history"], energy: 0.2, crowd: 0.5, discovery: 0.3, signature: 0.55, physical: 0.2,
    taste: 20, typical: 30, full: 45, opens: "09:00", closes: "16:00", hoursVary: true,
    crowdNote: "Busy in the cherry festival.",
    tip: "¥500. The oldest samurai house left in Kakunodate, thatched, with a gate dated 1809; the family were the Satake-Kita lords' accountants. Open to 16:00 from December to March and later the rest of the year.",
    cost: 500, closedWeekdays: [], pairs: ["kak-aoyagi"], sources: ["city.semboku.akita.jp/sightseeing/travel/details/01-bukeyashiki.html", "media.jreast.co.jp/articles/1916"] }),

  // Free, 10 April to 30 November (city page). Hours not published. A
  // middle-ranking samurai house with a shingle roof and a well; you can
  // walk round it (city page). Position APPROXIMATE.
  draft({ id: "kak-iwahashi", city: c, name: "Iwahashi samurai house", nameJa: "武家屋敷 岩橋家", category: "museum", lat: 39.5990, lon: 140.5622,
    station: "kakunodate", walk: 18, tags: ["history"], energy: 0.2, crowd: 0.3, discovery: 0.4, signature: 0.3, physical: 0.2,
    taste: 10, typical: 15, full: 25,
    crowdNote: "Busy in the cherry festival.",
    tip: "Free, from 10 April to 30 November. A middle-ranking samurai house with a shingle roof and a well bucket on a pulley; you can walk all the way round it. Hydrangeas flower round it in early summer.",
    cost: 0, closedWeekdays: [], closedYearly: ["12-01..04-09"], pairs: ["kak-odano"], sources: ["city.semboku.akita.jp/sightseeing/travel/details/01-bukeyashiki.html"] }),

  // Free, 10 April to 30 November (city page). Hours not published. A
  // branch of the family of the painter Odano Naotake; maples in autumn
  // (city page). Position APPROXIMATE.
  draft({ id: "kak-odano", city: c, name: "Odano samurai house", nameJa: "武家屋敷 小田野家", category: "museum", lat: 39.5984, lon: 140.5624,
    station: "kakunodate", walk: 18, tags: ["history"], energy: 0.2, crowd: 0.3, discovery: 0.4, signature: 0.3, physical: 0.2,
    taste: 10, typical: 15, full: 25, seasons: ["koyo"],
    crowdNote: "Busy in the cherry festival.",
    tip: "Free, from 10 April to 30 November. A samurai house of the family of Odano Naotake, a painter of the 1700s, with red and yellow maples in its garden in autumn.",
    cost: 0, closedWeekdays: [], closedYearly: ["12-01..04-09"], pairs: ["kak-iwahashi"], sources: ["city.semboku.akita.jp/sightseeing/travel/details/01-bukeyashiki.html"] }),

  // ¥500. 9:00 to 17:00 April to November (last entry 16:30), 9:00 to 16:30
  // December to March (last entry 16:00). Closed 28 December to 4 January.
  // The shop and café are free (walkerplus.com spot ar0205s62015; gltjp.com
  // item 12415). Craftsmen at work on cherry-bark ware (nippon.com).
  draft({ id: "kak-kabazaiku", city: c, name: "Kakunodate Kabazaiku Denshokan", nameJa: "角館樺細工伝承館", category: "museum", lat: 39.5995, lon: 140.5612,
    station: "kakunodate", walk: 18, tags: ["art", "shopping"], energy: 0.2, crowd: 0.3, discovery: 0.4, signature: 0.4, physical: 0.1,
    taste: 30, typical: 45, full: 60, opens: "09:00", closes: "16:30", hoursVary: true,
    crowdNote: "Busy in the cherry festival.",
    tip: "¥500. The museum of kabazaiku, boxes and tea caddies covered in polished wild-cherry bark, with a craftsman at work; the shop and café are free. Last entry 30 minutes before closing, which is 16:30 from December to March and later the rest of the year. Closed 28 December to 4 January.",
    cost: 500, closedWeekdays: [], closedYearly: ["12-28..01-04"], pairs: ["kak-aoyagi"], sources: ["walkerplus.com/spot/ar0205s62015/", "gltjp.com/ja/directory/item/12415/", "nippon.com/ja/articles/-/7093"] }),

  // Free to look round and taste. 8:30 to 17:00, open every day except the
  // usual holidays (rurubu.jp spot 80004214; tabi-mag.jp ak0041). A miso and
  // soy-sauce brewer's shop with a brick storehouse whose painted rooms are
  // open free. 15 minutes from the station. Position APPROXIMATE.
  draft({ id: "kak-ando-jozo", city: c, name: "Ando Jozo miso and soy brewery", nameJa: "安藤醸造本店", category: "food", lat: 39.5940, lon: 140.5650,
    station: "kakunodate", walk: 15, tags: ["food", "history"], energy: 0.1, crowd: 0.3, discovery: 0.4, signature: 0.35, physical: 0.1,
    taste: 10, typical: 20, full: 30, opens: "08:30", closes: "17:00",
    crowdNote: "Busy in the cherry festival.",
    tip: "Free. An old miso and soy-sauce maker's shop where you can taste before buying, with a brick storehouse whose painted rooms are open to look round. It may close over the New Year and other holidays.",
    cost: 0, closedWeekdays: [], pairs: ["kak-bukeyashiki-dori"], sources: ["rurubu.jp/andmore/spot/80004214", "tabi-mag.jp/ak0041/"] }),

  // Free. About 2 km of some 400 Somei-Yoshino cherries planted in 1934,
  // flowering in late April; three minutes from the samurai street
  // (nippon.com/ja/articles/-/7093). Walk ESTIMATED.
  draft({ id: "kak-hinokinai-cherries", city: c, name: "Hinokinai River cherry bank", nameJa: "桧木内川堤の桜並木", category: "park", lat: 39.5997, lon: 140.5586,
    station: "kakunodate", walk: 22, tags: ["nature"], energy: 0.3, crowd: 0.7, discovery: 0.3, signature: 0.5, physical: 0.2,
    taste: 15, typical: 30, full: 60, seasons: ["sakura"],
    crowdNote: "Crowded at the late-April peak; empty the rest of the year.",
    tip: "Free. About 2 km of cherry trees along the Hinokinai River, planted in 1934, which make a tunnel of blossom in late April; they peak at a different time from the weeping cherries on the samurai street, so the season is long. A riverside walk the rest of the year.",
    cost: 0, closedWeekdays: [], pairs: ["kak-bukeyashiki-dori"], sources: ["nippon.com/ja/articles/-/7093"] }),
];
