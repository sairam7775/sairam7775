import { datesFrom } from "./dates-from";
import { nthWeekdayIn2027 } from "./holiday-shift";
import { draft, type PlaceSeed } from "./types";

const c = "izu";
/** The Izu Peninsula — 10 drafts: Kinomiya Shrine in Atami; Tokai-kan in
 *  Ito; the Jogasaki coast and Mount Omuro near Izu-Kogen; the Kawazu cherry
 *  festival and the seven falls up the valley; the Shimoda Ropeway and Perry
 *  Road in Shimoda; Shuzen-ji and the bamboo path in Shuzenji.
 *  Facts from each place's own page or the local tourism body's, all read 2
 *  January 2027: kinomiya.or.jp; Ito's tourism association (itospa.com spot
 *  pages 52002, 54002, 54003); omuroyama.com; the festival's official site
 *  (kawazuzakura.jp) and Kawazu's tourism association (kawazu-onsen.com);
 *  the seven falls' tourism association (nanadaru.com); ropeway.co.jp;
 *  Shimoda's tourism association (shimoda-city.info/guide) and ryosenji.net;
 *  shuzenji-temple.jp and Shuzenji's tourism association
 *  (shuzenji-kankou.com). Positions: OpenStreetMap (Nominatim). Walks are the
 *  pages' own where they give one, else ESTIMATED by Bento's rule (straight
 *  line × 1.3 at 80 m a minute; noted at each). Lengths of a visit, crowd
 *  notes and best times are ours, unless a page gives them (noted).
 *  Mount Omuro and the seven falls have no station: only Tokai Bus goes
 *  there, and its times are published only through NAVITIME's service,
 *  which Bento doesn't use, so the engine's 45-minute guess stands in.
 *  Left out: the west coast (Dogashima, Toi), Mount Amagi and Joren Falls,
 *  Izu-Nagaoka, Atagawa and Inatori, the MOA Museum and Atami Castle,
 *  Shimoda's beaches and Shimoda Park, the Izu-Kogen museums. */

// Tokai-kan's closing days (itospa.com/spot/detail_52002.html): 「毎月第３火曜日
// 祝祭日の場合は翌日と１月１日」. No third Tuesday of 2027 is a holiday, so
// none moves. Written out for 2027 only (izu.test.ts fails from 1 November
// 2027).
const TOKAIKAN_SHUT = nthWeekdayIn2027(3, 2);

// The 37th Kawazu cherry festival, 6 February (Sat) to 7 March (Sun) 2027, 30
// days (kawazuzakura.jp, "2027年の開催日程（2月6日〜3月7日）が決定しました").
// As the Carp's games: shut on every other day of 2027; 2028's dates
// aren't out (izu.test.ts fails from 1 November 2027).
const FESTIVAL_OFF = datesFrom("2027-01-01", "2027-12-31").filter((d) => d < "2027-02-06" || d > "2027-03-07");

export const izu: PlaceSeed[] = [
  // Free. kinomiya.or.jp (the top page and /top/praying/access/): the sacred
  // camphor, a natural monument of the nation, over 2,000 years old, about
  // 24 m round the trunk, second among Japan's giant trees in the
  // Environment Agency's 1992 survey; 「開頭時間 9：00～17：00」 (prayers
  // taken to 16:30), the one time the shrine publishes. INTERPRETED: the
  // label doesn't say it is for the grounds; Bento reads it as the shrine's
  // opening hours and stores it so, and the tip says to check;
  // about 18 minutes (1.6 km) on foot from JR Atami, 5 from Kinomiya, the
  // next stop on the Ito Line (not in Bento); steps up to the main hall, with
  // a way round the staff show you. Position: OpenStreetMap.
  draft({ id: "izu-kinomiya", city: c, name: "Kinomiya Shrine", nameJa: "來宮神社", category: "shrine", lat: 35.1001, lon: 139.0679,
    station: "atami", walk: 18, tags: ["shrines", "nature"], energy: 0.2, crowd: 0.6, discovery: 0.4, signature: 0.6, physical: 0.3,
    taste: 20, typical: 40, full: 60, opens: "09:00", closes: "17:00",
    crowdNote: "Our guess: busy at weekends and holidays, quietest early on a weekday.",
    tip: "Free; the shrine's page gives 9:00 to 17:00, without saying whether that is for the grounds, so check before you go early or late. Its sacred camphor tree is over 2,000 years old and about 24 m round the trunk, a national natural monument and the second-largest tree in Japan in the Environment Agency's 1992 survey. About 18 minutes on foot from Atami Station, or 5 from Kinomiya Station, the next stop on the Ito Line. There are steps up to the main hall; ask the staff for the way round them.",
    cost: 0, sources: ["kinomiya.or.jp", "kinomiya.or.jp/top/praying/access/"] }),

  // ¥300 from April 2026 (children ¥150). itospa.com/spot/detail_52002.html:
  // opened in 1928 as an inn for ordinary guests, a wooden building of fine
  // timbers and crafted details; not barrier-free, no wheelchairs inside;
  // 9:00 to 21:00, last entry 20:00 (stored as closing); shut the third
  // Tuesday of each month (the next day after a holiday) and 1 January; a
  // visit 30 to 90 minutes (the page's); 7 minutes on foot from JR Ito; the
  // cafe seats about 60; free with a disability card (or the Mirairo ID
  // app) for the holder and one companion. Position: OpenStreetMap.
  draft({ id: "izu-tokaikan", city: c, name: "Tokai-kan (old wooden inn)", nameJa: "東海館", category: "museum", lat: 34.9717, lon: 139.0971,
    station: "ito", walk: 7, skipIf: ["wheelchair", "step_free"], tags: ["history", "offbeat"], energy: 0.2, crowd: 0.3, discovery: 0.5, signature: 0.6, physical: 0.2,
    taste: 30, typical: 45, full: 90, opens: "09:00", closes: "20:00",
    closedDates: TOKAIKAN_SHUT, closedYearly: ["01-01"],
    crowdNote: "Our guess: quiet on weekdays; busiest on weekend afternoons.",
    tip: "¥300, children ¥150. A wooden onsen inn from 1928, built for ordinary guests by craftsmen who showed off in the corridors, stairs and doorways with fine cypress and cedar and oddly shaped timbers; now open to visit, with a cafe. Open from 9:00, with last entry at 20:00, an hour before closing; shut on the third Tuesday of each month (the next day when that is a holiday) and on 1 January. The building isn't barrier-free and can't be visited in a wheelchair. Free with a disability card, or the Mirairo ID app, for the holder and one companion. 7 minutes on foot from Ito Station.",
    cost: 300, sources: ["itospa.com/spot/detail_52002.html"] }),

  // Free. itospa.com/spot/detail_54002.html: formed by lava from Mount
  // Omuro's eruption about 4,000 years ago; the Picnical course and nature
  // trail, about 9 km in all; the Kadowaki suspension bridge, 48 m long and
  // about 23 m high; the Kadowaki lighthouse's lookout, 360° over the Izu
  // islands and the Amagi range; hydrangeas in June, lilies in July; about 35
  // minutes on foot from Jogasaki-Kaigan station. Position: the bridge
  // (OpenStreetMap). `physical` 0.4 and the limited-mobility, wheelchair and
  // step-free skips are ours (Bento's judgement, like every skip, as
  // Mikurigaike's 15-minute walk is skipped): a 35-minute walk in and a
  // cliff-top path; no page read says whether a wheelchair can reach the
  // bridge.
  draft({ id: "izu-jogasaki", city: c, name: "Jogasaki coast and Kadowaki suspension bridge", nameJa: "城ヶ崎海岸（門脇吊橋）", category: "nature", lat: 34.8905, lon: 139.1387,
    station: "jogasaki-kaigan", walk: 35, skipIf: ["limited_mobility", "wheelchair", "step_free"], tags: ["nature"], energy: 0.5, crowd: 0.5, discovery: 0.3, signature: 0.8, physical: 0.4,
    taste: 30, typical: 60, full: 180,
    crowdNote: "Our guess: the bridge queues at weekends around midday; the cliff path beyond is quiet.",
    tip: "Free, open ground. Black lava cliffs left by Mount Omuro's eruption about 4,000 years ago, with a cliff-top path of about 9 km in all. The Kadowaki suspension bridge, 48 m long and about 23 m above the sea, is the famous part, and the lighthouse beside it has a lookout over the Izu islands and the Amagi mountains. About 35 minutes on foot from Jogasaki-Kaigan Station. Hydrangeas in June.",
    cost: 0, sources: ["itospa.com/spot/detail_54002.html"] }),

  // ¥1,000 return on the lift (children ¥500). itospa.com/spot/
  // detail_54003.html: 580 m; the lift up; a walk of about 1 km round the
  // crater rim with views of Fuji, the Izu islands and Sagami Bay; Sengen
  // shrine and archery in the crater; the yamayaki, burning the whole
  // mountain, on the second Sunday of February; hours 9:00 to 16:15 from 1
  // October to 5 March (to 16:45 then 17:15 later in the year: the shortest
  // stored, with hoursVary); no closing day. omuroyama.com: up from 9:00,
  // last up 16:00, last down 16:15; by Tokai Bus from Ito or Izu-Kogen
  // station to the last stop, "シャボテン公園・大室山行き" or "シャボテン公園行き".
  // Its FAQ (omuroyama.com/question/): a two-seat lift; wheelchair users can
  // ride it if they can stay seated (staff stop it for boarding), but the
  // path round the crater can't be done in a wheelchair, and pushchairs
  // shouldn't go on it (steep); the lift stops in bad weather and strong
  // wind, and for maintenance on some days each June and December. Its
  // status is posted on the site by 9:00 each day (the status notice). So
  // no skip: the lift and the top are open to a seated wheelchair user.
  // No station: see the file's note. Position: the summit (OpenStreetMap).
  draft({ id: "izu-omuroyama", city: c, name: "Mount Omuro (lift to the crater)", nameJa: "大室山", category: "viewpoint", lat: 34.9031, lon: 139.0948,
    station: null, walk: null, tags: ["nature"], energy: 0.3, crowd: 0.6, discovery: 0.3, signature: 0.8, physical: 0.3,
    taste: 30, typical: 60, full: 90, opens: "09:00", closes: "16:15", hoursVary: true,
    crowdNote: "Our guess: a queue for the lift at weekend midday; early is calmer.",
    tip: "¥1,000, the lift up and down; children ¥500. A volcano shaped like an upturned bowl: the lift takes you up, and a walk of about 1 km round the crater rim looks out to Mount Fuji, the Izu islands and Sagami Bay. The last lift up is at 16:00 and the last down at 16:15 in winter, later in spring and summer. The whole mountain is burnt each year on the second Sunday of February. The lift stops in bad weather and strong wind, and on some maintenance days in June and December; the site posts whether it runs by 9:00 each day. Wheelchair users who can stay seated can ride the lift (staff stop it for boarding), but the path round the crater isn't possible in a wheelchair, and it is too steep for pushchairs. Tokai Bus runs from Ito and Izu-Kogen stations to the last stop, in front of the lift; Bento has no times for it, so check the bus back on Tokai Bus's site before you go.",
    cost: 1000, sources: ["itospa.com/spot/detail_54003.html", "omuroyama.com", "omuroyama.com/access/", "omuroyama.com/question/"] }),

  // Free. kawazuzakura.jp: the 37th festival, 6 February to 7 March 2027;
  // its dates and the best bloom don't always match; the light-up 18:00 to
  // 21:00 around Yakata bridge and Odoriko Onsen Kaikan on every festival
  // day; about 3 minutes on foot from Kawazu station to the trees by the
  // river; the Odoriko about 2 h 40 from Tokyo. kawazu-onsen.com/sakura/: an
  // early cherry found in Kawazu in 1955, opening from early February and
  // about a month to full bloom; full bloom lasts a week to ten days; about
  // 850 trees along the river, about 8,000 in the town; stalls and events.
  // kawazuzakura.jp again: about 620,000 visitors (「約62万人が訪れる」);
  // crowded even on weekdays at the best bloom (「見頃の時期は平日も混雑し
  // ます」); park and ride by train from Izu-Kogen suggested. Izukyu's
  // timetable page (izukyu.co.jp/train/): limited expresses that run on
  // some days only, 1 December 2026 to 28 February 2027, beyond the four
  // daily Odoriko Bento times.
  // Position: Yakata bridge (OpenStreetMap).
  draft({ id: "izu-kawazu-sakura", city: c, name: "Kawazu cherry blossom festival", nameJa: "河津桜まつり", category: "park", lat: 34.7455, lon: 138.9945,
    station: "kawazu", walk: 3, tags: ["nature"], energy: 0.3, crowd: 0.9, discovery: 0.2, signature: 0.9, physical: 0.2,
    taste: 30, typical: 75, full: 150, closedDates: FESTIVAL_OFF,
    crowdNote: "Our guess: packed at weekends once the trees are in full bloom, busy on weekdays too.",
    tip: "Free. Kawazu's own early cherry, found here in 1955, flowers pink along the Kawazu River from early February: about 850 trees line the river and some 8,000 grow in the town. The festival runs from 6 February to 7 March 2027, with stalls and events, and the trees are lit up from 18:00 to 21:00 around Yakata Bridge and the Odoriko Onsen Kaikan every festival day. The dates and the best bloom don't always match, and full bloom lasts only a week to ten days, so check the festival site's bloom report before you go. About 620,000 people come, and at the best bloom it is crowded even on weekdays; if you drive, the festival suggests parking at Izu-Kogen and coming on by train. Extra limited expresses run on some days in February beyond the daily Odoriko Bento knows; see Izukyu's timetable. The trees start about 3 minutes on foot from Kawazu Station. Bento plans it only on the festival's days.",
    cost: 0, sources: ["kawazuzakura.jp", "kawazu-onsen.com/sakura/", "www.izukyu.co.jp/train/index.php"] }),

  // Free. nanadaru.com (the top page, /waterfalls/ and /access/): seven falls
  // along the river (Shokei, with its statue from The Izu Dancer; Odaru, the
  // tallest; Deai; Kani; Hebi; Ebi, seen from a suspension bridge; and Kama,
  // the second tallest), basalt walls; by bus or taxi from Kawazu station to
  // the falls, about 20 to 30 minutes, "最新の時刻・運賃は運行会社の案内で"
  // (Tokai Bus); the car park, with the bus stop, is where the walk starts.
  // No station: see the file's note. Position: the bus stop 河津七滝温泉
  // (OpenStreetMap), APPROXIMATE for the path. `physical` 0.5 and the
  // limited-mobility, wheelchair and step-free skips are ours: a valley path;
  // no page read describes it.
  draft({ id: "izu-nanadaru", city: c, name: "Kawazu Seven Waterfalls", nameJa: "河津七滝", category: "nature", lat: 34.7947, lon: 138.9353,
    station: null, walk: null, skipIf: ["limited_mobility", "wheelchair", "step_free"], tags: ["nature"], energy: 0.5, crowd: 0.4, discovery: 0.5, signature: 0.6, physical: 0.5,
    taste: 45, typical: 90, full: 150,
    crowdNote: "Our guess: quiet on weekdays; the first falls by the car park are busiest.",
    tip: "Free, open ground. A path along a clear stream past seven waterfalls over basalt walls: Kama-daru, the second tallest, Ebi-daru, seen from a suspension bridge, Odaru, the tallest, and Shokei-daru with its statue from the story The Izu Dancer. A bus or taxi from Kawazu Station takes about 20 to 30 minutes, with the stop at the car park where the walk starts. Bento has no times for the bus: check it, and the last one back, on Tokai Bus's site before you go.",
    cost: 0, sources: ["www.nanadaru.com", "www.nanadaru.com/waterfalls/", "www.nanadaru.com/access/"] }),

  // ¥1,500 return (children ¥750). ropeway.co.jp/price/:
  // every 15 minutes, at :00, :15, :30 and :45; 8:45 to 16:45 from 16
  // October to 15 March (last up 16:15, last down 16:45), to 17:00 the rest
  // of the year (the shortest stored, with hoursVary); "天候不良により運休する
  // 場合があります". /qa/: one way ¥900 (children ¥450); about 3½ minutes each way; about an hour with the walk round the
  // top (stored as typical); stairs at both stations and on the summit
  // paths, so no wheelchairs or pushchairs ("山頂、山麓共にホームは階段"):
  // skipped for limited mobility too, for the steps alone. /access/: about
  // 1 minute on foot from Izukyu-Shimoda station. Position: the foot station (OpenStreetMap).
  draft({ id: "izu-shimoda-ropeway", city: c, name: "Shimoda Ropeway (Mount Nesugata)", nameJa: "下田ロープウェイ", category: "viewpoint", shelter: "partly", lat: 34.6789, lon: 138.9461,
    station: "izukyu-shimoda", walk: 1, skipIf: ["limited_mobility", "wheelchair", "step_free"], tags: ["nature"], energy: 0.3, crowd: 0.4, discovery: 0.4, signature: 0.6, physical: 0.3,
    taste: 40, typical: 60, full: 90, opens: "08:45", closes: "16:45", hoursVary: true,
    crowdNote: "Our guess: quiet except at holiday weekends.",
    tip: "¥1,500, there and back; children ¥750, one way ¥900. A cable car every 15 minutes (on the hour and at :15, :30 and :45) up Mount Nesugata behind Shimoda Station, about 3½ minutes each way, to a summit park looking over Shimoda's streets and the green hills round it; the operator reckons about an hour with a walk round the top. In winter the last car up leaves at 16:15 and the last down at 16:45, a little later from mid-March. The last daily Odoriko back to Tokyo leaves Izukyu-Shimoda at 15:08; later local trains run, but Bento doesn't time them. It may stop in bad weather. Stairs at both stations and on the summit paths rule out wheelchairs and pushchairs.",
    cost: 1500, sources: ["ropeway.co.jp/price/", "ropeway.co.jp/qa/", "ropeway.co.jp/access/"] }),

  // Free. shimoda-city.info/guide: the tourism association's guided walks,
  // the Perry Road course (1 hour): the Perry landing park, Perry Road,
  // Chorakuji, Ryosenji. ryosenji.net: Perry's party marched to Ryosen-ji on
  // the road to it; the detailed rules of the treaty (the Shimoda Treaty)
  // were agreed there; the Black Ship Museum (MoBS) in its grounds, with over
  // 3,000 original items; jasmine in full flower mid to late May. The
  // museum's site (mobskurofune.com) shows no hours or fee as text, so the
  // tip says to check. Walk ESTIMATED by Bento's rule (about 820 m straight
  // from the station). Position: the road (OpenStreetMap).
  draft({ id: "izu-perry-road", city: c, name: "Perry Road and Ryosen-ji", nameJa: "ペリーロード・了仙寺", category: "street", lat: 34.6720, lon: 138.9422,
    station: "izukyu-shimoda", walk: 13, tags: ["history"], energy: 0.3, crowd: 0.3, discovery: 0.4, signature: 0.7, physical: 0.2,
    taste: 30, typical: 60, full: 90,
    crowdNote: "Our guess: quiet most of the year; busy during the Black Ship Festival in May.",
    tip: "Free to walk. Commodore Perry's men marched along this lane to Ryosen-ji temple in 1854, where the detailed terms of that year's treaty with the United States were agreed: Shimoda became the first port Japan opened since it had closed itself off. The Black Ship Museum in the temple's grounds holds over 3,000 original items from the time; its site gives no hours or fee, so check before you go. The temple's jasmine flowers in mid to late May. About 13 minutes on foot from Izukyu-Shimoda Station. The last daily Odoriko back to Tokyo leaves the station at 15:08; later local trains run, but Bento doesn't time them.",
    cost: 0, pairs: ["izu-shimoda-ropeway"], sources: ["www.shimoda-city.info/guide", "www.ryosenji.net", "www.mobskurofune.com"] }),

  // Free (treasure hall ¥300). shuzenji-temple.jp: founded in 807 by Kobo
  // Daishi (Kukai); Soto Zen since Hojo Soun rebuilt it; gate 5:00 to 17:00
  // (stored as its hours); office and treasure hall 8:30 to 16:30, the same
  // from 1 to 3 January 2027; grounds free; no car park. /treasurehall-
  // shuzenji: ¥300; the Dainichi Nyorai given by Hojo Masako for her son
  // Yoriie's seventh memorial (1210). shuzenji-kankou.com/enjoy.html: the
  // second shogun, Minamoto no Yoriie, was held here and killed at 23.
  // Walk ESTIMATED by Bento's rule (about 190 m from the bus stop).
  // Position: OpenStreetMap.
  draft({ id: "izu-shuzenji-temple", city: c, name: "Shuzen-ji temple", nameJa: "修禅寺", category: "temple", lat: 34.9715, lon: 138.9276,
    station: "shuzenji-onsen", walk: 3, tags: ["shrines", "history"], energy: 0.2, crowd: 0.4, discovery: 0.3, signature: 0.7, physical: 0.2,
    taste: 15, typical: 30, full: 60, opens: "05:00", closes: "17:00",
    crowdNote: "Our guess: busiest at midday at weekends, and in the autumn leaves.",
    tip: "Free; the treasure hall is ¥300, 8:30 to 16:30. A Zen temple founded in 807 by Kobo Daishi (Kukai). The second shogun, Minamoto no Yoriie, was held here and killed at 23; the treasure hall shows the Dainichi Buddha his mother, Hojo Masako, gave for his memorial. Its gate is open 5:00 to 17:00. Mind the name: the temple is 修禅寺, the town 修善寺, and the bus stop for both is Shuzenji Onsen.",
    cost: 0, pairs: ["izu-shuzenji-bamboo"], sources: ["www.shuzenji-temple.jp", "www.shuzenji-temple.jp/treasurehall-shuzenji", "shuzenji-kankou.com/enjoy.html"] }),

  // Free. shuzenji-kankou.com/enjoy.html: Tokko-no-yu, where Kobo Daishi is
  // said to have struck a rock in the Katsura River with his tokko and
  // brought out the hot water, the town's founding spring, can't be bathed
  // in; the bamboo path, a riverside walk on from it, with a big round
  // bamboo bench, lit up after dark. Walk ESTIMATED by Bento's rule (about
  // 400 m from the bus stop). Position: the path (OpenStreetMap).
  draft({ id: "izu-shuzenji-bamboo", city: c, name: "Bamboo forest path and Tokko-no-yu", nameJa: "竹林の小径・独鈷の湯", category: "street", lat: 34.9697, lon: 138.9260,
    station: "shuzenji-onsen", walk: 7, tags: ["nature", "onsen"], energy: 0.2, crowd: 0.6, discovery: 0.3, signature: 0.7, physical: 0.1,
    taste: 15, typical: 30, full: 45,
    crowdNote: "Our guess: crowded at midday; early morning or after dark, when it is lit, is calmer.",
    tip: "Free, open ground. A short path along the Katsura River through a bamboo grove, with a big round bamboo bench in the middle, lit up after dark. It starts from Tokko-no-yu, the spring in the river said to have been struck from the rock by Kobo Daishi, where the town's hot springs began; you can't bathe in it. A few minutes on foot from Shuzen-ji temple.",
    cost: 0, pairs: ["izu-shuzenji-temple"], sources: ["shuzenji-kankou.com/enjoy.html"] }),
];
