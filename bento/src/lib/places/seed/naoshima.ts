import { draft, type PlaceSeed } from "./types";
import { afterHoliday } from "./holiday-shift";

const c = "naoshima";

/** Naoshima — 8 drafts: Benesse Art Site's museums on the south coast and
 *  in Honmura, the bathhouse and the pumpkin at Miyanoura. Facts from
 *  Benesse Art Site's own pages (benesse-artsite.jp/en/art/, its calendar
 *  as of 7 December 2026, and access/naoshima/). Read December 2026.
 *  Positions from OpenStreetMap. Seed values throughout. Most sites close
 *  on Mondays: when Monday is a public holiday they open and close on the
 *  Tuesday. Every site closes for its yearly maintenance in January: the
 *  dates are from Benesse Art Site's notice of 30 June 2026 (benesse-
 *  artsite.jp/en/news/20260630-3559.html, the closures of January to March
 *  2027). Prices are the online ones; on site costs ¥200 more. Walks
 *  ESTIMATED from the map: the island's pages give none. */
export const naoshima: PlaceSeed[] = [
  // Hours: 10:00 to 17:00, last entry 16:00. Closed Mondays. A timed
  // ticket booked ahead is required. Closed for its yearly maintenance 12
  // January to 19 March 2027 (the notice). Online ¥2,500 on weekdays, ¥2,700 at
  // weekends and on holidays; ¥2,800 and ¥3,000 on site.
  draft({ id: "nao-chichu", city: c, name: "Chichu Art Museum", nameJa: "地中美術館", category: "museum", lat: 34.4478, lon: 133.9848,
    station: "chichu", walk: 2, tags: ["art"], energy: 0.3, crowd: 0.5, discovery: 0.1, signature: 0.95, physical: 0.3,
    taste: 60, typical: 90, full: 120, booking: "required", lead: 7, opens: "10:00", closes: "17:00",
    crowdNote: "Timed tickets keep it calm inside; weekend and holiday slots sell out first.",
    tip: "¥2,500 booked online on weekdays, more at weekends and on site. Tadao Ando's museum dug into the hill, lit by daylight, built around Monet's Water Lilies and rooms by James Turrell and Walter De Maria. Book a time slot ahead. Last entry an hour before closing. Closed Mondays, and each winter for maintenance: in 2027 from 12 January to 19 March.",
    cost: 2500, closedWeekdays: [1], closedDates: afterHoliday([1], "next day"), closedYearly: ["01-12..03-19"], pairs: ["nao-lee-ufan"], sources: ["benesse-artsite.jp/en/art/chichu.html"] }),

  // Hours: 8:00 to 21:00, last entry 20:00. Open every day but for the
  // maintenance week, when the outdoor works close too. Online ¥1,300,
  // ¥1,500 on site; free to the hotel's guests.
  draft({ id: "nao-benesse-house", city: c, name: "Benesse House Museum", nameJa: "ベネッセハウス ミュージアム", category: "museum", lat: 34.4466, lon: 133.9925,
    station: "benesse-house", walk: 1, tags: ["art"], energy: 0.3, crowd: 0.3, discovery: 0.2, signature: 0.7, physical: 0.3,
    taste: 30, typical: 60, full: 120, opens: "08:00", closes: "21:00",
    crowdNote: "Calm; busiest at midday.",
    tip: "¥1,300 online, ¥1,500 on site. The first of the island's museums, a hotel and gallery by Tadao Ando above the sea, with art inside and out along the shore, Yayoi Kusama's yellow Pumpkin among it. Open every day and into the evening, except for a week's maintenance each January, when the works outdoors close too. Last entry an hour before closing.",
    cost: 1300, closedWeekdays: [], closedYearly: ["01-12..01-18"], pairs: ["nao-lee-ufan"], sources: ["benesse-artsite.jp/en/art/benessehouse-museum.html"] }),

  // Hours: 10:00 to 17:00, last entry 16:30. Closed Mondays, and on
  // 19 December 2026 (its calendar).
  draft({ id: "nao-lee-ufan", city: c, name: "Lee Ufan Museum", nameJa: "李禹煥美術館", category: "museum", lat: 34.4491, lon: 133.9887,
    station: "lee-ufan", walk: 1, tags: ["art"], energy: 0.2, crowd: 0.2, discovery: 0.4, signature: 0.5, physical: 0.2,
    taste: 20, typical: 40, full: 60, opens: "10:00", closes: "17:00",
    crowdNote: "Quiet.",
    tip: "¥1,200 online, ¥1,400 on site. A half-buried Tadao Ando building in a valley between Chichu and the sea, for the stone, steel and painted works of Lee Ufan. Closed Mondays, and for a week's maintenance each January. Last entry 30 minutes before closing.",
    cost: 1200, closedWeekdays: [1], closedDates: afterHoliday([1], "next day"), closedYearly: ["01-12..01-18"], pairs: ["nao-chichu", "nao-benesse-house"], sources: ["benesse-artsite.jp/en/art/lee-ufan.html"] }),

  // Houses open 10:00 to 16:30 with a midday break of an hour or more, by
  // house; tickets at the Honmura Lounge & Archive from 9:30. Closed
  // Mondays. Minamidera and Kinza by booked time only; Kinza closed to
  // 20 January 2027, Haisha 12 January to 22 February 2027, the rest for
  // the maintenance week (the notice). Some parts not accessible (its page).
  draft({ id: "nao-art-house", city: c, name: "Art House Project", nameJa: "家プロジェクト", category: "museum", lat: 34.4602, lon: 133.9975,
    station: "nokyo-mae", walk: 3, tags: ["art", "history"], energy: 0.5, crowd: 0.4, discovery: 0.2, signature: 0.75, physical: 0.4,
    taste: 45, typical: 90, full: 150, booking: "recommended", lead: 3, opens: "10:00", closes: "16:30",
    crowdNote: "Queues at the popular houses at weekends.",
    tip: "¥1,200 online for five houses, ¥600 a house; Minamidera and Kinza are booked separately by time. Old houses, a shrine and a temple in Honmura's lanes made into works of art, among them James Turrell's Minamidera, in total darkness. Each house closes for an hour or so around midday. Closed Mondays, and for a week's maintenance each January. Being old buildings, some parts aren't accessible: contact Benesse Art Site about access needs.",
    cost: 1200, closedWeekdays: [1], closedDates: afterHoliday([1], "next day"), closedYearly: ["01-12..01-18"], pairs: ["nao-ando", "nao-new-museum"], sources: ["benesse-artsite.jp/en/art/arthouse.html"] }),

  // Hours: 10:00 to 13:00 and 14:00 to 16:30, last entry 16:00. Bento has no
  // midday break, so only the morning session is stored and no visit is
  // planned into the break; the tip names the afternoon without a time.
  // Closed Mondays. No toilets inside; public ones by Minamidera. Stairs
  // inside, some parts not accessible (its page).
  draft({ id: "nao-ando", city: c, name: "ANDO Museum", nameJa: "ANDO MUSEUM", category: "museum", lat: 34.4594, lon: 133.9970,
    station: "nokyo-mae", walk: 3, tags: ["art"], energy: 0.2, crowd: 0.3, discovery: 0.4, signature: 0.35, physical: 0.2,
    taste: 15, typical: 30, full: 45, opens: "10:00", closes: "13:00",
    crowdNote: "Small; busy when a tour arrives.",
    tip: "¥600 online, ¥700 on site. A hundred-year-old wooden house in Honmura with a concrete space by Tadao Ando inside it, telling his story on the island. Shuts at 13:00 for an hour's break, then opens again for the afternoon. Closed Mondays, and for a week's maintenance each January. No toilets inside, and stairs: some parts aren't accessible, so contact Benesse Art Site about access needs.",
    cost: 600, closedWeekdays: [1], closedDates: afterHoliday([1], "next day"), closedYearly: ["01-12..01-18"], pairs: ["nao-art-house"], sources: ["benesse-artsite.jp/en/art/ando-museum.html"] }),

  // Hours: 10:00 to 16:30, last entry 16:00; outdoor works may close in
  // bad weather. Closed Mondays. Opened spring 2025.
  draft({ id: "nao-new-museum", city: c, name: "Naoshima New Museum of Art", nameJa: "直島新美術館", category: "museum", lat: 34.4579, lon: 133.9987,
    station: "nokyo-mae", walk: 5, tags: ["art"], energy: 0.3, crowd: 0.3, discovery: 0.4, signature: 0.5, physical: 0.3,
    taste: 30, typical: 60, full: 90, opens: "10:00", closes: "16:30",
    crowdNote: "Busier at weekends.",
    tip: "¥1,500 online, ¥1,700 on site. The island's newest museum, opened in 2025 in Honmura, designed by Tadao Ando, showing contemporary art from Japan and the rest of Asia. Closed Mondays, between exhibitions and for a week's maintenance each January. Last entry 30 minutes before closing.",
    cost: 1500, closedWeekdays: [1], closedDates: afterHoliday([1], "next day"), closedYearly: ["01-12..01-18"], pairs: ["nao-art-house"], sources: ["benesse-artsite.jp/en/art/nnmoa.html"] }),

  // Hours: 13:00 to 21:00, last entry 20:30 (its Japanese page). Bathroom
  // viewing tours on Saturdays, Sundays and holidays, 13:00 to 15:50. Closed
  // Mondays, for maintenance as needed, and 12 to 25 January 2027 (the
  // notice). No swimsuits, no photos inside; some parts not accessible.
  draft({ id: "nao-bath", city: c, name: "Naoshima Bath \"I♥湯\"", nameJa: "直島銭湯「I♥湯」", category: "onsen", lat: 34.4580, lon: 133.9751,
    station: "miyanoura", walk: 3, tags: ["onsen", "art", "offbeat"], energy: 0.2, crowd: 0.4, discovery: 0.3, signature: 0.45, physical: 0.1,
    taste: 30, typical: 50, full: 75, opens: "13:00", closes: "21:00",
    crowdNote: "Busiest in the late afternoon before the last boats.",
    tip: "¥660. A working public bath that is also an artwork by Shinro Ohtake, collage and junk inside and out, a few minutes from the ferry. Bring or buy a towel; no swimsuits, and no photos inside. Last entry 20:30. On Saturdays, Sundays and holidays the bathrooms are also shown on viewing tours from 13:00 to 15:50. Some parts aren't accessible: contact the bath about access needs. Closed Mondays, and for two weeks' maintenance each January.",
    cost: 660, closedWeekdays: [1], closedDates: afterHoliday([1], "next day"), closedYearly: ["01-12..01-25"], pairs: ["nao-red-pumpkin"], sources: ["benesse-artsite.jp/en/art/naoshimasento.html"] }),

  // Set on the quay at Miyanoura by the town (benesse-artsite.jp news of
  // 27 August 2026); outdoors, free to see at any time.
  draft({ id: "nao-red-pumpkin", city: c, name: "Red Pumpkin", nameJa: "赤かぼちゃ", category: "viewpoint", lat: 34.4560, lon: 133.9738,
    station: "miyanoura", walk: 2, tags: ["art", "popculture"], energy: 0.1, crowd: 0.5, discovery: 0.05, signature: 0.5, physical: 0.1,
    taste: 5, typical: 10, full: 15,
    crowdNote: "Photo queues when a ferry comes in.",
    tip: "Free. Yayoi Kusama's big red, black-spotted pumpkin on the quay at Miyanoura, the first thing most visitors see.",
    cost: 0, closedWeekdays: [], pairs: ["nao-bath"], sources: ["benesse-artsite.jp/news/20260827-3580.html", "naoshima.net/ja/art/art_miyanoura/"] }),
];
