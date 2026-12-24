import { draft, type PlaceSeed } from "./types";
import { afterHoliday } from "./holiday-shift";

const c = "matsumoto";

/** Matsumoto — 8 drafts: the castle with the oldest five-tiered keep in
 *  Japan, the Meiji-era Kaichi School, the art museum of Yayoi Kusama's
 *  home town, two city museums, and the old merchant and shrine streets
 *  between them, all a walk from the station. Facts from the places' own
 *  sites and the city's tourism site (visitmatsumoto.com), read December
 *  2026. Positions from OpenStreetMap. Walks from those pages where given,
 *  otherwise ESTIMATED from the map. Seed values throughout. */
export const matsumoto: PlaceSeed[] = [
  // ¥1,300 on the day (¥1,200 by e-ticket). 8:30 to 17:00, last entry
  // 16:30; open every day except 29 to 31 December; on 1 to 3 January the
  // keep and garden open 10:00 to 15:30 (last entry 15:00), the shortest,
  // stored. The keep is stairs only: about 140 steps, narrow and as steep
  // as 61 degrees; shoes off. A visit inside takes 45 to 60 minutes
  // (matsumoto-castle.jp, info page and home notices). 20 minutes from the
  // station (access page).
  draft({ id: "mtm-castle", city: c, name: "Matsumoto Castle", nameJa: "松本城", category: "castle", lat: 36.2386, lon: 137.9689,
    station: "matsumoto", walk: 20, skipIf: ["limited_mobility", "wheelchair", "step_free"], tags: ["history"], energy: 0.5, crowd: 0.8, discovery: 0.1, signature: 0.95, physical: 0.6,
    taste: 40, typical: 60, full: 90, opens: "10:00", closes: "15:30", hoursVary: true,
    crowdNote: "Queues to enter the keep in Golden Week and the summer holidays; quieter on winter mornings.",
    tip: "¥1,300 (¥1,200 by e-ticket). Japan's oldest surviving five-tiered wooden keep, black against the Alps, with its moat and garden. Inside it is stairs only: about 140 narrow steps, some as steep as a ladder, with shoes off. Last entry 30 minutes before closing. Closed 29 to 31 December; on 1 to 3 January it opens only 10:00 to 15:30, and longer the rest of the year.",
    cost: 1300, closedWeekdays: [], closedYearly: ["12-29..12-31"], pairs: ["mtm-kaichi", "mtm-city-museum", "mtm-nawate"], sources: ["matsumoto-castle.jp/info", "matsumoto-castle.jp/access", "matsumoto-castle.jp"] }),

  // ¥700. 9:00 to 17:00, last entry 16:30. Closed Tuesdays from December
  // to February and the third Tuesday from March to November (the next day
  // when a holiday), and 29 December to 3 January. Both floors are seen by
  // stairs only. 25 minutes from the station (matsu-haku.com/kaichi, info
  // and home pages; visitmatsumoto.com, spot 1002). A school of 1876, the
  // first modern school building made a National Treasure (spot 1002).
  // The day after a holiday Tuesday; no third Tuesday of 2027 is one: 2027's dates.
  draft({ id: "mtm-kaichi", city: c, name: "Former Kaichi School", nameJa: "旧開智学校校舎", category: "museum", lat: 36.2430, lon: 137.9682,
    station: "matsumoto", walk: 25, skipIf: ["limited_mobility", "wheelchair", "step_free"], tags: ["history"], energy: 0.3, crowd: 0.4, discovery: 0.4, signature: 0.55, physical: 0.3,
    taste: 30, typical: 40, full: 60, opens: "09:00", closes: "17:00",
    crowdNote: "Busy with school groups on weekday mornings.",
    tip: "¥700. A schoolhouse of 1876 in a mix of Western and Japanese styles, the first modern school building made a National Treasure, with its classrooms kept as they were. Both floors are seen by stairs only, with no step-free route. Last entry 30 minutes before closing. Closed every Tuesday from December to February (the third Tuesday the rest of the year) and 29 December to 3 January.",
    cost: 700, closedWeekdays: [2], closedDates: ["2027-02-24"], closedYearly: ["12-29..01-03"], pairs: ["mtm-castle"], sources: ["matsu-haku.com/kaichi/info", "matsu-haku.com/kaichi/", "visitmatsumoto.com/spot/detail_1002.html"] }),

  // Collection ¥800 at the desk (¥700 by e-ticket). 9:00 to 17:00, last
  // entry 16:30. Closed Mondays (the next weekday after a Monday holiday),
  // 22 December 2026 and 28 December to 4 January (matsumoto-artmuse.jp).
  // Yayoi Kusama's works in the collection, her tulip sculpture at the door
  // (visitmatsumoto.com, spot 1003). 12 minutes from the station (spot 1003).
  draft({ id: "mtm-art-museum", city: c, name: "Matsumoto City Museum of Art", nameJa: "松本市美術館", category: "museum", lat: 36.2316, lon: 137.9766,
    station: "matsumoto", walk: 12, tags: ["art"], energy: 0.2, crowd: 0.4, discovery: 0.3, signature: 0.6, physical: 0.1,
    taste: 30, typical: 60, full: 90, opens: "09:00", closes: "17:00",
    crowdNote: "Busy at weekends; quiet on weekday mornings.",
    tip: "¥800 for the collection (¥700 by e-ticket). The museum of Yayoi Kusama's home town, with a room of her work and her giant polka-dot tulips at the entrance. Last entry 30 minutes before closing. Closed Mondays (the next weekday when Monday is a holiday) and 28 December to 4 January.",
    cost: 800, closedWeekdays: [1], closedDates: afterHoliday([1], "next weekday"), closedYearly: ["12-28..01-04"], pairs: ["mtm-nakamachi"], sources: ["matsumoto-artmuse.jp", "visitmatsumoto.com/spot/detail_1003.html"] }),

  // ¥500. 9:00 to 17:00, last entry 16:30. Closed Tuesdays (the next day
  // when a holiday) since April 2025, and 29 December to 3 January. 10 minutes from the station
  // (matsu-haku.com/tokei, info and home pages).
  draft({ id: "mtm-timepiece", city: c, name: "Matsumoto Timepiece Museum", nameJa: "松本市時計博物館", category: "museum", lat: 36.2338, lon: 137.9686,
    station: "matsumoto", walk: 10, tags: ["history", "offbeat"], energy: 0.2, crowd: 0.2, discovery: 0.6, signature: 0.25, physical: 0.1,
    taste: 30, typical: 40, full: 60, opens: "09:00", closes: "17:00",
    crowdNote: "Quiet.",
    tip: "¥500. A collection of old clocks and watches, many still ticking, under a large pendulum clock on the outside wall. Last entry 30 minutes before closing. Closed Tuesdays and 29 December to 3 January.",
    cost: 500, closedWeekdays: [2], closedDates: afterHoliday([2], "next day"), closedYearly: ["12-29..01-03"], pairs: ["mtm-nakamachi"], sources: ["matsu-haku.com/tokei/info", "matsu-haku.com/tokei/"] }),

  // ¥500 for the exhibition floors. 9:00 to 17:00 (the ground floor to
  // 21:00); the exhibition floors closed Tuesdays (the next weekday when a
  // holiday); all closed 29 December to 3 January. 15 minutes from the
  // station (visitmatsumoto.com, spot 1004).
  draft({ id: "mtm-city-museum", city: c, name: "Matsumoto City Museum", nameJa: "松本市立博物館", category: "museum", lat: 36.2353, lon: 137.9690,
    station: "matsumoto", walk: 15, tags: ["history"], energy: 0.2, crowd: 0.2, discovery: 0.5, signature: 0.3, physical: 0.1,
    taste: 30, typical: 50, full: 75, opens: "09:00", closes: "17:00",
    crowdNote: "Quiet.",
    tip: "¥500. The city's history museum near the castle, a good first stop on Matsumoto's story as a castle town. The exhibition floors close on Tuesdays and 29 December to 3 January.",
    cost: 500, closedWeekdays: [2], closedDates: afterHoliday([2], "next weekday"), closedYearly: ["12-29..01-03"], pairs: ["mtm-castle", "mtm-nawate"], sources: ["visitmatsumoto.com/spot/detail_1004.html"] }),

  // Free. A merchant street on the old Zenkoji road with white-and-black
  // plastered storehouses kept against the fires of the late Edo and Meiji
  // years; a very short Saturday morning market from 9:30, April to
  // December. 15 minutes from the station (visitmatsumoto.com, spot 1082).
  draft({ id: "mtm-nakamachi", city: c, name: "Nakamachi-dori", nameJa: "中町通り", category: "street", lat: 36.2330, lon: 137.9700,
    station: "matsumoto", walk: 15, tags: ["shopping", "history"], energy: 0.2, crowd: 0.4, discovery: 0.3, signature: 0.5, physical: 0.1,
    taste: 15, typical: 40, full: 75,
    crowdNote: "Busy on weekend afternoons.",
    tip: "Free. A street of white-walled storehouses with black diamond-patterned plaster, built to stop fires, now craft shops and cafés. From April to December a tiny farmers' market sets up on Saturdays at 9:30 and sells out in minutes.",
    cost: 0, closedWeekdays: [], pairs: ["mtm-nawate", "mtm-timepiece"], sources: ["visitmatsumoto.com/spot/detail_1082.html"] }),

  // Free. A long narrow street between the castle's south moat and the
  // Metoba River, grown up as the approach to Yohashira Shrine after 1879.
  // 15 minutes from the station (visitmatsumoto.com, spot 1083).
  draft({ id: "mtm-nawate", city: c, name: "Nawate-dori", nameJa: "縄手通り", category: "street", lat: 36.2346, lon: 137.9712,
    station: "matsumoto", walk: 15, tags: ["shopping"], energy: 0.2, crowd: 0.5, discovery: 0.3, signature: 0.4, physical: 0.1,
    taste: 10, typical: 25, full: 45,
    crowdNote: "Busy on weekend afternoons.",
    tip: "Free. A narrow riverside street of small shops and snack stalls on the old approach to Yohashira Shrine; shops keep their own hours.",
    cost: 0, closedWeekdays: [], pairs: ["mtm-yohashira", "mtm-nakamachi"], sources: ["visitmatsumoto.com/spot/detail_1083.html"] }),

  // Free. Founded here in 1879; known as a shrine for wishes coming true.
  // 15 minutes from the station (visitmatsumoto.com, spot 1087).
  draft({ id: "mtm-yohashira", city: c, name: "Yohashira Shrine", nameJa: "四柱神社", category: "shrine", lat: 36.2349, lon: 137.9704,
    station: "matsumoto", walk: 15, tags: ["shrines"], energy: 0.1, crowd: 0.6, discovery: 0.4, signature: 0.3, physical: 0.1,
    taste: 10, typical: 15, full: 25,
    crowdNote: "Packed for first prayers at New Year; quiet otherwise.",
    tip: "Free. A shrine of 1879 to four gods together, known locally as the place to pray for a wish to come true, at the end of Nawate-dori.",
    cost: 0, closedWeekdays: [], pairs: ["mtm-nawate"], sources: ["visitmatsumoto.com/spot/detail_1087.html"] }),
];
