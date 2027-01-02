import { draft, type PlaceSeed } from "./types";

const c = "ishigaki";

/** Ishigaki's drafted places, read on 23 December 2026 from the pages their
 *  comments name (and Codex's reading of them). Stays at stub coverage, and
 *  on live until flights reach Ishigaki. Positions from Wikidata, except
 *  Kabira Park's viewpoint (approximate, from the map). */
export const ishigaki: PlaceSeed[] = [
  // Free; the view from Kabira Park, a few minutes from its bus stop;
  // swimming isn't allowed in the bay; glass-bottom boats are paid
  // separately (Okinawa's cruise visitor guide, p. 10).
  draft({ id: "ish-kabira-bay", city: c, name: "Kabira Bay", nameJa: "川平湾", category: "nature", lat: 24.4505, lon: 124.1445,
    station: "kabira-park-bus", walk: 3, tags: ["nature"], energy: 0.2, crowd: 0.6, discovery: 0.1, signature: 0.9, physical: 0.1,
    taste: 20, typical: 45, full: 90,
    crowdNote: "Tour buses from late morning; the light on the water is best with the sun high.",
    tip: "Free. The bay's blue and green water among small islands, seen from Kabira Park above it. Swimming isn't allowed in the bay. Glass-bottom boats leave from the beach below (paid separately) to see the coral.",
    cost: 0, pairs: ["ish-yaima-village"], sources: ["cruise.visitokinawa.jp/ad_sys/wp-content/themes/cruiseokinawa/assets/pdf/okinawacruiseguide_2024_jp.pdf"] }),

  // ¥1,200; 09:00–17:30, last entry 17:00; seven minutes from its bus stop
  // (yaimamura.com/aboutus/).
  draft({ id: "ish-yaima-village", city: c, name: "Ishigaki Yaima Village", nameJa: "石垣やいま村", category: "museum", shelter: "partly", lat: 24.4043, lon: 124.1444,
    station: "yaima-village-bus", walk: 7, tags: ["history", "nature"], energy: 0.3, crowd: 0.4, discovery: 0.4, signature: 0.5, physical: 0.2,
    taste: 30, typical: 60, full: 90, opens: "09:00", closes: "17:30",
    crowdNote: "Tour groups at midday.",
    tip: "¥1,200. Old Yaeyama houses moved here and kept as they were, with a mangrove walk and squirrel monkeys. Last entry 17:00.",
    cost: 1200, pairs: ["ish-kabira-bay"], sources: ["yaimamura.com/aboutus/"] }),

  // ¥200; 09:00–17:00, last entry 16:30; closed Mondays, public holidays
  // (when a Monday is a holiday, the next open day too), 23 June and
  // 29 December – 3 January; about five minutes from the port (Ishigaki
  // City's visitor page and the museum's rules). The 2027 holidays that
  // aren't Mondays, and the day after each Monday holiday (the next open
  // day: after 3 May's Golden Week, 6 May), are closedDates, from the
  // Cabinet Office's 2027 holiday list.
  draft({ id: "ish-yaeyama-museum", city: c, name: "Yaeyama Museum", nameJa: "石垣市立八重山博物館", category: "museum", lat: 24.338, lon: 124.16,
    station: "ishigaki-port", walk: 5, tags: ["history"], energy: 0.2, crowd: 0.2, discovery: 0.4, signature: 0.4, physical: 0.1,
    taste: 25, typical: 45, full: 75, opens: "09:00", closes: "17:00",
    closedWeekdays: [1], closedYearly: ["12-29..01-03", "06-23..06-23"],
    closedDates: ["2027-01-12", "2027-02-11", "2027-02-23", "2027-03-21", "2027-03-23", "2027-04-29", "2027-05-04", "2027-05-05", "2027-05-06", "2027-07-20", "2027-08-11", "2027-09-21", "2027-09-23", "2027-10-12", "2027-11-03", "2027-11-23"],
    crowdNote: "Quiet.",
    tip: "¥200. The islands' history and crafts: canoes, textiles and festival masks. Last entry 16:30. Closed Mondays, public holidays (when a Monday is a holiday, the next open day too), 23 June (Okinawa Memorial Day) and 29 December – 3 January.",
    cost: 200, pairs: [], sources: ["city.ishigaki.okinawa.jp/soshiki/hakubutsukan/access_1/475.html", "city.ishigaki.okinawa.jp/material/files/group/43/kisoku-sekoukisoku.pdf"] }),

  // The public market in the Euglena Mall arcade: 09:00–20:00, closed the
  // second and fourth Sundays; nine minutes from the port
  // (ishigaki-kousetsu-ichiba.com/access). Those Sundays to the end of 2028
  // are below.
  draft({ id: "ish-public-market", city: c, name: "Ishigaki Public Market", nameJa: "石垣市公設市場", category: "market", shelter: "indoor", lat: 24.3398, lon: 124.158,
    station: "ishigaki-port", walk: 9, tags: ["food", "shopping"], energy: 0.2, crowd: 0.5, discovery: 0.3, signature: 0.5, physical: 0.1,
    taste: 20, typical: 40, full: 60, opens: "09:00", closes: "20:00",
    // New Year: the ground-floor food market closed 1–3 January 2026 and the
    // upstairs souvenir floor only on the 1st; on 31 December the food and
    // souvenir floors closed at 18:00, the third-floor restaurants at 20:00
    // (ishigaki-kousetsu-ichiba.com/info/4713). Stored as 1–3 January. The
    // upstairs specialty products shop closed for renovation after 30
    // September 2026, reopening not announced (info/4742).
    closedYearly: ["01-01..01-03"],
    closedDates: ["2026-12-27", "2027-01-10", "2027-01-24", "2027-02-14", "2027-02-28", "2027-03-14", "2027-03-28", "2027-04-11", "2027-04-25", "2027-05-09", "2027-05-23", "2027-06-13", "2027-06-27", "2027-07-11", "2027-07-25", "2027-08-08", "2027-08-22", "2027-09-12", "2027-09-26", "2027-10-10", "2027-10-24", "2027-11-14", "2027-11-28", "2027-12-12", "2027-12-26", "2028-01-09", "2028-01-23", "2028-02-13", "2028-02-27", "2028-03-12", "2028-03-26", "2028-04-09", "2028-04-23", "2028-05-14", "2028-05-28", "2028-06-11", "2028-06-25", "2028-07-09", "2028-07-23", "2028-08-13", "2028-08-27", "2028-09-10", "2028-09-24", "2028-10-08", "2028-10-22", "2028-11-12", "2028-11-26", "2028-12-10", "2028-12-24"],
    crowdNote: "Busiest late morning.",
    tip: "Free to walk in. Local produce, fish and island sweets in the covered Euglena Mall arcade; the shops around it keep their own hours. Closed the second and fourth Sundays of the month, and over New Year: last year the ground-floor food market shut 1–3 January while the upstairs shops and third-floor restaurants shut only on the 1st; on 31 December the food and souvenir floors close at 18:00, the restaurants at 20:00. The upstairs Ishigaki specialty products shop is closed for renovation (since October 2026; reopening not yet announced).",
    cost: 0, pairs: [], sources: ["ishigaki-kousetsu-ichiba.com/access", "ishigaki-kousetsu-ichiba.com/info/4713", "ishigaki-kousetsu-ichiba.com/info/4742"] }),

  // Free, always open, a view of 20–30 minutes, three minutes from its car
  // park (gltjp.com, checked by the facility and supervised by Ishigaki's
  // tourism association; read 25 December 2026), 20 minutes by car from the
  // airport. By car or taxi: Azuma Bus's lines 3 and 6 stop near it, but
  // daily buses are few (azumabus.co.jp, timetable of February 2026: out at
  // 11:20, 15:45 and 18:20, back at 14:09, 18:19 and 20:20), so a short view
  // means a wait of an hour or more. `walk` with no station is the ride back:
  // Bento's 45 minutes for such a leg, so a day trip leaves in time for its
  // boat. The signature is low so that a stop needing a taxi rarely takes
  // the place of one a bus reaches.
  draft({ id: "ish-tamatorizaki", city: c, name: "Tamatorizaki Viewpoint", nameJa: "玉取崎展望台", category: "viewpoint", lat: 24.4905, lon: 124.2789,
    station: null, walk: 45, tags: ["nature"], energy: 0.2, crowd: 0.3, discovery: 0.3, signature: 0.3, physical: 0.2,
    taste: 20, typical: 30, full: 45,
    crowdNote: "Our guess: people come and go, and few stay long.",
    tip: "Free. A hilltop view over the reef and the long Hirakubo Peninsula, reached by a paved path lined with hibiscus, about three minutes from the car park. Go by car or taxi: it's about 20 minutes from the airport, and longer from town. Buses are few: the 11:20 from the Bus Terminal gets in at 12:16, and the next back is the 14:09, so you'd have nearly two hours here.",
    cost: 0, pairs: [], sources: ["gltjp.com/ja/directory/item/16354/", "azumabus.co.jp/localbus/"] }),
];
