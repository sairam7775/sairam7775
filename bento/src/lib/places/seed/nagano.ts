import { draft, type PlaceSeed } from "./types";

const c = "nagano-city";

/** Nagano — 8 drafts: Zenkoji, the temple the city grew round, with its
 *  gate, sutra hall and the two head temples that share its running, the
 *  approach up to it, and the prefectural art museum beside it. All a short
 *  walk from the Zenkoji Daimon bus stop. Facts from the temples' own sites
 *  (zenkoji.jp, daihongan.or.jp, daikanjin.jp) and the museum's
 *  (nagano.art.museum), read December 2026. Positions from OpenStreetMap;
 *  Daikanjin's and the Nure-botoke's ESTIMATED from the map. Walks from
 *  the bus stop from those pages where given, otherwise ESTIMATED from the
 *  map. Seed values throughout. */
export const nagano: PlaceSeed[] = [
  // The inner sanctuary and the Okaidan passage: ¥800 (zenkoji.jp/meguru/
  // sanpai). Opens an hour before the morning service; closes 16:30 from
  // April to October, 16:15 in March and November and 16:00 from December
  // to February, the shortest, stored. 31 December to 13:00; on 28
  // December it closes at 8:30, before the stored opening, so closed that
  // day. The opening stored as 9:00, when the gate and sutra hall open,
  // as the service's time moves with the season. A ramp on the east side
  // takes wheelchairs into the main hall (meguru/wheelchair). 5 minutes
  // from the Daimon stop (access page). The hall of 1707, a National
  // Treasure since 1953 (about/hondou); a temple of no one sect, run by
  // Tendai and Jodo together (about/).
  draft({ id: "ngn-zenkoji", city: c, name: "Zenkoji main hall", nameJa: "善光寺本堂", category: "temple", lat: 36.6614, lon: 138.1876,
    station: "zenkoji-daimon", walk: 5, tags: ["shrines", "history"], energy: 0.3, crowd: 0.7, discovery: 0.1, signature: 0.95, physical: 0.2,
    taste: 30, typical: 50, full: 80, opens: "09:00", closes: "16:00", hoursVary: true,
    crowdNote: "Busiest at the morning service and on weekend middays; quieter in the afternoon on weekdays.",
    tip: "¥800 for the inner sanctuary and the Okaidan passage beneath it; the outer hall is free. The hall of 1707, a National Treasure, of a temple that belongs to no one sect and welcomes everyone. The set ticket with the gate, the sutra hall and the history museum is ¥1,500. Closed 28 December; on 31 December it shuts at 13:00. A ramp on the east side takes wheelchairs into the hall.",
    cost: 800, closedWeekdays: [], closedYearly: ["12-28..12-28"], pairs: ["ngn-sanmon", "ngn-kyozo", "ngn-nakamise"], sources: ["zenkoji.jp/meguru/sanpai/", "zenkoji.jp/meguru/wheelchair/", "zenkoji.jp/access/", "zenkoji.jp/about/", "zenkoji.jp/about/hondou/"] }),

  // ¥800 to climb to the upper floor. 9:00 to 16:00 (31 December to
  // 13:00). No children under school age; wheelchairs can't enter
  // (meguru/sanpai, meguru/wheelchair). Built 1750, restored 2002–2007
  // with its original shingle roof, the largest such building left; the
  // tablet's characters hide five doves (about/syuyou).
  draft({ id: "ngn-sanmon", city: c, name: "Zenkoji Sanmon gate", nameJa: "善光寺山門", category: "temple", lat: 36.6607, lon: 138.1876,
    station: "zenkoji-daimon", walk: 4, skipIf: ["limited_mobility", "wheelchair", "step_free"], tags: ["history", "shrines"], energy: 0.4, crowd: 0.4, discovery: 0.4, signature: 0.5, physical: 0.5,
    taste: 15, typical: 25, full: 40, opens: "09:00", closes: "16:00",
    crowdNote: "Quiet except at weekend middays.",
    tip: "¥800 to climb into the gate of 1750, the largest building in Japan still roofed with wooden shingles, for the view down the approach. Up steep stairs, so not for wheelchairs; no children under school age. The big tablet reading Zenkoji hides five doves in its strokes. On 31 December it shuts at 13:00.",
    cost: 800, closedWeekdays: [], pairs: ["ngn-zenkoji", "ngn-nure-botoke"], sources: ["zenkoji.jp/meguru/sanpai/", "zenkoji.jp/meguru/wheelchair/", "zenkoji.jp/about/syuyou/"] }),

  // ¥500. 9:00 to 16:00 (31 December to 13:00). Wheelchairs can't enter
  // (meguru/sanpai, meguru/wheelchair). 1759; an octagonal revolving
  // bookcase about 6 m high holding all 6,771 volumes of the scriptures,
  // turned once round for the merit of reading them all (about/syuyou).
  draft({ id: "ngn-kyozo", city: c, name: "Zenkoji Sutra Hall (Kyozo)", nameJa: "善光寺経蔵", category: "temple", lat: 36.6612, lon: 138.1870,
    station: "zenkoji-daimon", walk: 6, skipIf: ["wheelchair"], tags: ["history", "shrines", "offbeat"], energy: 0.2, crowd: 0.3, discovery: 0.5, signature: 0.35, physical: 0.2,
    taste: 10, typical: 15, full: 25, opens: "09:00", closes: "16:00",
    crowdNote: "Quiet.",
    tip: "¥500. A hall of 1759 round an octagonal revolving bookcase about 6 m high, holding all 6,771 volumes of the Buddhist scriptures: push it once round, clockwise, and it counts as reading them all. Not open to wheelchairs. On 31 December it shuts at 13:00.",
    cost: 500, closedWeekdays: [], pairs: ["ngn-zenkoji"], sources: ["zenkoji.jp/meguru/sanpai/", "zenkoji.jp/meguru/wheelchair/", "zenkoji.jp/about/syuyou/"] }),

  // Free grounds. Gates open 5:30 to 16:00 from November to February, the
  // shortest (5:00 to 16:00 from March to October), stored; no closed days
  // (daihongan.or.jp footer). The Jodo-sect half of Zenkoji, headed since
  // its founding by an abbess, often of imperial or regent-family descent
  // (zenkoji.jp/about/other).
  draft({ id: "ngn-daihongan", city: c, name: "Daihongan", nameJa: "大本願", category: "temple", lat: 36.6582, lon: 138.1872,
    station: "zenkoji-daimon", walk: 3, tags: ["shrines", "history"], energy: 0.1, crowd: 0.2, discovery: 0.6, signature: 0.25, physical: 0.1,
    taste: 10, typical: 15, full: 30, opens: "05:30", closes: "16:00", hoursVary: true,
    crowdNote: "Quiet.",
    tip: "Free. The convent that leads Zenkoji's Jodo side, headed since its founding by an abbess, in the past often from the imperial or regent families; she and Daikanjin's abbot lead the morning service together. Just left of the Niomon gate.",
    cost: 0, closedWeekdays: [], pairs: ["ngn-nakamise", "ngn-daikanjin"], sources: ["daihongan.or.jp", "zenkoji.jp/about/other/"] }),

  // Treasure hall and imperial lodging ¥500 (daikanjin.jp/houbutsu). Its
  // hours aren't published there, so none are stored. The Tendai half of
  // Zenkoji, its abbot put forward by Enryakuji on Mount Hiei; the lodging
  // where Emperors Meiji, Taisho and Showa stayed (zenkoji.jp/about/other;
  // daikanjin.jp/houbutsu). Position ESTIMATED from the map.
  draft({ id: "ngn-daikanjin", city: c, name: "Daikanjin", nameJa: "大勧進", category: "temple", lat: 36.6603, lon: 138.1865,
    station: "zenkoji-daimon", walk: 5, tags: ["shrines", "history"], energy: 0.1, crowd: 0.2, discovery: 0.6, signature: 0.25, physical: 0.1,
    taste: 15, typical: 30, full: 45,
    crowdNote: "Quiet.",
    tip: "¥500 for the treasure hall, about 150 of its pieces on show at a time, and the rooms where three emperors stayed; the grounds are free. The Tendai half of Zenkoji, its abbot sent from Enryakuji on Mount Hiei. Its hours aren't published: ask at the office.",
    cost: 500, closedWeekdays: [], pairs: ["ngn-zenkoji", "ngn-daihongan"], sources: ["daikanjin.jp/houbutsu/", "zenkoji.jp/about/other/"] }),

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
  draft({ id: "ngn-nure-botoke", city: c, name: "Nure-botoke and the six Jizo", nameJa: "ぬれ仏・六地蔵", category: "temple", lat: 36.6603, lon: 138.1880,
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
    cost: 700, closedWeekdays: [3], closedYearly: ["12-28..01-03"], pairs: ["ngn-zenkoji"], sources: ["nagano.art.museum/info", "nagano.art.museum/access"] }),
];
