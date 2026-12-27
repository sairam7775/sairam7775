import { draft, type PlaceSeed } from "./types";

const c = "yudanaka";

/** Yudanaka — 8 drafts: the snow monkeys, Shibu Onsen's street and the one
 *  bath there that day visitors can use, the bath beside Yudanaka station,
 *  and four in Obuse, the chestnut town on the same railway, filed here.
 *  Facts from each place's own pages, read 27 December 2026. Positions from
 *  OpenStreetMap. Walks from the operators where given, otherwise ESTIMATED
 *  from the map; visit lengths ours unless a page gives one.
 *  Left out: Shiga Kogen, the Obuse Museum, the lamp museum. */
export const yudanaka: PlaceSeed[] = [
  // ¥1,000 (¥880 online). 9:00 to 16:00 November to March, 8:30 to 17:00
  // April to October, the last arrivals half an hour before closing; no
  // fixed closing days (jigokudani-yaenkoen.co.jp). 35 minutes from the bus
  // stop, unpaved with steps: no wheelchairs (en., access). New this winter:
  // online tickets go in first, and the day's sales may stop (information
  // 3224); the ticket centre at Kanbayashi sells to the rest (3167). The
  // bus bundle: ¥3,800 out, ¥6,800 return, until 5 April, sold to the day before
  // (nagadenbus.co.jp, Snow Monkey Pass for Bus).
  draft({ id: "yud-snow-monkeys", city: c, name: "Jigokudani Snow Monkey Park", nameJa: "地獄谷野猿公苑", category: "nature", lat: 36.7328, lon: 138.4623,
    station: "snow-monkey-park", walk: 35, skipIf: ["limited_mobility", "wheelchair", "step_free"], tags: ["nature", "onsen"], energy: 0.6, crowd: 0.8, discovery: 0.2, signature: 0.95, physical: 0.5,
    taste: 40, typical: 60, full: 90, opens: "09:00", closes: "16:00", hoursVary: true, booking: "recommended", window: ["morning", "late_morning"],
    crowdNote: "Busiest from January to March; the park publishes a calendar of the days it expects crowds.",
    tip: "¥1,000, a little less online. Wild macaques come down to a hot pool in a steep valley, and in the cold they sit in it; people can't bathe there. The walk in is 35 minutes each way from the bus stop on an unpaved path with steps, icy in winter, so wear proper boots. Be there half an hour before closing. From December to April buy your ticket online first: those go in before the rest, and on a full day others may be turned away. The monkeys are wild and some days don't come, most often in autumn, so look at the park's live camera before you set out. An express bus also runs straight from Nagano's East Exit. In winter (until 5 April 2027) buy its ticket for your date together with the park's, online up to the day before: ¥3,800 out, ¥6,800 return, park entry included. A limited number of same-day tickets are sold only at the ticket machine in Aruyo, the information office on the ground floor at the East Exit. You board in the order you queue, so if a bus is full you wait for the next. From spring to early December it's the Shiga Kogen line instead, ¥2,000 each way in 2026 without the park. Its times: nagadenbus.co.jp/express/summer/shigakogen/ The local bus from Yudanaka can be over an hour apart in the afternoon, so check it too.",
    cost: 1000, pairs: ["yud-shibu-street", "yud-shibu-oyu"], sources: ["jigokudani-yaenkoen.co.jp", "en.jigokudani-yaenkoen.co.jp/access/", "jigokudani-yaenkoen.co.jp/information/information-3224/", "jigokudani-yaenkoen.co.jp/information/information-3167/", "nagadenbus.co.jp/ticket-otoku/2022/01/snow-monkey-pass-for-busonline-ticket.php", "nagadenbus.co.jp/express/summer/shigakogen/"] }),

  // Free, always open (shibuonsen.net). Nine public baths; eight are for
  // guests of the inns only.
  draft({ id: "yud-shibu-street", city: c, name: "Shibu Onsen's old street", nameJa: "渋温泉の石畳", category: "street", lat: 36.7347, lon: 138.4329,
    station: "shibu-onsen", walk: 3, tags: ["onsen", "history", "offbeat"], energy: 0.2, crowd: 0.3, discovery: 0.4, signature: 0.6, physical: 0.2,
    taste: 20, typical: 40, full: 60, window: ["late_afternoon", "evening"],
    crowdNote: "Our guess: quiet by day, liveliest in the evening when guests go from bath to bath.",
    tip: "Free. A narrow stone lane of wooden inns, with steam rising from nine small public baths. Stay the night at an inn here and it lends you the key to all nine; people go round them in their inn's yukata. If you're only here for the day, one of them, the Oyu, is open to you.",
    cost: 0, pairs: ["yud-shibu-oyu", "yud-snow-monkeys"], sources: ["shibuonsen.net", "shibuonsen.net/onsen/sotoyu/"] }),

  // ¥800. 10:00 to 17:00 for day visitors, and closed on odd days
  // (shibuonsen.net/guide/day-use-onsen/).
  draft({ id: "yud-shibu-oyu", city: c, name: "Shibu Oyu public bath", nameJa: "渋温泉 九番湯 大湯", category: "onsen", lat: 36.7346, lon: 138.4331,
    station: "shibu-onsen", walk: 4, tags: ["onsen"], energy: 0.1, crowd: 0.3, discovery: 0.5, signature: 0.5, physical: 0.1,
    taste: 30, typical: 45, full: 60, opens: "10:00", closes: "17:00", window: ["afternoon", "late_afternoon"],
    crowdNote: "Our guess: quiet on weekdays.",
    tip: "¥800. The biggest of Shibu's nine baths, very hot, and the only one day visitors can use. Buy the ticket at the tourist office or one of the inns beside the bath, then ask at a shop or inn nearby to have the door unlocked. No soap or shampoo, and washing your hair isn't allowed. Bring a towel. It closes now and then without much notice.",
    cost: 800, pairs: ["yud-shibu-street", "yud-snow-monkeys"], sources: ["shibuonsen.net/guide/day-use-onsen/"] }),

  // ¥500. 10:00 to 21:00, last entry 20:30. Closed the first Tuesday of the
  // month, the next day after a holiday (info-yamanouchi.net/about/kaede/).
  // 2027's dates are worked out from that rule: 4 May is a holiday, so
  // the 5th. On 31 December 2026 it shuts at 18:00 with the last entry at
  // 17:00 (event/9648), stored as 17:30 so the shortest visit starts by then:
  // 2027's isn't out.
  draft({ id: "yud-kaede-no-yu", city: c, name: "Kaede no Yu, the bath by Yudanaka station", nameJa: "湯田中駅前温泉 楓の湯", category: "onsen", lat: 36.7417, lon: 138.4149,
    station: "yudanaka", walk: 1, tags: ["onsen"], energy: 0.1, crowd: 0.4, discovery: 0.4, signature: 0.4, physical: 0.1,
    taste: 30, typical: 45, full: 75, opens: "10:00", closes: "21:00", window: ["afternoon", "late_afternoon"],
    crowdNote: "Our guess: busiest just before the afternoon trains back to Nagano.",
    tip: "¥500. A hot spring bath right beside the platform, indoors and out, so it fits the wait for a train. The foot bath outside is free. Last entry 20:30. Closed on the first Tuesday of the month, or the next day when that is a holiday, and it shuts early on 31 December (in 2026 at 18:00, last entry 17:00).",
    cost: 500, datedHours: [{ date: "2026-12-31", opens: "10:00", closes: "17:30" }], closedDates: ["2027-01-05", "2027-02-02", "2027-03-02", "2027-04-06", "2027-05-05", "2027-06-01", "2027-07-06", "2027-08-03", "2027-09-07", "2027-10-05", "2027-11-02", "2027-12-07"],
    pairs: ["yud-shibu-street"], sources: ["info-yamanouchi.net/about/kaede/", "info-yamanouchi.net/event/9648/", "town.yamanouchi.nagano.jp/kanko_bunka_sports/662.html"] }),

  // ¥1,200. 9:00 to 17:00, last entry half an hour before; 12 minutes from
  // the station (hokusai-kan.com/user-guide). 10:00 to 15:00 on 31 December
  // 2026 and 1 January 2027; 31 December is otherwise a closing day
  // (news/8221), so 2027's is stored as closed.
  draft({ id: "yud-hokusai-museum", city: c, name: "Hokusai Museum, Obuse", nameJa: "北斎館", category: "museum", lat: 36.6941, lon: 138.3171,
    station: "obuse", walk: 12, tags: ["art", "history"], energy: 0.2, crowd: 0.4, discovery: 0.4, signature: 0.7, physical: 0.1,
    taste: 35, typical: 60, full: 90, opens: "09:00", closes: "17:00",
    crowdNote: "Our guess: busiest late morning at weekends and in October.",
    tip: "¥1,200. Hokusai came to Obuse in his eighties and painted here. The museum has his paintings, not only prints, and two festival floats whose ceilings he painted with a dragon, a phoenix and waves. The rest changes with each exhibition. Last entry 16:30; on 31 December 2026 and 1 January 2027 it opens 10:00 to 15:00 only, last entry 14:30.",
    cost: 1200, closedDates: ["2027-12-31"], datedHours: [{ date: "2026-12-31", opens: "10:00", closes: "15:00" }, { date: "2027-01-01", opens: "10:00", closes: "15:00" }],
    pairs: ["yud-takai-kozan", "yud-obuse-centre", "yud-ganshoin"], sources: ["hokusai-kan.com/user-guide", "hokusai-kan.com/news/8221/"] }),

  // ¥500 since April 2026. 9:00 to 17:00, last entry 16:30; closed 29
  // December to 3 January and between exhibitions (town.obuse.nagano.jp/
  // site/takaikouzan/), and on Wednesdays from December to March (docs/
  // 342786). A closing weekday holds all year here, so it is kept closed
  // and the tip says when.
  draft({ id: "yud-takai-kozan", city: c, name: "Takai Kozan Memorial Museum, Obuse", nameJa: "髙井鴻山記念館", category: "museum", lat: 36.6954, lon: 138.3166,
    station: "obuse", walk: 10, tags: ["history", "art"], energy: 0.2, crowd: 0.2, discovery: 0.7, signature: 0.35, physical: 0.2,
    taste: 30, typical: 40, full: 60, opens: "09:00", closes: "17:00",
    crowdNote: "Our guess: quiet most days.",
    tip: "¥500. The house and studio of the merchant who brought Hokusai to Obuse, a scholar and painter himself, known for his ghosts and monsters. Last entry 16:30. Closed on Wednesdays from December to March, from 29 December to 3 January, and for a few days between exhibitions.",
    cost: 500, closedWeekdays: [3], closedYearly: ["12-29..01-03"], pairs: ["yud-hokusai-museum", "yud-obuse-centre"], sources: ["town.obuse.nagano.jp/site/takaikouzan/", "town.obuse.nagano.jp/site/takaikouzan/docs/342786.html"] }),

  // Free. 5 minutes from the station, 15 across (obusekanko.jp/area-guide).
  // The shops keep their own hours; none are published for the area.
  draft({ id: "yud-obuse-centre", city: c, name: "Obuse's old centre and the chestnut lane", nameJa: "小布施 栗の小径", category: "street", lat: 36.6951, lon: 138.3173,
    station: "obuse", walk: 8, tags: ["food", "history", "shopping"], energy: 0.2, crowd: 0.4, discovery: 0.5, signature: 0.5, physical: 0.1,
    taste: 30, typical: 60, full: 100, window: ["late_morning", "lunch", "afternoon"],
    crowdNote: "Our guess: packed in September and October, when the new chestnuts come in.",
    tip: "Free. A small town centre of storehouses, breweries and chestnut sweet shops, with a lane paved in chestnut wood between two of the museums. Try chestnut rice for lunch. Some houses open their own gardens to anyone passing: look for the Open Garden sign.",
    cost: 0, pairs: ["yud-hokusai-museum", "yud-takai-kozan"], sources: ["obusekanko.jp/area-guide", "obusekanko.jp/spot/spot_area/main"] }),

  // ¥600. 9:00 to 16:30 April to October, 16:00 in November, 9:30 to 15:30
  // December to March; closed to visitors on 20 April, 23 September and 8
  // December every year, and now and then for services (ganshoin.com/guide).
  // Its own figure for a visit is about 40 minutes. 30 minutes on foot.
  draft({ id: "yud-ganshoin", city: c, name: "Ganshoin Temple, Obuse", nameJa: "岩松院", category: "temple", lat: 36.6985, lon: 138.3339,
    station: "obuse", walk: 30, tags: ["art", "shrines", "history"], energy: 0.3, crowd: 0.3, discovery: 0.6, signature: 0.55, physical: 0.3,
    taste: 25, typical: 40, full: 50, opens: "09:30", closes: "15:30", hoursVary: true,
    crowdNote: "Our guess: quiet except when a tour bus is in.",
    tip: "¥600. Look up in the main hall: a huge phoenix glaring in every direction, painted on the ceiling and credited to Hokusai at 88. It's a 30-minute walk from the station or 10 minutes by taxi; the town's shuttle bus runs mostly at weekends and not in winter. Closed to visitors on 20 April, 23 September and 8 December, and now and then for services.",
    cost: 600, closedYearly: ["04-20", "09-23", "12-08"], pairs: ["yud-hokusai-museum"], sources: ["ganshoin.com/guide", "ganshoin.com/access"] }),
];
