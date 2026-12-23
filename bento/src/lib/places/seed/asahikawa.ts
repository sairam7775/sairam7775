import { draft, type PlaceSeed } from "./types";

const c = "asahikawa";

/** Asahikawa's drafted places, read on 23 December 2026 from the pages their
 *  comments name. Stays at stub coverage until eight are verified.
 *  Positions from Wikidata. */
export const asahikawa: PlaceSeed[] = [
  // Adult ¥1,000 (the zoo's fee page). FY2026: summer 29 April – 15 October
  // 09:30–17:15, 16 October – 3 November 09:30–16:30, winter 11 November –
  // 7 April 10:30–15:30, last entry 15:00 all year; closed 8–28 April,
  // 4–10 November and 30 December – 1 January (the city's guide map, the
  // zoo's own page). The 2027 spring closure isn't published yet. Stored as
  // winter's hours. Bus 41 or 47 from the station, about 40 minutes.
  draft({ id: "ash-asahiyama-zoo", city: c, name: "Asahiyama Zoo", nameJa: "旭山動物園", category: "park", lat: 43.7681, lon: 142.4798,
    station: "asahiyama-zoo-bus", walk: 1, tags: ["nature"], energy: 0.4, crowd: 0.6, discovery: 0.1, signature: 0.8, physical: 0.3,
    taste: 90, typical: 150, full: 210, opens: "10:30", closes: "15:30", hoursVary: true,
    closedDates: ["2026-12-30", "2026-12-31", "2027-01-01"],
    crowdNote: "Busiest at midday and on summer weekends; the winter mornings are quieter.",
    tip: "¥1,000. Animals seen from below, from tunnels and through glass, built to show how they move. In winter the penguins walk through the snow at 11:00 and 14:30. Last entry half an hour before closing; it closes for a few weeks in April and November between its seasons.",
    cost: 1000, pairs: [], sources: ["city.asahikawa.hokkaido.jp/asahiyamazoo/", "city.asahikawa.hokkaido.jp/asahiyamazoo/generalinformation/d052849.html", "city.asahikawa.hokkaido.jp/asahiyamazoo/generalinformation/d053767.html", "city.asahikawa.hokkaido.jp/kankou/2703/d055227_d/fil/Guidemap_Japanese.pdf"] }),

  // Adult ¥350; 09:00–17:00; closed the 2nd and 4th Monday from October to
  // May (the next day after a holiday) and 30 December – 4 January; ten
  // minutes' walk from JR Asahikawa (the city's guide map). Mondays are
  // stored all year, the safe side.
  draft({ id: "ash-city-museum", city: c, name: "Asahikawa City Museum", nameJa: "旭川市博物館", category: "museum", lat: 43.7594, lon: 142.3506,
    station: "asahikawa", walk: 10, tags: ["history"], energy: 0.2, crowd: 0.2, discovery: 0.5, signature: 0.4, physical: 0.1,
    taste: 30, typical: 60, full: 90, opens: "09:00", closes: "17:00", closedWeekdays: [1], closedYearly: ["12-30..01-04"],
    crowdNote: "Rarely crowded.",
    tip: "¥350. The history and culture of the Ainu and of the settlement of the Kamikawa basin. Closed on some Mondays between October and May.",
    cost: 350, pairs: [], sources: ["city.asahikawa.hokkaido.jp/kankou/2703/d055227_d/fil/Guidemap_Japanese.pdf"] }),
];
