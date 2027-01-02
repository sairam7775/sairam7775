import { draft, type PlaceSeed } from "./types";
import { afterHoliday } from "./holiday-shift";

const c = "takamatsu";

/** Takamatsu — 8 drafts: Ritsurin Garden, the castle park and the museum by
 *  the harbour, the arcades and the waterfront, and Yashima, the plateau
 *  east of town with its temple and the open-air museum below. Facts from
 *  the places' own sites and the prefecture's and city's pages, read
 *  December 2026. Positions from OpenStreetMap. Walks from the places' own
 *  access pages where given, otherwise ESTIMATED from the map. Seed values
 *  throughout. Left out: the Isamu Noguchi Garden Museum (its site could
 *  not be read), Kompira-san at Kotohira and the islands' art. */
export const takamatsu: PlaceSeed[] = [
  // Hours by month: 7:00 to 17:00 in November to January (the shortest,
  // stored); as early as 5:30 and as late as 19:00 in summer. Open every
  // day; closes in a storm warning. Free on 1 January and 16 March. The
  // boat on the South Pond ¥850, about 30 minutes (ritsuringarden.com/
  // ritsurin/). JR Ritsurin-koen Kitaguchi 3 minutes' walk, Kotoden
  // Ritsurin-koen 10 (the same page).
  draft({ id: "tak-ritsurin", city: c, name: "Ritsurin Garden", nameJa: "栗林公園", category: "garden", lat: 34.3295, lon: 134.0439,
    station: "ritsurin-koen-kitaguchi", walk: 3, tags: ["nature", "history"], energy: 0.3, crowd: 0.4, discovery: 0.2, signature: 0.9, physical: 0.3,
    taste: 45, typical: 90, full: 150, opens: "07:00", closes: "17:00", hoursVary: true,
    crowdNote: "Calm early; tour groups from late morning.",
    tip: "¥500. A large daimyo strolling garden below Mount Shiun, ponds, bridges and pruned pines; take the boat round the South Pond (¥850, about 30 minutes). Open every day, roughly sunrise to sunset; free on 1 January and 16 March.",
    cost: 500, closedWeekdays: [], pairs: ["tak-tamamo"], sources: ["ritsuringarden.com/ritsurin/"] }),

  // West Gate (by JR Takamatsu): 7:00 to 17:00 in December and January
  // (the shortest, stored), up to 5:30 to 19:00 in summer; the East Gate
  // opens later. Closed 29 to 31 December. ¥300; free under 18. A dated
  // ticket gives a discount at Ritsurin and the Kagawa Museum (city.
  // takamatsu.kagawa.jp, the park's page, updated 1 April 2026).
  draft({ id: "tak-tamamo", city: c, name: "Tamamo Park (Takamatsu Castle)", nameJa: "玉藻公園（高松城跡）", category: "castle", shelter: "outdoor", lat: 34.3501, lon: 134.0510,
    station: "takamatsu", walk: 3, tags: ["history"], energy: 0.3, crowd: 0.3, discovery: 0.3, signature: 0.6, physical: 0.3,
    taste: 30, typical: 50, full: 90, opens: "07:00", closes: "17:00", hoursVary: true,
    crowdNote: "Quiet most of the day.",
    tip: "¥300; free under 18. The grounds of Takamatsu Castle by the harbour: stone walls, turrets and moats. Enter by the West Gate, a few minutes from the station. Keep the ticket: it gives a discount at Ritsurin Garden and the Kagawa Museum that day or the next. Closed 29 to 31 December.",
    cost: 300, closedWeekdays: [], closedYearly: ["12-29..12-31"], pairs: ["tak-kagawa-museum"], sources: ["city.takamatsu.kagawa.jp/smph/kurashi/kurashi/shisetsu/park/tamamo/bunzai2018060.html"] }),

  // Hours: 9:00 to 17:00, last entry 16:30. Closed Mondays (Tuesday when
  // Monday is a holiday), and 21 December to 1 January: the dates of both
  // 2025–26 (the prefecture's older visitor page) and 2026–27 (its notice
  // of 11 December 2026, pref.kagawa.lg.jp/kmuseum/kmuseum/tenji/josetsu/
  // r8/20261211_sengo.html). Permanent exhibition ¥500. 900 m east of JR Takamatsu
  // (kmuseum.pref.kagawa.lg.jp, visitor pages updated August and September
  // 2026). Some rooms restricted during earthquake-proofing work (its
  // notice of 7 December 2025).
  draft({ id: "tak-kagawa-museum", city: c, name: "Kagawa Museum", nameJa: "香川県立ミュージアム", category: "museum", lat: 34.3497, lon: 134.0533,
    station: "takamatsu", walk: 12, tags: ["history", "art"], energy: 0.2, crowd: 0.2, discovery: 0.4, signature: 0.3, physical: 0.2,
    taste: 30, typical: 60, full: 90, opens: "09:00", closes: "17:00",
    crowdNote: "Quiet.",
    tip: "¥500 for the permanent galleries; special exhibitions cost more. The prefecture's museum of history and art, with rooms on the life of Kukai (Kobo Daishi), born in Kagawa, and on the region's past. Last entry 30 minutes before closing. Closed Mondays, and from 21 December to 1 January.",
    cost: 500, closedWeekdays: [1], closedDates: afterHoliday([1]), closedYearly: ["12-21..01-01"], pairs: ["tak-tamamo"], sources: ["kmuseum.pref.kagawa.lg.jp"] }),

  // Free to walk; each shop keeps its own hours and days. 13 minutes' walk
  // from JR Takamatsu (kitahama-alley.com/access).
  draft({ id: "tak-kitahama", city: c, name: "Kitahama Alley", nameJa: "北浜alley", category: "street", lat: 34.3509, lon: 134.0563,
    station: "takamatsu", walk: 13, tags: ["shopping", "food"], energy: 0.3, crowd: 0.3, discovery: 0.5, signature: 0.35, physical: 0.1,
    taste: 20, typical: 45, full: 75,
    crowdNote: "Busier at weekend lunchtimes.",
    tip: "Free to walk. A cluster of cafés, small shops and galleries on the harbour front east of the castle park. Each shop keeps its own hours and days off, and many close on Tuesdays or Wednesdays.",
    cost: 0, closedWeekdays: [], pairs: ["tak-tamamo"], sources: ["kitahama-alley.com"] }),

  // The 29th-floor observation space, 10:00 to 20:00, open to anyone, but
  // to 17:00 on several December days its schedule lists without a year
  // (symboltower.com, its schedule page), so 17:00 is stored, with
  // hoursVary; free (maripla.jp/space/).
  draft({ id: "tak-symbol-tower", city: c, name: "Symbol Tower observation floor", nameJa: "高松シンボルタワー展望スペース", category: "viewpoint", shelter: "indoor", lat: 34.3525, lon: 134.0466,
    station: "takamatsu", walk: 3, tags: ["offbeat"], energy: 0.1, crowd: 0.1, discovery: 0.5, signature: 0.2, physical: 0.1,
    taste: 10, typical: 20, full: 30, opens: "10:00", closes: "17:00", hoursVary: true,
    crowdNote: "Usually near empty.",
    tip: "Free. The view from high up the tower by the station and the port: the islands of the Inland Sea, the harbour and Yashima to the east. Good while waiting for a ferry or a train. Usually open into the evening, but some days it closes at 17:00: check its schedule.",
    cost: 0, closedWeekdays: [], pairs: ["tak-tamamo"], sources: ["symboltower.com/event/entry-2721.html", "maripla.jp/space/"] }),

  // Takamatsu's central covered arcades, the longest arcade street in
  // Japan, meet under a glass dome, the tallest of any arcade in Japan
  // (travel.my-kagawa.jp, the prefecture's tourism site, spring 2025).
  draft({ id: "tak-marugamemachi", city: c, name: "Marugamemachi and the central arcades", nameJa: "高松丸亀町商店街", category: "shopping", lat: 34.3455, lon: 134.0501,
    station: "takamatsu", walk: 11, tags: ["shopping", "food"], energy: 0.3, crowd: 0.5, discovery: 0.3, signature: 0.35, physical: 0.2,
    taste: 20, typical: 45, full: 90,
    crowdNote: "Busiest on weekend afternoons.",
    tip: "Free to walk. Takamatsu's covered shopping streets, said to be the longest arcade in Japan, meeting under a tall glass dome at Marugamemachi. Udon shops, cafés and department stores, and rain doesn't matter here.",
    cost: 0, closedWeekdays: [], pairs: ["tak-ritsurin"], sources: ["kame3.jp", "travel.my-kagawa.jp/2025/spring/takamatsu-arcade.html"] }),

  // Temple 84 of the Shikoku pilgrimage; founded, by tradition, by the
  // monk Ganjin (Jianzhen) in 749–756 and moved to the south ridge by Kobo
  // Daishi in 815. Its treasure hall holds Genpei war scrolls and screens
  // (88shikokuhenro.jp/84yashimaji/). Grounds free; treasure hall 9:30 to
  // 16:30, ¥500 (my-kagawa.jp, the prefecture's tourism site); those hours
  // are stored, as the summit bus stops in the late afternoon on weekdays.
  draft({ id: "tak-yashima", city: c, name: "Yashima and Yashima-ji", nameJa: "屋島・屋島寺", category: "temple", shelter: "outdoor", lat: 34.3574, lon: 134.1012,
    station: "yashima-sanjo", walk: 3, tags: ["history", "nature"], energy: 0.4, crowd: 0.3, discovery: 0.3, signature: 0.6, physical: 0.3,
    taste: 45, typical: 90, full: 150, opens: "09:30", closes: "16:30",
    crowdNote: "Quiet on weekdays; pilgrims and families at weekends.",
    tip: "Grounds free; treasure hall ¥500. A flat-topped plateau 293 m above the sea east of town, where the Genpei war's battle of Yashima was fought. Temple 84 of the Shikoku pilgrimage stands on top, with scrolls and screens of the battle in its treasure hall, and paths lead to views over the Inland Sea. Up by the shuttle bus from JR Yashima; on weekdays the last one down leaves in the late afternoon.",
    cost: 0, closedWeekdays: [], pairs: ["tak-shikoku-mura"], sources: ["88shikokuhenro.jp/84yashimaji/", "my-kagawa.jp/point/280/"] }),

  // Hours: 9:30 to 17:00, last entry 16:30. Closed Tuesdays (the next
  // weekday when Tuesday is a holiday); no New Year closure in its 2026–27
  // calendar, which opens on Tuesday 29 December. Closes when a weather
  // warning is issued. ¥2,200. Kotoden-Yashima 5 minutes' walk, JR Yashima
  // 10 (shikokumura.or.jp, information and access pages, and the calendar
  // calendar_202604_202703_jp.pdf). Stairs on its paths; path works in
  // early 2026 made some buildings viewable from a wheelchair (its notice on
  // the barrier-free path works).
  draft({ id: "tak-shikoku-mura", city: c, name: "Shikoku Mura Museum", nameJa: "四国村ミウゼアム", category: "museum", shelter: "partly", lat: 34.3451, lon: 134.1096,
    station: "yashima", walk: 10, tags: ["history"], energy: 0.4, crowd: 0.2, discovery: 0.5, signature: 0.45, physical: 0.5,
    taste: 45, typical: 90, full: 120, opens: "09:30", closes: "17:00",
    crowdNote: "Quiet.",
    tip: "¥2,200. An open-air museum of old buildings moved here from across Shikoku, farmhouses, storehouses and a vine bridge among them, on the wooded slope at the foot of Yashima, with a gallery by Tadao Ando. The paths include slopes and steps; some buildings can be seen from a wheelchair, so ask the museum about the accessible route. Last entry 30 minutes before closing. Closed Tuesdays, and whenever a weather warning is out.",
    cost: 2200, closedWeekdays: [2], closedDates: afterHoliday([2]), pairs: ["tak-yashima"], sources: ["shikokumura.or.jp/information/"] }),
];
