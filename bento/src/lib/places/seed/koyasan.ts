import { draft, type PlaceSeed } from "./types";

const c = "koyasan";

/** Koyasan — 10 drafts, the temples of the mountaintop town. Hours and
 *  prices from Kongobuji's own list (koyasan.or.jp/kongobuji/charges/) and
 *  the Reihokan Museum's, the rest from japan-guide.com and as noted. Read
 *  December 2026. Positions from OpenStreetMap (© OpenStreetMap
 *  contributors, ODbL); those marked approximate are from the map by eye.
 *  Seed values throughout. Walks marked ESTIMATED are from the map.
 *
 *  Year-end closures: Kongobuji's notice for 26 December 2026 to 4 January
 *  2027 (koyasan.or.jp, read 11 December 2026), kept for every year until
 *  the next one. Daishi Kyokai stays open then, without its ceremony,
 *  which keeps set times all year: so the stop is the free hall, and the
 *  ceremony an extra in its tip. Tokugawa Mausoleum and Nyonindo stop admitting 20
 *  minutes before they close, so no visit there is shorter than that.
 *
 *  Where sources disagreed on a closing time (Nyonindo, Karukayado), the
 *  shorter hours.
 *
 *  The night in a temple is a stay, not a place, so it is in the trip's
 *  words and Kongobuji's tip. */
export const koyasan: PlaceSeed[] = [
  // The lantern hall's position; the walk is the shorter way in.
  draft({ id: "koy-okunoin", city: c, name: "Okunoin", nameJa: "奥之院", category: "temple", shelter: "outdoor", lat: 34.223, lon: 135.6057,
    station: "okunoin-mae", walk: 15, tags: ["shrines", "history", "nature"], energy: 0.4, crowd: 0.5, discovery: 0.1, signature: 0.95, physical: 0.4,
    taste: 60, typical: 90, full: 120, window: ["before 10:00"],
    crowdNote: "Day visitors come between late morning and mid-afternoon; early, the cedar path is nearly empty.",
    tip: "Free, and the path is always open; the lantern hall keeps 6:00 to 17:00. Japan's largest cemetery, under giant cedars, leading to the mausoleum of Koyasan's founder. For the full two-kilometre walk, start at Ichinohashi Bridge instead of the bus stop. No photos, food or drink past the last bridge. Parts of the path are dark at night, and icy in winter.",
    cost: 0, closedWeekdays: [], seasons: ["koyo"], sources: ["koyasan.or.jp/meguru/", "japan-guide.com/e/e4901.html"] }),

  // Position approximate. Walk ESTIMATED.
  draft({ id: "koy-garan", city: c, name: "Danjo Garan", nameJa: "壇上伽藍", category: "temple", lat: 34.2131, lon: 135.5806,
    station: "senjuinbashi", walk: 8, tags: ["shrines", "history"], energy: 0.3, crowd: 0.4, discovery: 0.1, signature: 0.9, physical: 0.2,
    taste: 30, typical: 50, full: 80, opens: "08:30", closes: "17:00",
    crowdNote: "Wide grounds, so it rarely feels full.",
    tip: "The grounds are free and always open; the Great Pagoda and the main hall are ¥500 each, last entry 16:30. The heart of Koyasan: inside the vermilion pagoda, statues and painted pillars make a mandala, a map of the Buddhist universe, that you can walk into.",
    cost: 1000, closedWeekdays: [], seasons: ["koyo"], pairs: ["koy-kongobuji", "koy-reihokan"], sources: ["koyasan.or.jp/kongobuji/charges/", "japan-guide.com/e/e4902.html"] }),

  draft({ id: "koy-kongobuji", city: c, name: "Kongobuji Temple", nameJa: "金剛峯寺", category: "temple", shelter: "indoor", lat: 34.2139, lon: 135.5837,
    station: "senjuinbashi", walk: 5, tags: ["shrines", "history", "art"], energy: 0.2, crowd: 0.5, discovery: 0.1, signature: 0.85, physical: 0.2,
    taste: 30, typical: 50, full: 75, opens: "08:30", closes: "17:00",
    crowdNote: "Tour groups come through around midday; the first hour is quiet.",
    tip: "Adults ¥1,000. The head temple of Koyasan's Shingon Buddhism, with painted screens and Japan's largest rock garden. A ¥2,500 ticket also covers the two halls at Danjo Garan, the Tokugawa Mausoleum and the ceremony at Daishi Kyokai. Last entry 16:30. If you sleep at a temple, aim to be there by 17:00: dinner is early.",
    cost: 1000, closedWeekdays: [], seasons: ["koyo"], pairs: ["koy-garan"], sources: ["koyasan.or.jp/kongobuji/charges/", "japan-guide.com/e/e4903.html"] }),

  // Walk ESTIMATED.
  draft({ id: "koy-reihokan", city: c, name: "Reihokan Museum", nameJa: "高野山霊宝館", category: "museum", lat: 34.2113, lon: 135.5809,
    station: "senjuinbashi", walk: 9, tags: ["art", "history"], energy: 0.2, crowd: 0.3, discovery: 0.4, signature: 0.5, physical: 0.2,
    taste: 30, typical: 50, full: 80, opens: "09:00", closes: "17:00", closedYearly: ["12-26..01-04"],
    crowdNote: "Usually calm.",
    tip: "Adults ¥1,300. Koyasan's treasures: centuries-old statues, paintings and scrolls, some of them National Treasures. No photos or sketching in the galleries. Last entry 30 minutes before closing. It also shuts for a few days when exhibitions change. There are steps inside, and the main hall isn't heated.",
    cost: 1300, closedWeekdays: [], pairs: ["koy-garan"], sources: ["reihokan.or.jp/riyo/"] }),

  // Walk ESTIMATED.
  draft({ id: "koy-tokugawa", city: c, name: "Tokugawa Mausoleum", nameJa: "徳川家霊台", category: "memorial", lat: 34.2175, lon: 135.583,
    station: "senjuinbashi", walk: 10, tags: ["history"], energy: 0.2, crowd: 0.1, discovery: 0.6, signature: 0.4, physical: 0.3,
    taste: 20, typical: 20, full: 30, opens: "09:00", closes: "16:30", closedYearly: ["12-26..01-04"],
    crowdNote: "Few people come this far.",
    tip: "Adults ¥200. Twin halls built for the first two Tokugawa shoguns, thick with carving and gold leaf. Last entry 16:10.",
    cost: 200, closedWeekdays: [], sources: ["koyasan.or.jp/kongobuji/charges/", "japan-guide.com/e/e4907.html"] }),

  // Position approximate. Walk ESTIMATED.
  draft({ id: "koy-daishi-kyokai", city: c, name: "Daishi Kyokai", nameJa: "高野山大師教会", category: "temple", lat: 34.212, lon: 135.5835,
    station: "senjuinbashi", walk: 6, tags: ["shrines", "offbeat"], energy: 0.1, crowd: 0.2, discovery: 0.6, signature: 0.45, physical: 0.1,
    taste: 30, typical: 45, full: 75, opens: "08:30", closes: "17:00",
    crowdNote: "Quiet; ceremonies take a small group at a time.",
    tip: "Free to enter; last entry 16:30. If the times suit, join a half-hour ceremony in a darkened hall and receive the ten precepts, promises for living well (¥1,000, no booking; you sit on the floor). It starts on the hour from 9:00 to 16:00, except noon; in January and February, only at 10:00, 11:00, 13:00 and 14:00. There are none over New Year. Or trace a sutra, a Buddhist scripture, with a brush (¥1,500, about an hour; sign up by 15:00).",
    cost: 0, closedWeekdays: [], sources: ["rurubu.jp/andmore/article/17327", "koyasan.or.jp/kongobuji/charges/", "japan-guide.com/e/e4908.html"] }),

  // Walk ESTIMATED.
  draft({ id: "koy-sanmaiin", city: c, name: "Kongo Sanmai-in", nameJa: "金剛三昧院", category: "temple", lat: 34.2101, lon: 135.587,
    station: "senjuinbashi", walk: 8, tags: ["shrines", "history"], energy: 0.2, crowd: 0.2, discovery: 0.7, signature: 0.5, physical: 0.2,
    taste: 15, typical: 25, full: 40, opens: "08:00", closes: "17:00",
    crowdNote: "Off the main street and peaceful.",
    tip: "Adults ¥300, free from late November to early March. A lane off the main street leads to a pagoda some 800 years old, one of Koyasan's National Treasures. It also takes overnight guests.",
    cost: 300, closedWeekdays: [], seasons: ["koyo"], sources: ["kongosanmaiin.or.jp/en/home"] }),

  // Walk ESTIMATED.
  draft({ id: "koy-daimon", city: c, name: "Daimon Gate", nameJa: "大門", category: "temple", shelter: "outdoor", lat: 34.2131, lon: 135.5729,
    station: "senjuinbashi", walk: 18, tags: ["history", "nature"], energy: 0.3, crowd: 0.2, discovery: 0.3, signature: 0.55, physical: 0.3,
    taste: 10, typical: 20, full: 30, window: ["after 16:00"],
    crowdNote: "A few people at a time, a few more at sunset.",
    tip: "Free and always open. Koyasan's great red gate at the western edge of town, with two huge guardian statues and, on a clear evening, a view over ridge after ridge of mountains.",
    cost: 0, closedWeekdays: [], sources: ["koyasan.or.jp/meguru/"] }),

  // Walk ESTIMATED.
  draft({ id: "koy-nyonindo", city: c, name: "Nyonindo (Women's Hall)", nameJa: "女人堂", category: "temple", lat: 34.2189, lon: 135.5811,
    station: "senjuinbashi", walk: 15, tags: ["history", "offbeat"], energy: 0.2, crowd: 0.1, discovery: 0.7, signature: 0.35, physical: 0.3,
    taste: 20, typical: 20, full: 25, opens: "09:00", closes: "16:30", closedYearly: ["12-26..01-04"],
    crowdNote: "Few people stop here.",
    tip: "Free. Women were barred from Koyasan until 1872 and prayed in halls like this at its edge; only this one is left. Last entry 16:10.",
    cost: 0, closedWeekdays: [], sources: ["koyasan.or.jp/meguru/", "rurubu.jp/andmore/article/17327"] }),

  // Walk ESTIMATED; position is the bus stop outside.
  draft({ id: "koy-karukayado", city: c, name: "Karukayado", nameJa: "苅萱堂", category: "temple", lat: 34.2127, lon: 135.593,
    station: "senjuinbashi", walk: 10, tags: ["history", "shrines"], energy: 0.1, crowd: 0.2, discovery: 0.6, signature: 0.35, physical: 0.1,
    taste: 10, typical: 20, full: 30, opens: "08:00", closes: "16:00",
    crowdNote: "Quiet, though it is on the way to Okunoin.",
    tip: "Free. Pictures around the hall tell the legend of a monk who never told his apprentice that he was the boy's father.",
    cost: 0, closedWeekdays: [], sources: ["koyasan.or.jp/meguru/", "rurubu.jp/andmore/spot/80032297"] }),
];
