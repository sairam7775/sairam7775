import { draft, type PlaceSeed } from "./types";

const c = "onomichi";

/** Onomichi — 8 drafts: Senkoji hill above the town (the temple, the
 *  view from the top, the art museum, the path of literary stones and the
 *  cat lane on the way down), Jodo-ji to the east, and bicycles for the
 *  Shimanami Kaido from the station. Facts from the places' own sites and
 *  the city's pages, read December 2026. Positions from OpenStreetMap;
 *  the observation deck, the path and Jodo-ji APPROXIMATE. Walks from the
 *  places' own pages where given, otherwise ESTIMATED from the map. Seed
 *  values throughout. The ropeway is closed 7 to 25 December 2026 for its
 *  inspection; the hill can be walked (about 30 minutes). */
export const onomichi: PlaceSeed[] = [
  // Hours 9:00 to 17:00; no entry fee shown. Founded, by tradition, by
  // Kobo Daishi in 806; the main hall built in 1686. 10 minutes' walk down
  // from the ropeway's top station (senkouji.jp, home page and model
  // course).
  draft({ id: "onm-senkoji", city: c, name: "Senkoji", nameJa: "千光寺", category: "temple", lat: 34.4104, lon: 133.1987,
    station: "senkoji-sancho", walk: 10, tags: ["shrines", "history"], energy: 0.4, crowd: 0.4, discovery: 0.2, signature: 0.8, physical: 0.5,
    taste: 30, typical: 45, full: 75, opens: "09:00", closes: "17:00",
    crowdNote: "Busy around midday at weekends.",
    tip: "Free. A temple on the rocks of the hillside above Onomichi, founded, it is said, by Kobo Daishi in 806, its red hall of 1686 looking out over the strait and the town. The usual ways up have steps: down from the ropeway's top station, or up the lanes from town. A sloping route from the top station runs down past the museum to the temple; check access to its individual buildings.",
    cost: 0, closedWeekdays: [], pairs: ["onm-peak", "onm-literature-path"], sources: ["senkouji.jp", "senkouji.jp/discovery/modelcourse.php"] }),

  // PEAK, the 63 m observation deck at the top of Senkoji Park, 2 minutes
  // from the ropeway's top station; the park is open round the clock, the
  // deck's lift 9:00 to 17:15 (senkouji.jp model course; city page 1316).
  draft({ id: "onm-peak", city: c, name: "Senkoji Park observation deck (PEAK)", nameJa: "千光寺頂上展望台 PEAK", category: "viewpoint", lat: 34.4117, lon: 133.1967,
    station: "senkoji-sancho", walk: 2, tags: ["nature"], energy: 0.2, crowd: 0.4, discovery: 0.2, signature: 0.7, physical: 0.2,
    taste: 15, typical: 20, full: 40,
    crowdNote: "Busiest at sunset and during the cherry blossom.",
    tip: "Free. A 63-metre deck at the top of Senkoji Park, with the view over Onomichi's rooftops, the narrow strait and the islands of the Inland Sea. The park is open round the clock; the deck's lift runs in the daytime.",
    cost: 0, closedWeekdays: [], pairs: ["onm-senkoji", "onm-museum"], sources: ["senkouji.jp/discovery/modelcourse.php", "city.onomichi.hiroshima.jp/site/onomichikanko/1316.html"] }),

  // From the top of the park down to Senkoji, with 25 stones carved with
  // writing by authors linked to Onomichi (senkouji.jp model course).
  draft({ id: "onm-literature-path", city: c, name: "Path of Literature", nameJa: "文学のこみち", category: "street", lat: 34.4110, lon: 133.1975,
    station: "senkoji-sancho", walk: 2, skipIf: ["limited_mobility", "wheelchair", "step_free"], tags: ["history", "nature"], energy: 0.3, crowd: 0.3, discovery: 0.4, signature: 0.4, physical: 0.4,
    taste: 15, typical: 25, full: 40,
    crowdNote: "Quiet.",
    tip: "Free. The walk down from the top of Senkoji Park to the temple, past 25 natural stones carved with poems and passages by writers linked to Onomichi. Uneven steps; not a step-free route.",
    cost: 0, closedWeekdays: [], pairs: ["onm-senkoji"], sources: ["senkouji.jp/discovery/modelcourse.php"] }),

  // About 200 m of narrow lane from the three-storey pagoda of Tenneiji
  // east past Ushitora shrine, lined with stones painted as cats by the
  // artist Sonoyama Shunji (senkouji.jp model course). Walk from the
  // ropeway's foot ESTIMATED from the map.
  draft({ id: "onm-cat-alley", city: c, name: "Cat Alley", nameJa: "猫の細道", category: "street", lat: 34.4106, lon: 133.2005,
    station: "senkoji-sanroku", walk: 5, skipIf: ["limited_mobility", "wheelchair", "step_free"], tags: ["offbeat", "art"], energy: 0.3, crowd: 0.4, discovery: 0.3, signature: 0.5, physical: 0.4,
    taste: 15, typical: 25, full: 40,
    crowdNote: "Busy on weekend afternoons.",
    tip: "Free. A narrow lane of about 200 m on the hillside by Tenneiji's three-storey pagoda, lined with lucky cat stones painted by the artist Sonoyama Shunji, and often real cats too. Steps and slopes; not a step-free route.",
    cost: 0, closedWeekdays: [], pairs: ["onm-senkoji"], sources: ["senkouji.jp/discovery/modelcourse.php"] }),

  // Hours 9:00 to 17:00, last entry 16:30. Closed Mondays except holidays,
  // between exhibitions, and 29 December to 3 January. ¥310 for its own
  // exhibitions, special exhibitions priced each. Renovation designed by
  // Tadao Ando, reopened 11 January 2003 in Senkoji Park (onomichi-museum.jp,
  // home, ticket and about pages).
  draft({ id: "onm-museum", city: c, name: "Onomichi City Museum of Art", nameJa: "尾道市立美術館", category: "museum", lat: 34.4100, lon: 133.1957,
    station: "senkoji-sancho", walk: 3, tags: ["art"], energy: 0.2, crowd: 0.2, discovery: 0.4, signature: 0.35, physical: 0.2,
    taste: 20, typical: 45, full: 75, opens: "09:00", closes: "17:00",
    crowdNote: "Quiet.",
    tip: "¥310 for its own exhibitions; special exhibitions cost more. A small art museum in Senkoji Park, its building remade by Tadao Ando, with views of the town from the café. Last entry 30 minutes before closing. Closed Mondays, or the following day when Monday is a holiday, between exhibitions and over the New Year.",
    cost: 310, closedWeekdays: [1], closedYearly: ["12-29..01-03"], pairs: ["onm-peak"], sources: ["onomichi-museum.jp"] }),

  // Regular viewing 9:00 to 16:00, last entry 15:45; ¥300, ¥500 from 1
  // January 2027 (stored, the dearer band). Closed 1 to 4 January. The main
  // hall is a National Treasure; the guided special viewing (by phone) adds
  // the inner halls and the garden, a Place of Scenic Beauty. Bus from JR
  // Onomichi about 5 minutes to Jodoji-shita, then steps; about 25 minutes
  // on foot (jyodoji-onomichi.jp/access.html).
  draft({ id: "onm-jodoji", city: c, name: "Jodo-ji", nameJa: "浄土寺", category: "temple", lat: 34.4097, lon: 133.2163,
    station: "onomichi", walk: 25, tags: ["shrines", "history"], energy: 0.3, crowd: 0.2, discovery: 0.5, signature: 0.5, physical: 0.3,
    taste: 30, typical: 45, full: 90, opens: "09:00", closes: "16:00",
    crowdNote: "Quiet.",
    tip: "¥500 from 1 January 2027 (¥300 until then). A temple by the sea at the east end of town whose main hall is a National Treasure; Regular admission includes the garden; a separately priced guided visit, booked by phone, adds halls and treasures otherwise closed. A short bus ride from the station, then steps; about 25 minutes on foot. Last entry 15 minutes before closing. Closed 1 to 4 January.",
    cost: 500, closedWeekdays: [], closedYearly: ["01-01..01-04"], pairs: ["onm-cat-alley"], sources: ["jyodoji-onomichi.jp/access.html"] }),

  // Shimanami rental cycles at terminal No. 1 in front of JR Onomichi:
  // 8:00 to 19:00, 8:00 to 18:00 from December to February (the shorter,
  // stored); no year-end closure there. Ordinary bike ¥3,000 a day,
  // electric-assist ¥4,000, e-bike ¥8,000 (same day only); return by
  // closing; drop-off at another terminal for some bikes; helmets free
  // (shimanami-cycle.or.jp, rental page and the notice of 20 November 2026).
  draft({ id: "onm-shimanami-cycling", city: c, name: "Shimanami Kaido by rental bike", nameJa: "しまなみ海道サイクリング", category: "sport", lat: 34.4047, lon: 133.1934,
    station: "onomichi", walk: 1, skipIf: ["limited_mobility", "wheelchair", "step_free"], tags: ["nature", "offbeat"], energy: 0.8, crowd: 0.2, discovery: 0.3, signature: 0.6, physical: 0.7,
    taste: 120, typical: 240, full: 420, opens: "08:00", closes: "18:00", hoursVary: true,
    crowdNote: "Bikes can run short on spring and autumn weekends.",
    tip: "¥3,000 a day for an ordinary bike, ¥4,000 electric-assist, from the rental terminal in front of the station; helmets free. Ride as far as you like along the Shimanami Kaido's bridges and islands, and come back, or leave some bikes at another terminal. Take the ferry to Mukaishima to start; the Onomichi Bridge is narrow and busy, not for bikes. Wear the helmet, ride only in daylight (night riding is not allowed), and return the bike before the terminal closes, earlier in winter.",
    cost: 3000, closedWeekdays: [], pairs: [], sources: ["shimanami-cycle.or.jp/rental/rental", "shimanami-cycle.or.jp/rental/202611/9874"] }),

  // Five shopping streets in a row, under cover, east from near the
  // station between the railway and the sea (onomichi-hondoori.jp). Free;
  // shops keep their own hours. Walk ESTIMATED from the map.
  draft({ id: "onm-hondori", city: c, name: "Onomichi Hondori arcades", nameJa: "尾道本通り商店街", category: "shopping", lat: 34.4083, lon: 133.2008,
    station: "onomichi", walk: 5, tags: ["shopping", "food"], energy: 0.2, crowd: 0.3, discovery: 0.3, signature: 0.35, physical: 0.1,
    taste: 15, typical: 40, full: 75,
    crowdNote: "Quiet on weekdays.",
    tip: "Free to walk. Five old shopping streets joined end to end under cover, running east from near the station between the railway and the sea, with cafés, food stalls and old shops. Lanes up the hill to the temples start from it. Each shop keeps its own hours.",
    cost: 0, closedWeekdays: [], pairs: ["onm-cat-alley"], sources: ["onomichi-hondoori.jp"] }),
];
