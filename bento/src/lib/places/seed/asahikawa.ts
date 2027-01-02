import { draft, type PlaceSeed } from "./types";

const c = "asahikawa";

/** Every date from `from` to `to`, both included, as YYYY-MM-DD. */
function datesFrom(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = new Date(`${from}T00:00:00Z`); d <= new Date(`${to}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) out.push(d.toISOString().slice(0, 10));
  return out;
}

/** Asahikawa's drafted places, read on 23 December 2026 from the pages their
 *  comments name. Stays at stub coverage until eight are verified.
 *  Positions from Wikidata. */
export const asahikawa: PlaceSeed[] = [
  // Adult ¥1,000 (the zoo's fee page). FY2026: summer 29 April – 15 October
  // 09:30–17:15, 16 October – 3 November 09:30–16:30, winter 11 November –
  // 7 April 10:30–15:30, last entry 15:00 all year; closed 8–28 April,
  // 4–10 November and 30 December – 1 January (the city's guide map, the
  // zoo's own page); in 2027, 8–28 April and 4–10 November (the zoo's 2027
  // calendar, as Codex read it). Last entry 15:00 in winter, 16:00 in
  // summer. Stored as winter's hours. Bus 41 or 47 from the station, about
  // 40 minutes.
  draft({ id: "ash-asahiyama-zoo", city: c, name: "Asahiyama Zoo", nameJa: "旭山動物園", category: "park", shelter: "partly", lat: 43.7681, lon: 142.4798,
    station: "asahiyama-zoo-bus", walk: 1, tags: ["nature"], energy: 0.4, crowd: 0.6, discovery: 0.1, signature: 0.8, physical: 0.3,
    taste: 90, typical: 150, full: 210, opens: "10:30", closes: "15:30", hoursVary: true,
    closedDates: ["2026-12-30", "2026-12-31", "2027-01-01", ...datesFrom("2027-04-08", "2027-04-28"), ...datesFrom("2027-11-04", "2027-11-10")],
    crowdNote: "Busiest at midday and on summer weekends; the winter mornings are quieter.",
    tip: "¥1,000. Animals seen from below, from tunnels and through glass, built to show how they move. In winter the penguins walk through the snow in the morning, and in the afternoon too until February (mornings only in March, snow permitting). Last entry 15:00 in winter; for summer and autumn, see the zoo's calendar; it closes for a few weeks in April and November between its seasons.",
    cost: 1000, pairs: [], sources: ["city.asahikawa.hokkaido.jp/asahiyamazoo/", "city.asahikawa.hokkaido.jp/asahiyamazoo/generalinformation/d052849.html", "city.asahikawa.hokkaido.jp/asahiyamazoo/generalinformation/d053767.html", "city.asahikawa.hokkaido.jp/kankou/2703/d055227_d/fil/Guidemap_Japanese.pdf"] }),

  // Adult ¥440 since 1 October 2026 (the museum's own visitor page, as Codex
  // read it; the city's guide map still says ¥350); 09:00–17:00, last
  // admission 16:30; closed the 2nd and 4th Monday from October to May (the
  // next day after a holiday) and 30 December – 4 January; ten minutes'
  // walk from JR Asahikawa. Mondays are stored all year, the safe side.
  // The day after a holiday that is a second or fourth Monday, October to May: 2027's dates.
  draft({ id: "ash-city-museum", city: c, name: "Asahikawa City Museum", nameJa: "旭川市博物館", category: "museum", lat: 43.7594, lon: 142.3506,
    station: "asahikawa", walk: 10, tags: ["history"], energy: 0.2, crowd: 0.2, discovery: 0.5, signature: 0.4, physical: 0.1,
    taste: 30, typical: 60, full: 90, opens: "09:00", closes: "17:00", closedWeekdays: [1], closedDates: ["2027-01-12", "2027-03-23", "2027-10-12"], closedYearly: ["12-30..01-04"],
    crowdNote: "Rarely crowded.",
    tip: "¥440. The history and culture of the Ainu and of the settlement of the Kamikawa basin. Last admission 16:30. Closed on some Mondays between October and May.",
    cost: 440, pairs: [], sources: ["city.asahikawa.hokkaido.jp/hakubutukan/navi/d000000.html", "city.asahikawa.hokkaido.jp/kankou/2703/d055227_d/fil/Guidemap_Japanese.pdf"] }),

  // Read 25 December 2026 (sake-park.otokoyama.com, otokoyama.com/museum/):
  // 09:00–17:00, tasting and café to 16:30, closed 31 December – 3 January,
  // entry free, tastings paid; the brewery's open day, the second Sunday of
  // February, is 10:00–15:00. Nagayama 2-jo 6-chome, two minutes' walk (its
  // own page). Position from OpenStreetMap.
  draft({ id: "ash-otokoyama", city: c, name: "Otokoyama Sake Museum", nameJa: "男山酒造り資料舘", category: "museum", lat: 43.796, lon: 142.4094,
    station: "nagayama-2jo6-bus", walk: 2, tags: ["history", "food"], energy: 0.2, crowd: 0.4, discovery: 0.4, signature: 0.5, physical: 0.1,
    taste: 30, typical: 60, full: 90, opens: "09:00", closes: "17:00", closedYearly: ["12-31..01-03"],
    datedHours: [{ date: "2027-02-14", opens: "10:00", closes: "15:00" }],
    crowdNote: "Our guess: busiest when tour buses stop between the zoo and Furano.",
    tip: "Free to go in; tastings cost extra. Old brewing tools, and woodblock prints that show how the Otokoyama name became known, at a brewery with 350 years of history. Tasting ends at 16:30, and isn't for drivers or anyone under 20. A shop and a playground with a slide shaped like a giant sake bottle are next door.",
    cost: 0, pairs: ["ash-ramen-village"], sources: ["sake-park.otokoyama.com", "otokoyama.com/museum/", "dohokubus.com/files/houmen/nagayama_heijitu.pdf"] }),

  // 11:00–20:00, free entry, some shops shorter for now (ramenmura.com, read
  // 25 December 2026). It says eight shops and lists seven: no number here.
  // No closing days on its site. 13 minutes' walk from the bus (OSRM).
  draft({ id: "ash-ramen-village", city: c, name: "Asahikawa Ramen Village", nameJa: "あさひかわラーメン村", category: "food", lat: 43.7817, lon: 142.4141,
    station: "nagayama-6jo4-bus", walk: 13, tags: ["food"], energy: 0.2, crowd: 0.5, discovery: 0.3, signature: 0.6, physical: 0.1,
    taste: 30, typical: 50, full: 75, opens: "11:00", closes: "20:00", hoursVary: true,
    crowdNote: "Our guess: queues at lunchtime, shorter in mid-afternoon.",
    tip: "Free to go in; you pay for your bowl. A group of Asahikawa's ramen shops in one place, with a small ramen shrine for photos. Some shops keep shorter hours. By taxi it is about 5 minutes from the Otokoyama Sake Museum and 15 from the zoo.",
    cost: 0, pairs: ["ash-otokoyama"], sources: ["ramenmura.com", "ramenmura.com/shopinfo.html", "dohokubus.com/files/houmen/nagayama6-jo_heijitu.pdf"] }),
];
