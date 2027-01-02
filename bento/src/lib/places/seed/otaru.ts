import { draft, type PlaceSeed } from "./types";

const c = "otaru";

/** Every date from `from` to `to`, both included, as YYYY-MM-DD. */
function datesFrom(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = new Date(`${from}T00:00:00Z`); d <= new Date(`${to}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) out.push(d.toISOString().slice(0, 10));
  return out;
}

/** Otaru's drafted places, each read on 18 December 2026 from the page its
 *  comment names. Positions from Wikidata where it has one, else
 *  APPROXIMATE. */
export const otaru: PlaceSeed[] = [
  // Finished in 1923, 1,140 m long; half filled in 1986 for the road and
  // the walk, with 63 gas lamps (ja.wikipedia 小樽運河). The walk's lamps
  // are lit from sunset to midnight and the warehouses from sunset to
  // 22:30 (the tourist association's notice, otaru.gr.jp/tourist/20261216).
  // About 10 minutes from Otaru station, ESTIMATED.
  draft({ id: "otr-canal", city: c, name: "Otaru Canal", nameJa: "小樽運河", category: "street", lat: 43.1997, lon: 141.0017,
    station: "otaru", walk: 10, tags: ["history"], energy: 0.2, crowd: 0.6, discovery: 0.1, signature: 0.9, physical: 0.1,
    taste: 20, typical: 45, full: 90, window: ["after 16:00"],
    crowdNote: "Busiest on its bridges around dusk; quieter by day and along the north canal.",
    tip: "Free. The canal was finished in 1923 and half of it filled in during the 1980s for a road and a walk, with stone warehouses along the water. The gas lamps on the walk are lit from sunset, and the warehouses are lit up in the evening. The north end of the canal is quieter, as it was.",
    cost: 0, pairs: ["otr-canal-museum", "otr-nitori-museum"], sources: ["ja.wikipedia.org/wiki/小樽運河", "otaru.gr.jp/tourist/20261216"] }),

  // About 1,200 m of Sakaimachi-dori and Ironai-dori (the tourist
  // association's Sakaimachi information page, otaru.gr.jp/shop/sakaimachi);
  // the slope from Minami-Otaru is about 7 minutes and needs shoes for snow
  // in winter (otaru-orgel.co.jp/media/13672.html). Shop hours: the Music
  // Box Museum 9:00 to 18:00, Kitaichi Glass 10:00 to 18:00 for now
  // (their own pages, below). Position APPROXIMATE.
  draft({ id: "otr-sakaimachi", city: c, name: "Sakaimachi-dori", nameJa: "堺町通り", category: "street", lat: 43.1922, lon: 141.0046,
    station: "minami-otaru", walk: 7, tags: ["shopping", "food"], energy: 0.3, crowd: 0.7, discovery: 0.1, signature: 0.7, physical: 0.2,
    taste: 30, typical: 60, full: 120,
    crowdNote: "Busy from late morning with tour groups; the early morning and late afternoon are calmer.",
    tip: "About 1.2 km of shops along Sakaimachi-dori and Ironai-dori, among them the Music Box Museum and Kitaichi Glass, with free Wi-Fi along the way. The walk down from Minami-Otaru station is a long slope: in winter, wear shoes for snow.",
    cost: 0, pairs: ["otr-music-box", "otr-kitaichi-glass"], sources: ["otaru.gr.jp/shop/sakaimachi", "otaru-orgel.co.jp/media/13672.html"] }),

  // The main hall 9:00 to 18:00, the 2nd and 3rd floors to 17:45, no
  // closing day (otaru-orgel.co.jp/shop/); 9:00 to 17:00 on 31 December and
  // 10:00 to 16:00 on 1 January (otaru-orgel.co.jp/information/21997.html),
  // stored as dated hours (0046). The steam clock stands in front of the main
  // hall and sounds every 15 minutes (otaru-orgel.co.jp/steam-clock). About
  // 7 minutes' walk from Minami-Otaru, downhill
  // (otaru-orgel.co.jp/media/13672.html).
  draft({ id: "otr-music-box", city: c, name: "Otaru Music Box Museum (main hall)", nameJa: "小樽オルゴール堂 本館", category: "shopping", lat: 43.1906, lon: 141.0078,
    station: "minami-otaru", walk: 7, tags: ["shopping", "history"], energy: 0.2, crowd: 0.7, discovery: 0.1, signature: 0.7, physical: 0.1,
    taste: 20, typical: 40, full: 60, opens: "09:00", closes: "18:00",
    datedHours: [{ date: "2026-12-31", opens: "09:00", closes: "17:00" }, { date: "2027-01-01", opens: "10:00", closes: "16:00" }],
    crowdNote: "Crowded at midday; the first hour after opening is the quietest.",
    tip: "Free to go in. Three floors of music boxes, one of the largest choices in Japan; the upper floors close a little before the ground floor. The steam clock in front of it plays a tune every 15 minutes. You can make your own music box at its workshop nearby.",
    cost: 0, pairs: ["otr-sakaimachi", "otr-kitaichi-glass"], sources: ["otaru-orgel.co.jp/shop/", "otaru-orgel.co.jp/information/21997.html", "otaru-orgel.co.jp/steam-clock"] }),

  // All shops 10:00 to 18:00 for the time being (usually 8:45 to 18:00,
  // every day; kitaichiglass.co.jp/shop/). Over New Year the main shops
  // open 9:00 to 17:00 on 31 December, 11:00 to 17:00 on 1 January and
  // 10:00 to 17:00 on 2 and 3 January, and Kitaichi Hall's last order is
  // 16:30 (kitaichiglass.co.jp/nenmatsunenshi2026_2027/), stored as dated
  // hours (0046). The entry is Kitaichi Glass
  // No. 3, the main shop on Sakaimachi-dori. The walk from Minami-Otaru is
  // ESTIMATED; position APPROXIMATE.
  draft({ id: "otr-kitaichi-glass", city: c, name: "Kitaichi Glass No. 3", nameJa: "北一硝子三号館", category: "shopping", lat: 43.1916, lon: 141.0060,
    station: "minami-otaru", walk: 10, tags: ["shopping", "art"], energy: 0.2, crowd: 0.6, discovery: 0.2, signature: 0.6, physical: 0.1,
    taste: 20, typical: 40, full: 60, opens: "10:00", closes: "18:00",
    datedHours: [
      { date: "2026-12-31", opens: "09:00", closes: "17:00" }, { date: "2027-01-01", opens: "11:00", closes: "17:00" },
      { date: "2027-01-02", opens: "10:00", closes: "17:00" }, { date: "2027-01-03", opens: "10:00", closes: "17:00" },
    ],
    crowdNote: "Busy at midday with tour groups.",
    tip: "Free to go in. Three floors of glassware, lamps and gifts from one of Otaru's glass makers. The Kitaichi Hall café inside is lit by 167 oil lamps, lit by hand each morning at opening; it takes orders until 17:00 (16:30 from 31 December to 3 January), with food only on Thursdays and weekends.",
    cost: 0, pairs: ["otr-sakaimachi", "otr-music-box"], sources: ["kitaichiglass.co.jp/shop/", "kitaichiglass.co.jp/kitaichihall/", "kitaichiglass.co.jp/nenmatsunenshi2026_2027/"] }),

  // Opened in 1880, Hokkaido's first railway; closed in 1985 (ja.wikipedia
  // 手宮線). The city keeps the steep stairs at the Sushiya-dori end closed
  // in winter (city.otaru.lg.jp/docs/2024040400017/). The walk from Otaru
  // station is ESTIMATED; position APPROXIMATE.
  draft({ id: "otr-temiya-line", city: c, name: "Former Temiya Line", nameJa: "旧国鉄手宮線", category: "street", lat: 43.1985, lon: 140.9975,
    station: "otaru", walk: 5, tags: ["history", "offbeat"], energy: 0.3, crowd: 0.2, discovery: 0.5, signature: 0.4, physical: 0.2,
    taste: 15, typical: 30, full: 60,
    crowdNote: "Quiet most of the day.",
    tip: "Free. The rails of Hokkaido's first railway, opened in 1880 and closed in 1985, kept as a path through town between the station and the canal. In winter the steep stairs at the Sushiya-dori end are closed.",
    cost: 0, pairs: ["otr-canal"], sources: ["ja.wikipedia.org/wiki/手宮線", "city.otaru.lg.jp/docs/2024040400017/"] }),

  // Otaru Art Base: November to April 10:00 to 17:00, May to October from
  // 9:30, last entry 16:30; closed every Wednesday from November to April
  // (the fourth Wednesday from May to October), and this winter on 30 and
  // 31 December and 1 January (nitorihd.co.jp/otaru-art-base/). The Nitori
  // Museum of Art ¥1,200; 10 minutes' walk from Otaru station
  // (nitorihd.co.jp/otaru-art-base/en/access/). Wednesdays are stored for
  // the whole year, the safe side.
  // The day after a holiday Wednesday, November to April: 2027's dates.
  draft({ id: "otr-nitori-museum", city: c, name: "Nitori Museum of Art", nameJa: "似鳥美術館", category: "museum", lat: 43.1973, lon: 141.0020,
    station: "otaru", walk: 10, tags: ["art", "history"], energy: 0.2, crowd: 0.3, discovery: 0.4, signature: 0.5, physical: 0.1,
    taste: 30, typical: 60, full: 90, opens: "10:00", closes: "17:00", hoursVary: true, closedWeekdays: [3],
    closedDates: ["2026-12-30", "2026-12-31", "2027-01-01", "2027-11-04"],
    crowdNote: "Rarely crowded.",
    tip: "¥1,200. An art museum in the former Hokkaido Takushoku Bank's Otaru branch, one of the Otaru Art Base's five museums, each with its own ticket. Last entry half an hour before closing. Closed on Wednesdays in winter.",
    cost: 1200, pairs: ["otr-canal"], sources: ["nitorihd.co.jp/otaru-art-base/", "nitorihd.co.jp/otaru-art-base/en/access/"] }),

  // The city museum's Canal Annex: 9:30 to 17:00, last entry 16:30, no
  // weekly closing day, closed 29 December to 3 January; adults ¥300
  // (city.otaru.lg.jp/docs/2023031200049/otarumuseum.html). 10 minutes
  // from Otaru station (city.otaru.lg.jp/docs/map/otarumuseum.html).
  // Position APPROXIMATE.
  draft({ id: "otr-canal-museum", city: c, name: "Otaru City Museum, Canal Annex", nameJa: "小樽市総合博物館 運河館", category: "museum", lat: 43.2004, lon: 141.0011,
    station: "otaru", walk: 10, tags: ["history"], energy: 0.2, crowd: 0.2, discovery: 0.4, signature: 0.4, physical: 0.1,
    taste: 30, typical: 45, full: 75, opens: "09:30", closes: "17:00", closedYearly: ["12-29..01-03"],
    crowdNote: "Quiet; a good stop out of the snow or rain.",
    tip: "¥300. The city museum's hall on the canal, in the former Otaru Warehouse. Last entry half an hour before closing.",
    cost: 300, pairs: ["otr-canal"], sources: ["city.otaru.lg.jp/docs/2023031200049/otarumuseum.html", "city.otaru.lg.jp/docs/map/otarumuseum.html", "ja.wikipedia.org/wiki/小樽運河"] }),

  // The ropeway runs 9:00 to 20:00 down in winter (last up 19:48) and to
  // 21:00 in summer; on 31 December and 2 and 3 January down to 17:00, on
  // 1 January to 16:00; winter 28 November 2026 to 28 March 2027, summer
  // from 22 April 2027, so closed 29 March to 21 April 2027
  // (tenguyama.ckk.chuo-bus.co.jp/hours-and-fees/). Stored as the
  // operator's own times, the last car down's departure from the summit:
  // winter's, the shorter season, with the four New Year days as dated
  // hours (0046), so an evening visit is planned on an ordinary day and never
  // over New Year. The visit's time includes the five-minute ride down, so a
  // visit ending by that time left the top a few minutes before the last
  // car: on the safe side. The visit starts and ends at the ropeway's foot: its price is the ¥2,000
  // return, the only way up but on foot, and its time includes the two
  // 5-minute rides and the wait (every 12 minutes; ropeway page below), so
  // a day counts the ticket once wherever the visit falls. Position: the
  // summit, APPROXIMATE.
  draft({ id: "otr-tenguyama", city: c, name: "Tenguyama (ropeway and viewpoint)", nameJa: "天狗山ロープウエイ", category: "viewpoint", shelter: "partly", lat: 43.1684, lon: 140.9698,
    station: "tenguyama-sanroku", walk: 1, tags: ["nature"], energy: 0.2, crowd: 0.4, discovery: 0.3, signature: 0.7, physical: 0.1,
    taste: 45, typical: 75, full: 105, opens: "09:00", closes: "20:00", hoursVary: true, window: ["after 16:00"],
    datedHours: [
      { date: "2026-12-31", opens: "09:00", closes: "17:00" }, { date: "2027-01-01", opens: "09:00", closes: "16:00" },
      { date: "2027-01-02", opens: "09:00", closes: "17:00" }, { date: "2027-01-03", opens: "09:00", closes: "17:00" },
    ],
    closedDates: datesFrom("2027-03-29", "2027-04-21"),
    crowdNote: "Busiest at sunset; the last cars down can queue.",
    tip: "The price is the ropeway up and back down, about five minutes each way, every 12 minutes; the time here includes both rides. Otaru's streets and port spread below, best at dusk and after dark. The hours are the last car down: 20:00 in winter and later in summer, 17:00 on 31 December and 2 and 3 January, 16:00 on 1 January; it is shut in spring between its seasons; check the last bus back to the station before going up.",
    cost: 2000, pairs: [], sources: ["tenguyama.ckk.chuo-bus.co.jp/hours-and-fees/", "tenguyama.ckk.chuo-bus.co.jp/ropeway/"] }),
];
