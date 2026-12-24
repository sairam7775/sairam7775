import { draft, type PlaceSeed } from "./types";
import { afterHoliday } from "./holiday-shift";

const c = "hikone";

/** Hikone — 8 drafts: one of Japan's twelve original castle keeps and the
 *  grounds round it (the lord's garden, the stable, a moat-side gate tower
 *  and the museum in the old palace), the young Ii Naosuke's house below
 *  the walls, and the two rebuilt shopping streets south of the moat. Facts
 *  from the castle's own site (hikonecastle.com/information.html), the
 *  museum's (hikone-castle-museum.jp) and the city tourism association's
 *  (hikoneshi.com), read December 2026. Positions from OpenStreetMap; the
 *  Yonbancho Square position ESTIMATED from the map. Walks from the station
 *  ESTIMATED from the map. Seed values throughout. */
export const hikone: PlaceSeed[] = [
  // ¥1,000 since 1 October 2024, with Genkyuen garden. Open every day,
  // 8:30 to 17:00, last entry 16:30; the keep and the other buildings shut
  // at 16:45. The castle stands on a hill about 130 m up with many slopes
  // and stone steps and no lift or ramp; a wheelchair can't reach the keep
  // unaided (information.html, "車椅子をご利用の方へ").
  draft({ id: "hik-castle", city: c, name: "Hikone Castle", nameJa: "彦根城", category: "castle", lat: 35.2771, lon: 136.2517,
    station: "hikone", walk: 20, skipIf: ["limited_mobility", "wheelchair", "step_free"], tags: ["history"], energy: 0.6, crowd: 0.6, discovery: 0.2, signature: 0.95, physical: 0.6,
    taste: 45, typical: 75, full: 120, opens: "08:30", closes: "17:00",
    crowdNote: "Busy at weekends in cherry-blossom season and autumn; quiet on winter weekday mornings.",
    tip: "¥1,000, with Genkyuen garden (¥1,500 with the castle museum too). One of the twelve keeps in Japan still standing from the Edo period, a National Treasure, on a hill above Lake Biwa. The climb is slopes and stone steps all the way, with no lift or ramp, and the keep's own stairs are steep. Last entry 16:30; the keep shuts at 16:45. Open every day of the year.",
    cost: 1000, closedWeekdays: [], pairs: ["hik-genkyuen", "hik-museum", "hik-umaya"], sources: ["hikonecastle.com/information.html", "hikoneshi.com/sightseeing/article/hikone-castle"] }),

  // ¥400 alone; the castle ticket includes it. 8:30 to 17:00, last entry
  // 16:30, open every day (hikoneshi.com, genkyuen; information.html).
  // Laid out in 1677 by the fourth lord, Naooki, after the Eight Views of
  // Omi (hikoneshi.com).
  draft({ id: "hik-genkyuen", city: c, name: "Genkyuen garden", nameJa: "玄宮園", category: "garden", lat: 35.2784, lon: 136.2540,
    station: "hikone", walk: 16, tags: ["nature", "history"], energy: 0.2, crowd: 0.4, discovery: 0.4, signature: 0.6, physical: 0.2,
    taste: 30, typical: 40, full: 60, opens: "08:30", closes: "17:00",
    crowdNote: "Quieter than the castle; busy for the November light-up.",
    tip: "¥400 on its own, or free with the castle ticket. A lord's stroll garden of 1677 round a pond, laid out after the Eight Views of Omi, with the castle keep above the trees. Last entry 16:30.",
    cost: 400, closedWeekdays: [], pairs: ["hik-castle"], sources: ["hikoneshi.com/sightseeing/article/genkyuen", "hikonecastle.com/information.html"] }),

  // ¥700. From 1 December to 28 February 9:00 to 16:30 (last entry 16:00),
  // the shortest, stored; 9:00 to 17:00 the rest of the year (from 1 October
  // 2026; 8:30 before). Closed 25 to 31 December, and on a few other days a
  // month for exhibition changes, listed on the site (guide page, both
  // read 15 December 2026).
  draft({ id: "hik-museum", city: c, name: "Hikone Castle Museum", nameJa: "彦根城博物館", category: "museum", lat: 35.2756, lon: 136.2536,
    station: "hikone", walk: 14, tags: ["history", "art"], energy: 0.2, crowd: 0.3, discovery: 0.4, signature: 0.5, physical: 0.1,
    taste: 30, typical: 50, full: 80, opens: "09:00", closes: "16:30", hoursVary: true,
    crowdNote: "Quiet on weekdays.",
    tip: "¥700 (¥1,500 with the castle and garden). The Ii lords' armour in its red lacquer, Noh masks and costumes, tea things, in a museum on the site of the lords' palace. Last entry 30 minutes before closing. Closed 25 to 31 December and a few other days a month when the displays change: the museum lists them.",
    cost: 700, closedWeekdays: [], closedYearly: ["12-25..12-31"], pairs: ["hik-castle", "hik-umaya"], sources: ["hikone-castle-museum.jp/guide/", "hikone-castle-museum.jp", "hikonecastle.com/information.html"] }),

  // ¥500. 9:00 to 17:00, last entry 16:30. Closed Mondays (the next day when
  // a holiday) and 20 December to the end of February (21 December 2026 to
  // 26 February 2027: umoreginoya.com); may also close in
  // summer (hikoneshi.com, umoreginoya).
  draft({ id: "hik-umoregi", city: c, name: "Umoregi-no-ya", nameJa: "埋木舎", category: "museum", lat: 35.2756, lon: 136.2565,
    station: "hikone", walk: 11, tags: ["history"], energy: 0.2, crowd: 0.2, discovery: 0.6, signature: 0.3, physical: 0.1,
    taste: 30, typical: 40, full: 50, opens: "09:00", closes: "17:00",
    crowdNote: "Quiet.",
    tip: "¥500. The modest house by the moat where Ii Naosuke spent his youth in study and practice of arms, before he became the shogun's chief minister and opened Japan to the West. Last entry 16:30. Closed Mondays (the next day when Monday is a holiday) and from 20 December to the end of February.",
    cost: 500, closedWeekdays: [1], closedDates: afterHoliday([1], "next day"), closedYearly: ["12-20..02-29"], pairs: ["hik-kaikoku", "hik-umaya"], sources: ["umoreginoya.com", "hikoneshi.com/sightseeing/article/umoreginoya"] }),

  // Free. 8:30 to 16:45, open every day: the grounds close at 17:00, the
  // stable at 16:45 (information.html; hikoneshi.com, umaya). The
  // only large castle stable left in Japan, with stalls for 21 horses.
  draft({ id: "hik-umaya", city: c, name: "Hikone Castle stable (Umaya)", nameJa: "彦根城馬屋", category: "castle", lat: 35.2753, lon: 136.2547,
    station: "hikone", walk: 12, tags: ["history", "offbeat"], energy: 0.1, crowd: 0.2, discovery: 0.6, signature: 0.25, physical: 0.1,
    taste: 15, typical: 15, full: 25, opens: "08:30", closes: "16:45",
    crowdNote: "Quiet.",
    tip: "Free. A long L-shaped stable by the inner moat with stalls for 21 horses, the only large castle stable still standing in Japan. It shuts at 16:45.",
    cost: 0, closedWeekdays: [], pairs: ["hik-kaikoku", "hik-museum"], sources: ["hikoneshi.com/sightseeing/article/umaya", "hikonecastle.com/information.html"] }),

  // Free. 8:30 to 17:00, last entry 16:45. Closed 25 to 31 December
  // (hikoneshi.com, kaikoku-kinenkan; information.html). The Sawaguchi
  // gate's long tower, part original, part rebuilt in 1960 for the
  // centenary of Ii Naosuke's death.
  draft({ id: "hik-kaikoku", city: c, name: "Sawaguchi Tamon Tower (Kaikoku Kinenkan)", nameJa: "佐和口多聞櫓（開国記念館）", category: "museum", lat: 35.2753, lon: 136.2553,
    station: "hikone", walk: 12, tags: ["history"], energy: 0.1, crowd: 0.2, discovery: 0.5, signature: 0.2, physical: 0.1,
    taste: 15, typical: 20, full: 30, opens: "08:30", closes: "17:00",
    crowdNote: "Quiet.",
    tip: "Free. The long gate tower at the Sawaguchi entrance to the castle, its loopholes in alternating triangles and squares; the rebuilt half holds small exhibitions. Last entry 16:45. Closed 25 to 31 December.",
    cost: 0, closedWeekdays: [], closedYearly: ["12-25..12-31"], pairs: ["hik-umaya", "hik-umoregi"], sources: ["hikoneshi.com/sightseeing/article/kaikoku-kinenkan", "hikonecastle.com/information.html"] }),

  // Free. A street by the Kyobashi bridge over the moat rebuilt in white
  // walls and black lattice after an Edo-period castle town, with sweet
  // shops and local goods (hikoneshi.com, yumekyobashi).
  draft({ id: "hik-yumekyobashi", city: c, name: "Yume Kyobashi Castle Road", nameJa: "夢京橋キャッスルロード", category: "street", lat: 35.2710, lon: 136.2516,
    station: "hikone", walk: 16, tags: ["shopping", "food"], energy: 0.2, crowd: 0.5, discovery: 0.3, signature: 0.45, physical: 0.1,
    taste: 15, typical: 40, full: 75,
    crowdNote: "Busy on weekend afternoons.",
    tip: "Free. A street south of the moat rebuilt to look like the Edo castle town, white walls and black lattices, lined with sweet shops, cafés and local goods; shops keep their own hours.",
    cost: 0, closedWeekdays: [], pairs: ["hik-yonbancho", "hik-castle"], sources: ["hikoneshi.com/sightseeing/article/yumekyobashi"] }),

  // Free. The old market street, rebuilt with gas lamps after the Taisho
  // years (hikoneshi.com, yonbancho). Position ESTIMATED from the map.
  draft({ id: "hik-yonbancho", city: c, name: "Yonbancho Square", nameJa: "四番町スクエア", category: "street", lat: 35.2690, lon: 136.2535,
    station: "hikone", walk: 15, tags: ["food", "shopping"], energy: 0.2, crowd: 0.3, discovery: 0.5, signature: 0.25, physical: 0.1,
    taste: 15, typical: 30, full: 60,
    crowdNote: "Quiet on weekdays.",
    tip: "Free. Hikone's old market street, rebuilt in a 1920s style with gas lamps, now small restaurants and food shops a few minutes from Castle Road; shops keep their own hours.",
    cost: 0, closedWeekdays: [], pairs: ["hik-yumekyobashi"], sources: ["hikoneshi.com/sightseeing/article/yonbancho"] }),
];
