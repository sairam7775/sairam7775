import { draft, type PlaceSeed } from "./types";
import { afterHoliday } from "./holiday-shift";

const c = "dazaifu";

/** Dazaifu — 8 drafts: the great shrine to the god of learning and the
 *  street up to it, the national museum behind it, and the ruins and
 *  temples of the old government seat of Kyushu, a short ride west; with
 *  Kamado Shrine up the hill by bus. Facts from the places' own pages,
 *  Dazaifu's tourism association and japan-guide.com. Read December 2026.
 *  Positions from en.wikipedia and ja.wikipedia where they give one;
 *  Kanzeonji and the government office ruins from the map by eye; Kamado
 *  Shrine's lower shrine, where the bus stops (NAVITIME), corrected in review. Seed
 *  values throughout. Walks are ESTIMATED from the map where no source
 *  gives one. Komyozenji is left out: it no longer opens regularly
 *  (japan-guide.com, e4852). */
export const dazaifu: PlaceSeed[] = [
  // Hours: the shortest of the year (December to mid March), from its own
  // FAQ; 6:00 to 19:30 at the longest.
  draft({ id: "daz-tenmangu", city: c, name: "Dazaifu Tenmangu", nameJa: "太宰府天満宮", category: "shrine", lat: 33.5214, lon: 130.5350,
    station: "dazaifu", walk: 5, tags: ["shrines", "history"], energy: 0.3, crowd: 0.7, discovery: 0.1, signature: 0.9, physical: 0.2,
    taste: 30, typical: 60, full: 100, window: ["before 09:00"], opens: "06:30", closes: "18:30", hoursVary: true,
    crowdNote: "Busy every day, packed at weekends, at New Year and in exam season; early mornings are calm.",
    tip: "Free. The great shrine to Sugawara no Michizane, the god of learning, where students come to pray before exams. About 6,000 plum trees flower from February into March. The treasure museum in the grounds costs ¥500 and closes on Mondays.",
    cost: 0, closedWeekdays: [], pairs: ["daz-sando", "daz-kyushu-museum"], sources: ["dazaifutenmangu.or.jp/en/plan/faq/", "japan-guide.com/e/e4851.html"] }),

  // Shops keep their own hours; most of the street is open from about 9:00
  // to about 17:30 (umegae-kikuchi.com, umegaemochi.com).
  draft({ id: "daz-sando", city: c, name: "Tenmangu approach street", nameJa: "太宰府天満宮参道", category: "street", lat: 33.5203, lon: 130.5335,
    station: "dazaifu", walk: 1, tags: ["food", "shopping"], energy: 0.2, crowd: 0.7, discovery: 0.1, signature: 0.55, physical: 0.1,
    taste: 15, typical: 35, full: 60, opens: "09:00", closes: "17:00", hoursVary: true,
    crowdNote: "Shoulder to shoulder on weekend afternoons.",
    tip: "Free to walk. The short shopping street from the station to the shrine. Try umegae mochi, a grilled rice cake filled with sweet bean paste, sold hot at a dozen stalls; the Starbucks with its lattice of wooden sticks is by the architect Kengo Kuma. Each shop keeps its own hours and days off.",
    cost: 0, closedWeekdays: [], pairs: ["daz-tenmangu"], sources: ["city.dazaifu.lg.jp/site/kanko/16906.html", "umegae-kikuchi.com"] }),

  // Closed Mondays (or the next day after a holiday Monday) and at the end
  // of December: 24 to 31 December in 2026 (kyuhaku.jp, exhibition_s78);
  // it opens on New Year's Day.
  draft({ id: "daz-kyushu-museum", city: c, name: "Kyushu National Museum", nameJa: "九州国立博物館", category: "museum", lat: 33.5184, lon: 130.5383,
    station: "dazaifu", walk: 12, tags: ["history", "art"], energy: 0.3, crowd: 0.3, discovery: 0.3, signature: 0.55, physical: 0.3,
    taste: 45, typical: 90, full: 150, opens: "09:30", closes: "17:00", closedYearly: ["12-24..12-31"],
    crowdNote: "Busy only for big special exhibitions.",
    tip: "¥700 for the collection; special exhibitions cost more. Japan's exchanges with Asia over two thousand years, in a huge glass building on the hill behind the shrine, reached by a long escalator tunnel from the shrine's grounds. Last entry 30 minutes before closing.",
    cost: 700, closedWeekdays: [1], closedDates: afterHoliday([1], "next day"), pairs: ["daz-tenmangu"], sources: ["kyuhaku.jp/visit/visit_top.html", "japan-guide.com/e/e4855.html"] }),

  // Hours: the treasure hall's, the shorter (Monday to Thursday, to 16:30;
  // Friday to Sunday to 17:00: kanzeonji.net, dazaifu.org); the grounds are
  // always open.
  draft({ id: "daz-kanzeonji", city: c, name: "Kanzeonji Temple", nameJa: "観世音寺", category: "temple", lat: 33.5155, lon: 130.5224,
    station: "dazaifu", walk: 20, tags: ["shrines", "art", "history"], energy: 0.3, crowd: 0.1, discovery: 0.6, signature: 0.35, physical: 0.3,
    taste: 30, typical: 45, full: 70, opens: "09:00", closes: "16:30", hoursVary: true,
    crowdNote: "Quiet; few visitors come this far from the shrine.",
    tip: "¥600 for the treasure hall, with its giant wooden Buddhist statues, some five metres tall and nearly a thousand years old; the grounds are free. Its bell is thought to be among the oldest in Japan. No photos inside the treasure hall. It stays open later from Friday to Sunday; last entry 30 minutes before closing.",
    cost: 600, closedWeekdays: [], pairs: ["daz-kaidanin", "daz-government-ruins"], sources: ["kanzeonji.net", "japan-guide.com/e/e4853.html"] }),

  draft({ id: "daz-kaidanin", city: c, name: "Kaidanin", nameJa: "戒壇院", category: "temple", lat: 33.5148, lon: 130.5208,
    station: "dazaifu", walk: 22, tags: ["shrines", "history"], energy: 0.1, crowd: 0.05, discovery: 0.8, signature: 0.15, physical: 0.1,
    taste: 10, typical: 15, full: 25,
    crowdNote: "Almost always empty.",
    tip: "The small grounds are free; entering the main hall costs ¥500 and must be booked ahead. A small Zen temple beside Kanzeonji, once one of the three places in Japan where monks were ordained.",
    cost: 0, closedWeekdays: [], pairs: ["daz-kanzeonji"], sources: ["kaidanin.or.jp", "japan-guide.com/e/e4853.html"] }),

  // Walk: japan-guide.com, ten minutes from Tofuromae.
  draft({ id: "daz-government-ruins", city: c, name: "Dazaifu Government Office Ruins", nameJa: "大宰府政庁跡", category: "park", lat: 33.5141, lon: 130.5152,
    station: "tofuromae", walk: 10, tags: ["history", "nature"], energy: 0.2, crowd: 0.1, discovery: 0.6, signature: 0.3, physical: 0.2,
    taste: 15, typical: 30, full: 50,
    crowdNote: "A wide lawn with room for everyone.",
    tip: "Free. The foundation stones of the government that ruled Kyushu for some five hundred years from the 7th century, in a quiet park. The small exhibition hall beside it costs ¥400 and closes on Mondays and over New Year.",
    cost: 0, closedWeekdays: [], seasons: ["sakura"], pairs: ["daz-kanzeonji", "daz-sakamoto"], sources: ["city.dazaifu.lg.jp/site/bunkazai/1897.html", "japan-guide.com/e/e4856.html"] }),

  // Walk ESTIMATED from the map: about a kilometre from Tofuromae.
  draft({ id: "daz-sakamoto", city: c, name: "Sakamoto Hachimangu", nameJa: "坂本八幡宮", category: "shrine", lat: 33.5168, lon: 130.5135,
    station: "tofuromae", walk: 15, tags: ["shrines", "offbeat"], energy: 0.1, crowd: 0.1, discovery: 0.7, signature: 0.2, physical: 0.2,
    taste: 10, typical: 15, full: 25,
    crowdNote: "Usually quiet.",
    tip: "Free. A tiny shrine linked to the poetry gathering of 730 whose preface gave the name Reiwa to the era that began in 2019. The office opens only at weekends and on holidays.",
    cost: 0, closedWeekdays: [], pairs: ["daz-government-ruins"], sources: ["gltjp.com/en/directory/item/12748/"] }),

  // No station: the Mahoroba-go community bus, Uchiyama line, from
  // Dazaifu Station, about 10 minutes and ¥100 (watabi.org; the shrine's
  // FAQ gives 10 minutes by bus from Tenmangu).
  draft({ id: "daz-kamado", city: c, name: "Kamado Shrine", nameJa: "竈門神社", category: "shrine", lat: 33.5288, lon: 130.5524,
    station: null, walk: null, tags: ["shrines", "nature", "popculture"], energy: 0.4, crowd: 0.4, discovery: 0.5, signature: 0.35, physical: 0.4,
    taste: 20, typical: 40, full: 60, skipIf: ["limited_mobility"],
    crowdNote: "Busy on autumn weekends and with fans of the Demon Slayer anime.",
    tip: "Free. A shrine for matchmaking at the foot of Mount Homan, with fine autumn colours and a modern shrine office designed by Wonderwall. A 10-minute community bus ride (¥100) from Dazaifu Station; steps and slopes.",
    cost: 0, closedWeekdays: [], seasons: ["koyo"], sources: ["dazaifutenmangu.or.jp/en/plan/faq/", "watabi.org/en/articles/kamado-shrine-guide"] }),
];
