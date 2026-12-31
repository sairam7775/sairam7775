import { afterHoliday } from "./holiday-shift";
import { draft, type PlaceSeed } from "./types";

const c = "nagano-city";

/** Nagano — 9 drafts: Zenkoji, the temple the city grew round, with its
 *  inner sanctuary, gate, sutra hall and the two head temples that share its running, the
 *  approach up to it, and the prefectural art museum beside it. All a short
 *  walk from the Zenkoji Daimon bus stop. Facts from the temples' own sites
 *  (zenkoji.jp, daihongan.or.jp, daikanjin.jp) and the museum's
 *  (nagano.art.museum), read December 2026. Positions from OpenStreetMap;
 *  Daikanjin's and the Nure-botoke's ESTIMATED from the map. Walks from
 *  the bus stop from those pages where given, otherwise ESTIMATED from the
 *  map. Seed values throughout. */
export const nagano: PlaceSeed[] = [
  // The free outer hall; the paid inner part is ngn-okaidan. No hours are
  // published for the outer hall alone, so it takes the inner part's usual
  // ones: the safe side. The short days (28 and 31 December) are published
  // for the paid part only, so they are not stored here. A ramp on the east side takes
  // wheelchairs in (meguru/wheelchair), but not to the inner sanctuary or
  // the passage (Nagano's accessibility guide, naganotabi_naganoity.pdf
  // p. 6). 5 minutes from the Daimon stop (access page). The hall of 1707,
  // a National Treasure since 1953 (about/hondou); a temple of no one sect,
  // run by Tendai and Jodo together (about/). Binzuru (about/jin). Very
  // crowded 1 to 5 January (newyear-info-access), so the crowd at its worst.
  draft({ id: "ngn-zenkoji", city: c, name: "Zenkoji main hall", nameJa: "善光寺本堂", category: "temple", shelter: "indoor", lat: 36.6614, lon: 138.1876,
    station: "zenkoji-daimon", walk: 5, tags: ["shrines", "history"], energy: 0.2, crowd: 0.9, discovery: 0.1, signature: 0.95, physical: 0.1,
    taste: 15, typical: 30, full: 45, opens: "09:00", closes: "16:00", hoursVary: true,
    crowdNote: "Packed from 1 to 5 January. Otherwise busiest at the morning service and on weekend middays; quieter in the afternoon on weekdays.",
    tip: "Free to enter the outer hall. The hall of 1707, a National Treasure, of a temple that belongs to no one sect and welcomes everyone. Just inside is Binzuru, a figure worn smooth by three centuries of visitors touching it where they hurt. A ramp on the east side takes wheelchairs into this part; the inner sanctuary and the passage under it are a separate visit, and close early on 28 and 31 December.",
    cost: 0, closedWeekdays: [], pairs: ["ngn-okaidan", "ngn-sanmon", "ngn-nakamise"], sources: ["zenkoji.jp/meguru/sanpai/", "zenkoji.jp/meguru/wheelchair/", "zenkoji.jp/access/", "zenkoji.jp/about/", "zenkoji.jp/about/hondou/", "zenkoji.jp/about/jin/", "zenkoji.jp/newyear-info/newyear-info-access/"] }),

  // ¥800 (meguru/sanpai). Opens an hour before the morning service; closes
  // 16:30 from April to October, 16:15 in March and November and 16:00 from
  // December to February, the shortest, stored. The opening stored as 9:00,
  // when the gate and sutra hall open, as the service's time moves with the
  // season. On 28 December it closes at 8:30 and on 31 December at 13:00:
  // both stored as closed days, since one short day would cut every
  // afternoon of the year. Not for wheelchairs (naganotabi_naganoity.pdf
  // p. 6); steps down to the passage ESTIMATED. The passage:
  // about/nainaijin.
  draft({ id: "ngn-okaidan", city: c, name: "Zenkoji inner sanctuary and Okaidan passage", nameJa: "善光寺内陣・お戒壇巡り", category: "temple", shelter: "indoor", lat: 36.6615, lon: 138.1876,
    station: "zenkoji-daimon", walk: 5, skipIf: ["limited_mobility", "wheelchair", "step_free"], tags: ["shrines", "history"], energy: 0.3, crowd: 0.9, discovery: 0.3, signature: 0.7, physical: 0.3,
    taste: 20, typical: 35, full: 50, opens: "09:00", closes: "16:00", hoursVary: true,
    crowdNote: "Packed from 1 to 5 January; quieter in the afternoon on weekdays.",
    tip: "¥800, from the machine on the right inside the main hall. A hall of about 150 tatami mats before the altar, then the Okaidan, a passage beneath it walked in complete darkness to touch a lock halfway round, straight below the hidden Buddha, said to bind you to it. Not for wheelchairs. The set ticket with the gate, the sutra hall and the history museum is ¥1,500. On 28 December it closes after the morning service and on 31 December at 13:00, so Bento doesn't plan it then.",
    cost: 800, closedWeekdays: [], closedYearly: ["12-28", "12-31"], pairs: ["ngn-zenkoji", "ngn-sanmon", "ngn-kyozo"], sources: ["zenkoji.jp/meguru/sanpai/", "zenkoji.jp/about/jin/", "zenkoji.jp/about/nainaijin/", "www2.t-expo.jp/exhibitors/downloadPdf/45157/naganotabi_naganoity.pdf"] }),

  // ¥800 to climb to the upper floor. 9:00 to 16:00 (31 December to
  // 13:00: stored as closed that day, as above). Primary-school children
  // and younger need an adult; wheelchairs can't enter (meguru/sanpai,
  // meguru/wheelchair). Built 1750, restored 2002–2007
  // with its original roof of thick wooden shingles (tochibuki), the largest
  // building with one left in Japan; the
  // tablet's characters hide five doves (about/syuyou).
  draft({ id: "ngn-sanmon", city: c, name: "Zenkoji Sanmon gate", nameJa: "善光寺山門", category: "temple", lat: 36.6607, lon: 138.1876,
    station: "zenkoji-daimon", walk: 4, skipIf: ["limited_mobility", "wheelchair", "step_free"], tags: ["history", "shrines"], energy: 0.4, crowd: 0.4, discovery: 0.4, signature: 0.5, physical: 0.5,
    taste: 15, typical: 25, full: 40, opens: "09:00", closes: "16:00",
    crowdNote: "Quiet except at weekend middays.",
    tip: "¥800 to climb into the gate of 1750, the largest building left in Japan with this kind of thick wooden-shingle roof, for the view down the approach. Up steep stairs, so not for wheelchairs; children of primary-school age and younger need an adult with them. The big tablet reading Zenkoji hides five doves in its strokes. On 31 December it shuts at 13:00, so Bento doesn't plan it then.",
    cost: 800, closedWeekdays: [], closedYearly: ["12-31"], pairs: ["ngn-zenkoji", "ngn-nure-botoke"], sources: ["zenkoji.jp/meguru/sanpai/", "zenkoji.jp/meguru/wheelchair/", "zenkoji.jp/about/syuyou/"] }),

  // ¥500. 9:00 to 16:00 (31 December to 13:00, stored as closed).
  // zenkoji.jp/en/guide still says it is shut for an inspection, while the
  // Japanese ticket page and the 2026 price notice (2026/03/30) list it as
  // open: CONFIRM before verifying. Wheelchairs can't enter
  // (meguru/sanpai, meguru/wheelchair). 1759; an octagonal revolving
  // bookcase about 6 m high holding all 6,771 volumes of the scriptures,
  // turned once round for the merit of reading them all (about/syuyou).
  draft({ id: "ngn-kyozo", city: c, name: "Zenkoji Sutra Hall (Kyozo)", nameJa: "善光寺経蔵", category: "temple", shelter: "indoor", lat: 36.6612, lon: 138.1870,
    station: "zenkoji-daimon", walk: 6, skipIf: ["wheelchair"], tags: ["history", "shrines", "offbeat"], energy: 0.2, crowd: 0.3, discovery: 0.5, signature: 0.35, physical: 0.2,
    taste: 10, typical: 15, full: 25, opens: "09:00", closes: "16:00",
    crowdNote: "Quiet.",
    tip: "¥500. A hall of 1759 round an octagonal revolving bookcase about 6 m high, holding all 6,771 volumes of the Buddhist scriptures: push it once round, clockwise, and it counts as reading them all. Not open to wheelchairs. On 31 December it shuts at 13:00, so Bento doesn't plan it then.",
    cost: 500, closedWeekdays: [], closedYearly: ["12-31"], pairs: ["ngn-zenkoji"], sources: ["zenkoji.jp/meguru/sanpai/", "zenkoji.jp/meguru/wheelchair/", "zenkoji.jp/about/syuyou/"] }),

  // Free grounds. Gates open 5:30 to 16:00 from November to March, the
  // shortest (5:00 from April to October), stored; no closed days
  // (daihongan.or.jp/about/info.php; its footer says 5:00 from March). The Jodo-sect half of Zenkoji, headed since
  // its founding by an abbess, often of imperial or regent-family descent
  // (zenkoji.jp/about/other).
  draft({ id: "ngn-daihongan", city: c, name: "Daihongan", nameJa: "大本願", category: "temple", lat: 36.6582, lon: 138.1872,
    station: "zenkoji-daimon", walk: 3, tags: ["shrines", "history"], energy: 0.1, crowd: 0.2, discovery: 0.6, signature: 0.25, physical: 0.1,
    taste: 10, typical: 15, full: 30, opens: "05:30", closes: "16:00", hoursVary: true,
    crowdNote: "Quiet.",
    tip: "Free. The convent that leads Zenkoji's Jodo side, headed since its founding by an abbess, in the past often from the imperial or regent families; she and Daikanjin's abbot lead the morning service together. Just left of the Niomon gate.",
    cost: 0, closedWeekdays: [], pairs: ["ngn-nakamise", "ngn-daikanjin"], sources: ["daihongan.or.jp/about/info.php", "zenkoji.jp/about/other/"] }),

  // Treasure hall and imperial lodging ¥500 (daikanjin.jp/houbutsu). Open
  // every day. Reception 8:30 to 14:30 (daikanjin.jp); the prefecture's
  // arts directory says 8:00 to 14:30, the museum association 8:00 to 15:00
  // with last entry 14:30: the shortest, stored. The Tendai half of
  // Zenkoji, its abbot put forward by Enryakuji on Mount Hiei; the lodging
  // where Emperors Meiji, Taisho and Showa stayed (zenkoji.jp/about/other;
  // daikanjin.jp/houbutsu). Position ESTIMATED from the map.
  draft({ id: "ngn-daikanjin", city: c, name: "Daikanjin", nameJa: "大勧進", category: "temple", lat: 36.6603, lon: 138.1865,
    station: "zenkoji-daimon", walk: 5, tags: ["shrines", "history"], energy: 0.1, crowd: 0.2, discovery: 0.6, signature: 0.25, physical: 0.1,
    taste: 15, typical: 30, full: 45, opens: "08:30", closes: "14:30",
    crowdNote: "Quiet.",
    tip: "¥500 for the treasure hall, about 150 of its pieces on show at a time, and the rooms where three emperors stayed; the grounds are free. The Tendai half of Zenkoji, its abbot sent from Enryakuji on Mount Hiei. Go before 14:30, when reception closes.",
    cost: 500, closedWeekdays: [], pairs: ["ngn-zenkoji", "ngn-daihongan"], sources: ["daikanjin.jp/houbutsu/", "nagano-museum.com/info/detail.php?fno=35", "culture.nagano.jp/facilities/173/", "zenkoji.jp/about/other/"] }),

  // Free. The stone-paved approach from the Daimon crossing through the
  // Niomon gate (1918, its guardian kings by modern sculptors) to the
  // Sanmon (zenkoji.jp/about/syuyou, Niomon).
  draft({ id: "ngn-nakamise", city: c, name: "Nakamise and the Niomon gate", nameJa: "仲見世通り・仁王門", category: "street", lat: 36.6584, lon: 138.1875,
    station: "zenkoji-daimon", walk: 3, tags: ["shopping", "shrines"], energy: 0.2, crowd: 0.6, discovery: 0.2, signature: 0.5, physical: 0.1,
    taste: 10, typical: 25, full: 45,
    crowdNote: "Busy at weekend middays.",
    tip: "Free. The paved approach to Zenkoji through the Niomon, a gate rebuilt in 1918 with its two guardian kings carved by modern sculptors, then a street of souvenir shops and snack stalls to the Sanmon; shops keep their own hours.",
    cost: 0, closedWeekdays: [], pairs: ["ngn-zenkoji", "ngn-daihongan"], sources: ["zenkoji.jp/about/syuyou/"] }),

  // Free. A bronze Jizo of 1722 cast with alms from across Japan, said to
  // console the spirit of Yaoya Oshichi, and six Jizo beside it
  // (zenkoji.jp/about/other). Position ESTIMATED from the map.
  draft({ id: "ngn-nure-botoke", city: c, name: "Nure-botoke and the six Jizo", nameJa: "ぬれ仏・六地蔵", category: "temple", shelter: "outdoor", lat: 36.6603, lon: 138.1880,
    station: "zenkoji-daimon", walk: 4, tags: ["shrines", "offbeat"], energy: 0.1, crowd: 0.3, discovery: 0.5, signature: 0.15, physical: 0.1,
    taste: 5, typical: 10, full: 15,
    crowdNote: "Quiet.",
    tip: "Free. A large seated bronze Jizo of 1722 in the open south-east of the Sanmon, the \"wet Buddha\", said to console the spirit of Oshichi, the greengrocer's daughter blamed for a great fire of Edo, and a row of six Jizo beside it.",
    cost: 0, closedWeekdays: [], pairs: ["ngn-sanmon"], sources: ["zenkoji.jp/about/other/"] }),

  // Collection ¥700, the main building and the Higashiyama Kaii gallery
  // together. 9:00 to 17:00, last entry 16:30. Closed Wednesdays (the next
  // weekday when a holiday) and 28 December to 3 January
  // (nagano.art.museum/info). 10 minutes from the Daimon stop (access).
  draft({ id: "ngn-art-museum", city: c, name: "Nagano Prefectural Museum of Art", nameJa: "長野県立美術館", category: "museum", lat: 36.6614, lon: 138.1906,
    station: "zenkoji-daimon", walk: 10, tags: ["art"], energy: 0.2, crowd: 0.3, discovery: 0.4, signature: 0.5, physical: 0.1,
    taste: 30, typical: 60, full: 90, opens: "09:00", closes: "17:00",
    crowdNote: "Quiet on weekday mornings.",
    tip: "¥700 for the collection, with the Higashiyama Kaii gallery; special exhibitions cost more. Beside Zenkoji's east side. Last entry 16:30. Closed Wednesdays (the next weekday when Wednesday is a holiday) and 28 December to 3 January.",
    cost: 700, closedWeekdays: [3], closedDates: afterHoliday([3]), closedYearly: ["12-28..01-03"], pairs: ["ngn-zenkoji"], sources: ["nagano.art.museum/info", "nagano.art.museum/access"] }),
];
