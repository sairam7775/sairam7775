import { draft, type PlaceSeed } from "./types";

/** Beppu — 9 drafts: the hells (boiling hot springs) of Kannawa and
 *  Shibaseki, steam cooking, sand and spring baths, the ropeway up Mount
 *  Tsurumi, and the monkeys and aquarium on the bay. Yufuin — 8 drafts: the
 *  lake, the walking street and its baths, a Zen temple, an old shrine and
 *  its great cedar. Facts from the places' own pages, Beppu City,
 *  japan-guide.com, the city's guide (yufuin.gr.jp) and tabi-mag.jp. Read December 2026. Positions from ja.wikipedia
 *  where it gives one, the rest from the map by eye. Seed values
 *  throughout. Walks are ESTIMATED from the map. */
export const beppuYufuin: PlaceSeed[] = [
  // Hours and prices: japan-guide.com, e4702 (8:00 to 17:00; ¥450 to ¥500 a
  // hell, ¥2,400 for all seven over two days).
  draft({ id: "bep-kannawa-hells", city: "beppu", name: "Beppu hells (Kannawa)", nameJa: "別府地獄めぐり", category: "nature", lat: 33.3164, lon: 131.4730,
    station: "kannawa", walk: 5, tags: ["nature", "onsen"], energy: 0.4, crowd: 0.6, discovery: 0.1, signature: 0.85, physical: 0.3,
    taste: 45, typical: 90, full: 150, opens: "08:00", closes: "17:00",
    crowdNote: "Tour coaches from mid-morning; earliest is calmest.",
    tip: "¥2,400 for all seven hells (one entry each, over two days), or ¥450 to ¥500 each. Hot springs too hot to bathe in: the cobalt-blue Sea Hell, bubbling mud, a steaming red-orange pond. Five are a short walk apart in Kannawa; the other two are at Shibaseki.",
    cost: 2400, closedWeekdays: [], pairs: ["bep-chinoike", "bep-steam-cooking"], sources: ["beppu-jigoku.com", "japan-guide.com/e/e4702.html"] }),

  // Walk ESTIMATED: about 1.5 km from Kannawa; bus 16 takes 5 minutes,
  // twice an hour (japan-guide.com, e4702).
  draft({ id: "bep-chinoike", city: "beppu", name: "Blood Pond and Tatsumaki hells", nameJa: "血の池地獄・龍巻地獄", category: "nature", lat: 33.3285, lon: 131.4859,
    station: "kannawa", walk: 20, tags: ["nature"], energy: 0.3, crowd: 0.4, discovery: 0.3, signature: 0.5, physical: 0.3,
    taste: 20, typical: 40, full: 60, opens: "08:00", closes: "17:00",
    crowdNote: "Busy when a tour coach arrives.",
    tip: "Part of the all-hells ticket, or about ¥500 each. A pond of deep red water, and a geyser that erupts every 30 to 40 minutes under a stone lid. A 20-minute walk from Kannawa, or 5 minutes by bus 16.",
    cost: 1000, closedWeekdays: [], pairs: ["bep-kannawa-hells"], sources: ["beppu-jigoku.com", "japan-guide.com/e/e4702.html"] }),

  // 10:00 to 19:00, last order 18:00; closed the third Wednesday of each
  // month, or the Thursday when that Wednesday is a public holiday (not
  // modelled: the tip says it). Beppu City, city.beppu.oita.jp/sisetu/
  // sangyou_kankou/11kankou_11-17jikgokumushi.html, read 13 December 2026.
  draft({ id: "bep-steam-cooking", city: "beppu", name: "Jigokumushi Kobo (steam cooking)", nameJa: "地獄蒸し工房 鉄輪", category: "food", lat: 33.3156, lon: 131.4768,
    station: "kannawa", walk: 2, tags: ["food", "onsen"], energy: 0.2, crowd: 0.5, discovery: 0.3, signature: 0.5, physical: 0.1,
    taste: 30, typical: 60, full: 90, opens: "10:00", closes: "19:00",
    crowdNote: "A wait for a steam chamber at weekend lunchtimes.",
    tip: "¥600 for a large steam chamber for 15 minutes, food extra (¥150 to ¥3,000). Cook eggs, seafood and vegetables over hot-spring steam yourself. The last cooking starts at 18:00. Closed the third Wednesday of each month, or the Thursday if that Wednesday is a public holiday.",
    cost: 600, closedWeekdays: [], pairs: ["bep-kannawa-hells", "bep-kannawa-town"], sources: ["jigokumushi.com", "city.beppu.oita.jp/sisetu/sangyou_kankou/11kankou_11-17jikgokumushi.html", "japan-guide.com/e/e4707.html"] }),

  draft({ id: "bep-kannawa-town", city: "beppu", name: "Kannawa hot spring town", nameJa: "鉄輪温泉", category: "district", lat: 33.3150, lon: 131.4775,
    station: "kannawa", walk: 3, tags: ["onsen", "offbeat"], energy: 0.3, crowd: 0.3, discovery: 0.4, signature: 0.4, physical: 0.3,
    taste: 20, typical: 40, full: 60,
    crowdNote: "Quiet lanes away from the hells.",
    tip: "Free. Steep old lanes where steam rises from vents and drains everywhere, with foot baths and steam baths for the public. Best around dusk.",
    cost: 0, closedWeekdays: [], pairs: ["bep-steam-cooking"], sources: ["japan-guide.com/e/e4701.html"] }),

  // Hours: the bath from 6:30, the sand bath from 8:00 (last reception
  // 21:30), both to 22:30; closed the third Wednesday, or the Thursday when
  // that Wednesday is a public holiday (Beppu City,
  // city.beppu.oita.jp/sisetu/shieionsen/detail4.html).
  draft({ id: "bep-takegawara", city: "beppu", name: "Takegawara Onsen", nameJa: "竹瓦温泉", category: "onsen", lat: 33.2775, lon: 131.5060,
    station: "beppu", walk: 10, tags: ["onsen", "history"], energy: 0.3, crowd: 0.4, discovery: 0.3, signature: 0.55, physical: 0.2,
    taste: 30, typical: 60, full: 90, opens: "08:00", closes: "22:30",
    crowdNote: "A wait for the sand bath at busy times: eight people at once.",
    tip: "¥1,500 for the sand bath, ¥300 for the plain bath (bring your own towel and soap). Beppu's best-known bathhouse, in a wooden building of 1938: lie in a cotton robe while staff bury you in sand warmed by the spring. Last sand-bath entry at 21:30. Closed the third Wednesday of each month, or the Thursday if that Wednesday is a public holiday.",
    cost: 1500, closedWeekdays: [], sources: ["takegawara-onsen.com", "city.beppu.oita.jp/sisetu/shieionsen/detail4.html"] }),

  // Open until 1:00: closes stored as 23:59. Prices: ¥1,220, robe for the
  // sand bath ¥840 (hyotan-onsen.com/price, read 13 December 2026); cost
  // left at ¥1,020, the same band.
  draft({ id: "bep-hyotan-onsen", city: "beppu", name: "Hyotan Onsen", nameJa: "ひょうたん温泉", category: "onsen", lat: 33.3140, lon: 131.4795,
    station: "kannawa", walk: 8, tags: ["onsen"], energy: 0.3, crowd: 0.4, discovery: 0.3, signature: 0.4, physical: 0.2,
    taste: 45, typical: 90, full: 150, opens: "09:00", closes: "23:59",
    crowdNote: "Busy on weekend evenings.",
    tip: "¥1,220, plus ¥840 to rent the robe for the sand bath. A big public bathhouse with indoor and outdoor baths, a row of hot-water falls to massage the shoulders, and steam and sand baths. Open until one in the morning.",
    cost: 1020, closedWeekdays: [], pairs: ["bep-kannawa-town"], sources: ["hyotan-onsen.com/price/index.html", "japan-guide.com/e/e4701.html"] }),

  // Hours: the shortest of the year (mid November to mid March); to 17:00
  // otherwise (japan-guide.com, e4706).
  draft({ id: "bep-ropeway", city: "beppu", name: "Mount Tsurumi (Beppu Ropeway)", nameJa: "別府ロープウェイ", category: "viewpoint", shelter: "partly", lat: 33.2870, lon: 131.4515,
    station: "beppu-ropeway", walk: 1, tags: ["nature"], energy: 0.4, crowd: 0.3, discovery: 0.3, signature: 0.45, physical: 0.4,
    taste: 60, typical: 90, full: 120, opens: "09:00", closes: "16:30", hoursVary: true,
    crowdNote: "Busy on clear weekends.",
    tip: "¥1,800 return. A ropeway up Mount Tsurumi, with a view over Beppu and the bay from the upper station. The 1,375-metre summit is a further climb of about 15 minutes, with roughly 300 steps, past small shrines. It stops in strong wind; cold at the top.",
    cost: 1800, closedWeekdays: [], sources: ["beppu-ropeway.co.jp/topics/detail.php?id=202307211504243638", "japan-guide.com/e/e4706.html"] }),

  // ¥500, last entry 16:30, no food may be brought in (takasakiyama.jp,
  // guidance and information pages, read 13 December 2026); cost left at
  // ¥520, the same band.
  draft({ id: "bep-monkey-park", city: "beppu", name: "Takasakiyama Monkey Park", nameJa: "高崎山自然動物園", category: "nature", lat: 33.2558, lon: 131.5321,
    station: "takasakiyama", walk: 3, tags: ["nature"], energy: 0.3, crowd: 0.3, discovery: 0.3, signature: 0.4, physical: 0.3,
    taste: 30, typical: 60, full: 90, opens: "09:00", closes: "17:00",
    crowdNote: "Busiest at weekend feeding times.",
    tip: "¥500. Over a thousand wild monkeys come down the mountain to the feeding ground. Don't bring food into the park or feed the monkeys; avoid eye contact and don't touch them. Last entry 30 minutes before closing.",
    cost: 520, closedWeekdays: [], pairs: ["bep-umitamago"], sources: ["takasakiyama.jp/guidance/", "takasakiyama.jp/information/", "japan-guide.com/e/e4703.html"] }),

  // Closed 19 to 21 January 2027 for maintenance; longer hours at Golden
  // Week and in August (umitamago.jp, the year's calendar, read 13 December
  // 2026). Stored as the latest notice says, as every yearly closure is.
  draft({ id: "bep-umitamago", city: "beppu", name: "Umitamago Aquarium", nameJa: "大分マリーンパレス水族館 うみたまご", category: "aquarium", lat: 33.2588, lon: 131.5356,
    station: "takasakiyama", walk: 2, tags: ["nature"], energy: 0.3, crowd: 0.5, discovery: 0.2, signature: 0.35, physical: 0.2,
    taste: 45, typical: 90, full: 150, opens: "09:00", closes: "17:00", hoursVary: true,
    crowdNote: "Busy with families at weekends and in school holidays.",
    tip: "¥3,000. An aquarium by the bay known for its walrus and dolphin shows. Last entry 30 minutes before closing. Closed a few days each January for maintenance: check the dates on its calendar.",
    cost: 3000, closedWeekdays: [], closedYearly: ["01-19..01-21"], pairs: ["bep-monkey-park"], sources: ["umitamago.jp", "japan-guide.com/e/e4704.html"] }),

  // ---- Yufuin.
  draft({ id: "yuf-kinrinko", city: "yufuin", name: "Lake Kinrinko", nameJa: "金鱗湖", category: "nature", lat: 33.2667, lon: 131.3692,
    station: "yufuin", walk: 25, tags: ["nature"], energy: 0.2, crowd: 0.4, discovery: 0.1, signature: 0.6, physical: 0.2,
    taste: 15, typical: 30, full: 45, window: ["before 09:00"],
    crowdNote: "Busy by late morning; quiet at dawn, when mist often hangs over the water in the colder months.",
    tip: "Free. A small lake fed by warm springs at the end of the town's main walk, with paths, cafés and a small shrine at its southern end.",
    cost: 0, closedWeekdays: [], pairs: ["yuf-yunotsubo", "yuf-shitanyu"], sources: ["japan-guide.com/e/e4750.html"] }),

  draft({ id: "yuf-yunotsubo", city: "yufuin", name: "Yunotsubo Kaido", nameJa: "湯の坪街道", category: "street", lat: 33.2650, lon: 131.3640,
    station: "yufuin", walk: 12, tags: ["shopping", "food"], energy: 0.2, crowd: 0.7, discovery: 0.1, signature: 0.5, physical: 0.2,
    taste: 20, typical: 45, full: 90, opens: "10:00", closes: "17:00", hoursVary: true,
    crowdNote: "Crowded from late morning, especially at weekends.",
    tip: "Free to walk. The town's main street of craft shops, sweets and snacks, on the way from the station to the lake. Each shop keeps its own hours and days off.",
    cost: 0, closedWeekdays: [], pairs: ["yuf-kinrinko", "yuf-floral-village"], sources: ["yunotubo.com", "japan-guide.com/e/e4750.html"] }),

  draft({ id: "yuf-floral-village", city: "yufuin", name: "Yufuin Floral Village", nameJa: "湯布院フローラルヴィレッジ", category: "shopping", shelter: "outdoor", lat: 33.2660, lon: 131.3668,
    station: "yufuin", walk: 18, tags: ["shopping", "popculture"], energy: 0.2, crowd: 0.6, discovery: 0.2, signature: 0.3, physical: 0.2,
    taste: 15, typical: 30, full: 60, opens: "09:30", closes: "17:30",
    crowdNote: "Busy at weekends.",
    tip: "Free to walk; a few areas charge. A small village of shops built in the style of England's Cotswolds, with animals and storybook themes.",
    cost: 0, closedWeekdays: [], pairs: ["yuf-yunotsubo"], sources: ["floral-village.com", "travel.yahoo.co.jp/kanko/spot-00040101/"] }),

  draft({ id: "yuf-shitanyu", city: "yufuin", name: "Shitanyu bath", nameJa: "下ん湯", category: "onsen", lat: 33.2671, lon: 131.3697,
    station: "yufuin", walk: 25, tags: ["onsen", "offbeat"], energy: 0.2, crowd: 0.3, discovery: 0.6, signature: 0.25, physical: 0.2,
    taste: 15, typical: 20, full: 30, opens: "10:00", closes: "20:00",
    crowdNote: "Small: a few bathers at a time.",
    tip: "¥300. A very simple thatched bathhouse by the lake, with two small pools. Mixed bathing, with no separate changing rooms and almost no facilities: not for everyone.",
    cost: 300, closedWeekdays: [], pairs: ["yuf-kinrinko"], sources: ["japan-guide.com/e/e4750.html"] }),

  // No station: on the hillside north of town, by taxi. Day bathing 9:30
  // to 18:30, last entry 18:00, ¥800, closed Wednesdays and Thursdays
  // (tsukanoma.club/pg1348.html), and on 31 December and 1 January (its
  // home page, tsukanoma.club; both read 13 December 2026).
  draft({ id: "yuf-tsukanoma", city: "yufuin", name: "Tsuka no Ma (day bathing)", nameJa: "束ノ間", category: "onsen", shelter: "outdoor", lat: 33.2788, lon: 131.3611,
    station: null, walk: null, tags: ["onsen", "nature"], energy: 0.3, crowd: 0.3, discovery: 0.5, signature: 0.35, physical: 0.2,
    taste: 45, typical: 75, full: 120, opens: "09:30", closes: "18:30",
    crowdNote: "Calm on weekdays.",
    tip: "¥800 for day bathing. A ryokan on the hillside with large outdoor baths, men's and women's, looking across to Mount Yufu, among steam rising from the hot spring sources. Last entry 30 minutes before closing. Closed Wednesdays, Thursdays, 31 December and 1 January.",
    cost: 800, closedWeekdays: [3, 4], closedYearly: ["12-31..01-01"], sources: ["tsukanoma.club/pg1348.html", "tsukanoma.club", "japan-guide.com/e/e4750.html"] }),

  // Free. 8:00 to 17:00, every day (yufuin.gr.jp/spot/spot-1273, the city's
  // own guide). A Rinzai Zen temple south of Lake Kinrinko, its thatched
  // bell-tower gate and main hall from the Genroku years (1688–1704); zazen
  // on Saturday and Sunday mornings, booked by phone, by donation (7:00 to
  // 8:00 in December 2026: zazenmap.jp/calendar/388); known for
  // autumn leaves (tabi-mag.jp/ot0163). 20 to 25 minutes from the station in
  // the guides; the longer stored. Position from the city guide's map.
  draft({ id: "yuf-bussanji", city: "yufuin", name: "Bussanji", nameJa: "佛山寺", category: "temple", lat: 33.2636, lon: 131.3697,
    station: "yufuin", walk: 25, tags: ["shrines", "history"], energy: 0.2, crowd: 0.3, discovery: 0.6, signature: 0.3, physical: 0.2,
    taste: 10, typical: 20, full: 30, opens: "08:00", closes: "17:00",
    crowdNote: "Usually quiet; busier in the autumn colour.",
    tip: "Free. A Zen temple just south of Lake Kinrinko, its thatched bell-tower gate and main hall built around 1700, with Mount Yufu above the trees and a stone-walled lane leading in. Zazen on weekend mornings is early, before the temple opens to visitors at 8:00: call ahead to book and confirm the time; by donation.",
    cost: 0, closedWeekdays: [], pairs: ["yuf-kinrinko", "yuf-unagihime"], sources: ["yufuin.gr.jp/spot/spot-1273/", "tabi-mag.jp/ot0163/", "zazenmap.jp/calendar/388/"] }),

  // Free, every day. A shrine listed in the Engishiki (10th century), also
  // called Rokushogu for its six gods; joined with Bussanji until the Meiji
  // separation of shrines and temples; 15 minutes on foot from Yufuin
  // station (tabi-mag.jp/ot0164). A typhoon in 1991 felled most of its great
  // cedars, whose stumps are now honoured there
  // (yufuin.gr.jp/spot/spot-1274).
  draft({ id: "yuf-unagihime", city: "yufuin", name: "Unagihime Shrine", nameJa: "宇奈岐日女神社", category: "shrine", lat: 33.2568, lon: 131.3654,
    station: "yufuin", walk: 15, tags: ["shrines", "history"], energy: 0.2, crowd: 0.3, discovery: 0.7, signature: 0.25, physical: 0.2,
    taste: 10, typical: 20, full: 30,
    crowdNote: "Quiet, except for first prayers at New Year.",
    tip: "Free. An old shrine south of the town, named in a 10th-century register of shrines and also called Rokushogu for its six gods. A typhoon in 1991 felled most of its great cedars; the stumps are kept and honoured in the grounds. Legend says its goddess drained the lake that once filled the valley, though surveys found no sign of a lake.",
    cost: 0, closedWeekdays: [], pairs: ["yuf-ogo-cedar", "yuf-bussanji"], sources: ["yufuin.gr.jp/spot/spot-1274/", "tabi-mag.jp/ot0164/"] }),

  // Free, every day. The cedar at Ogo-sha (おおごしゃ), a branch shrine of
  // Unagihime Shrine: over 1,000 years old, 38 m tall, 13.3 m round at the
  // roots, a national Natural Monument; not to be touched; up a steep slope
  // (yufuin.gr.jp/spot/spot-1276). The guides give 20 to 30 minutes from
  // Yufuin station; the longest stored.
  draft({ id: "yuf-ogo-cedar", city: "yufuin", name: "Great cedar of Ogo-sha", nameJa: "大杵社の大スギ", category: "nature", lat: 33.2524, lon: 131.3578,
    station: "yufuin", walk: 30, skipIf: ["limited_mobility", "wheelchair", "step_free"], tags: ["nature", "shrines"], energy: 0.3, crowd: 0.1, discovery: 0.7, signature: 0.2, physical: 0.4,
    taste: 10, typical: 15, full: 20,
    crowdNote: "Quiet.",
    tip: "Free. About 30 minutes on foot from the station, the last of it up a steep lane, with stone steps in the grounds. A cedar over 1,000 years old and 38 m tall, the sacred tree of a small branch shrine of Unagihime Shrine and a national Natural Monument. Look but don't touch: its roots are protected.",
    cost: 0, closedWeekdays: [], pairs: ["yuf-unagihime"], sources: ["yufuin.gr.jp/spot/spot-1276/", "tabi-mag.jp/ot0164/", "ooitanoyama.in.coocan.jp/sub3769.html"] }),
];
