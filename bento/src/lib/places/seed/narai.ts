import { datesFrom } from "./dates-from";
import { holidaysToNextDay, HOLIDAYS_2027, weekdaysIn2027 } from "./holiday-shift";
import { draft, type PlaceSeed } from "./types";

const c = "narai";
/** Narai — 9 drafts: the post town on the old Nakasendo, its two house
 *  museums, two of its five temples and its shrine, the walk over the Torii
 *  Pass from Yabuhara, and the lacquerware museum at Kiso-Hirasawa, one stop
 *  up the line.
 *  Facts from Shiojiri's tourism association (tokimeguri.jp), Narai's own
 *  (naraijuku.com), the city of Shiojiri (www.city.shiojiri.lg.jp), the
 *  temple's own site (narai-chosenji.com) and Kiso village's tourism
 *  association (kisotourism.com), all read 31 December 2026. Positions: the
 *  map pins on those pages where they have one, else OpenStreetMap. Walks
 *  from the station are the pages' own unless a line says ESTIMATED.
 *  Lengths of a visit, crowd notes and best times are ours.
 *  The walk goes from Yabuhara to Narai, as Shiojiri's map of the course
 *  tells it (ride back one stop by train), so the day goes on in Narai
 *  (`WALK_ENDS`, engine/walk-ends.ts).
 *  Left out: the Narakawa history museum (weekends from April to November
 *  only), the other three temples, and the Niekawa checkpoint. */

// The Nakamura Residence, from December to March: Mondays and the day after
// a public holiday. The city's page says only 「12月～3月は、毎週月曜日、
// 祝日の翌日、年末年始（12月29日～1月3日）が休館日です」
// (www.city.shiojiri.lg.jp/soshiki/75/3812.html); naraijuku.com adds 「月曜が
// 祝日の場合はその翌日」. Neither says it opens on a Monday holiday or on a
// holiday that follows one, and no 2027 calendar is published, so both
// readings are kept shut: 11 January and 22 March (Mondays, holidays), 12
// January and 23 March (the days after). This may miss an opening; it never
// sends anyone to a shut door. 2027 only: add the next winter's when 2028's
// holidays come out.
const NAKAMURA_WINTER = [...new Set([
  ...weekdaysIn2027(1, [1, 2, 3, 12]),
  ...holidaysToNextDay(HOLIDAYS_2027.filter((d) => d < "2027-04-01")),
])].sort();

export const narai: PlaceSeed[] = [
  // Free: a lived-in street. About 1 km along the Narai River, the longest
  // post town in Japan, "Narai of a thousand houses", the busiest of the
  // Kiso road's eleven, a protected district; the pages give its visit as
  // under 60 minutes (tokimeguri.jp/guide/naraijuku). The town's tourist
  // office: 9:00 to 17:00, shut 29 December to 3 January (the same page's
  // footer). Walk ESTIMATED: the street starts by the station.
  draft({ id: "nri-narai-juku", city: c, name: "Narai post town", nameJa: "奈良井宿", category: "street", lat: 35.9653, lon: 137.8114,
    station: "narai", walk: 3, tags: ["history", "food"], energy: 0.3, crowd: 0.5, discovery: 0.4, signature: 1, physical: 0.2,
    taste: 30, typical: 60, full: 120, window: ["morning", "late_morning", "afternoon"],
    crowdNote: "Our guess: busiest from late morning to mid-afternoon at weekends; quiet early and once the day's visitors leave.",
    tip: "Free. The longest post town in Japan: about 1 km of dark wooden inns, shops and houses along the Narai River, once the busiest of the eleven Kiso stops on the old Nakasendo road between Kyoto and Edo. People still live in it. The station is at its north end; the tourist office on the street is open 9:00 to 17:00, except from 29 December to 3 January.",
    cost: 0, pairs: ["nri-nakamura", "nri-kamidonya", "nri-taihoji", "nri-chosenji", "nri-shizume"], sources: ["tokimeguri.jp/guide/naraijuku/", "naraijuku.com"] }),

  // Free. All Kiso cypress over 300 years old, one of Japan's largest wooden
  // bridges without piers, lit up after dark (tokimeguri.jp/guide/
  // narai-ohashi): "can't be crossed for works now, due to end at the end of
  // March 2027". 33 m long, 6.5 m wide, for walkers; no lighting until the
  // works end (naraijuku.com/news/2026/08/6027/). 5 minutes from the
  // station (tokimeguri). That August notice also said the deck would be
  // relaid by the end of December 2026, while tokimeguri's page (updated 27
  // November) still says shut to the end of March: the later page is kept.
  // Recheck in January 2027, as it may reopen early, and again in March.
  draft({ id: "nri-kiso-ohashi", city: c, name: "Kiso-no-Ohashi bridge", nameJa: "木曽の大橋", category: "viewpoint", lat: 35.9661, lon: 137.8141,
    station: "narai", walk: 5, tags: ["offbeat"], energy: 0.1, crowd: 0.3, discovery: 0.4, signature: 0.5, physical: 0.1,
    taste: 10, typical: 15, full: 30, window: ["afternoon", "evening"],
    crowdNote: "Our guess: a short stop; busiest when the street is.",
    tip: "Free. A high arched footbridge across the Narai River, 33 m long and built all of Kiso cypress over 300 years old: one of Japan's largest wooden bridges without piers. It's lit after dark. Shut for repairs until the end of March 2027 (planned), with no lighting until then.",
    cost: 0, closedDates: datesFrom("2026-12-31", "2027-03-31"), pairs: ["nri-narai-juku"], sources: ["tokimeguri.jp/guide/narai-ohashi/", "naraijuku.com/news/2026/08/6027/"] }),

  // ¥500. 9:00 to 17:00 from April to November, 9:00 to 16:00 from December
  // to March, last entry 30 minutes before, so the winter's last entry,
  // 15:30, is stored as its closing (as the German Village's on Miyakojima
  // and Daikanjin's in Nagano): no visit starts after it, even a short one;
  // open every day from April to
  // November; from December to March shut on Mondays, the day after a
  // holiday and 29 December to 3 January, and some other winter days. 12
  // minutes from the station. A comb merchant's house of about 1843; talk of
  // moving it to Kawasaki in 1969 started the town's preservation; an
  // Important Cultural Property (www.city.shiojiri.lg.jp/soshiki/75/3812.html,
  // naraijuku.com/shop/post-51/, whose pin gives the position).
  draft({ id: "nri-nakamura", city: c, name: "Nakamura Residence", nameJa: "中村邸", category: "museum", lat: 35.9652, lon: 137.8113,
    station: "narai", walk: 12, tags: ["history"], energy: 0.2, crowd: 0.3, discovery: 0.4, signature: 0.5, physical: 0.2,
    taste: 15, typical: 25, full: 40, opens: "09:00", closes: "15:30", hoursVary: true,
    crowdNote: "Our guess: small rooms, busiest around midday.",
    tip: "¥500. The house of a lacquered-comb merchant, built around 1843 in Narai's typical style, with its storehouse; an Important Cultural Property. Talk of moving it to an open-air museum in 1969 is what started the town's preservation. Open from 9:00, with last entry half an hour before closing: 15:30 from December to March, when it's also closed on Mondays, the day after a public holiday, from 29 December to 3 January and on some other winter days; from April to November it's open every day, an hour later. A ticket with the Kiso Lacquerware Museum and the Niekawa checkpoint is ¥900.",
    cost: 500, closedYearly: ["12-29..01-03"], closedDates: NAKAMURA_WINTER, pairs: ["nri-narai-juku", "nri-kamidonya"], sources: ["www.city.shiojiri.lg.jp/soshiki/75/3812.html", "naraijuku.com/shop/post-51/"] }),

  // ¥400 in naraijuku.com's Japanese text (the town's site; page updated 31
  // March 2026); its English line and tokimeguri.jp (Shiojiri's tourism
  // association; page modified 18 November 2026, the newer of the two) still
  // says ¥300; both read 31 December 2026. Neither is the museum's own page,
  // and these pages can't settle which is current: ¥400 is kept, so a
  // traveller never pays more than Bento shows (the museum: 0264-34-3101). 10:00 to 17:00 from April
  // to October, to 16:00 in March and November; shut from December to
  // February, other closing days not fixed. The house of the family who ran
  // the post station's horses and porters for about 270 years from 1602; old
  // documents, pottery and lacquerware; Emperor Meiji had lunch here; an
  // Important Cultural Property (naraijuku.com/shop/post-60/, its pin the
  // position; tokimeguri.jp/guide/kamitoiyashiryokan, 10 minutes from the
  // station).
  draft({ id: "nri-kamidonya", city: c, name: "Kamidonya Museum", nameJa: "上問屋史料館", category: "museum", lat: 35.9648, lon: 137.8104,
    station: "narai", walk: 10, tags: ["history"], energy: 0.2, crowd: 0.3, discovery: 0.5, signature: 0.45, physical: 0.2,
    taste: 15, typical: 25, full: 40, opens: "10:00", closes: "16:00", hoursVary: true,
    crowdNote: "Our guess: quiet, busiest around midday.",
    tip: "¥400 by the town's latest page (some still say ¥300). The house of the family who ran Narai's post station, its horses and porters, for about 270 years from 1602, with their old documents, pottery and lacquerware; Emperor Meiji stopped here for lunch. An Important Cultural Property. Open from 10:00, to 16:00 in March and November and an hour later from April to October; closed from December to February, and on some other days without a fixed rule.",
    cost: 400, closedYearly: ["12-01..02-29"], pairs: ["nri-narai-juku", "nri-nakamura"], sources: ["naraijuku.com/shop/post-60/", "tokimeguri.jp/guide/kamitoiyashiryokan/"] }),

  // No fee or hours published. Soto Zen, founded 1366; the dragon on the
  // main hall's ceiling, 20 m by 3.5 m, by a Hida carpenter in the Meiji
  // era; a tea jar from the shogun's tea procession, which lodged here
  // (narai-chosenji.com). The hall is shut in the coldest weeks and on
  // bad-weather days: ring the intercom (its notice of 29 December 2021,
  // the newest on the site). Position: OpenStreetMap. Walk ESTIMATED from the
  // map: up a lane off the street, near Kamidonya.
  draft({ id: "nri-chosenji", city: c, name: "Chosen-ji", nameJa: "長泉寺", category: "temple", lat: 35.9649, lon: 137.8092,
    station: "narai", walk: 12, tags: ["shrines", "history"], energy: 0.2, crowd: 0.2, discovery: 0.6, signature: 0.3, physical: 0.3,
    taste: 10, typical: 20, full: 30,
    crowdNote: "Our guess: quiet.",
    tip: "A Soto Zen temple founded in 1366, up a lane off the street. On its main hall's ceiling is a dragon 20 m long, painted by a Hida carpenter in the Meiji era, and it keeps a tea jar from the shogun's tea procession, which once lodged here. The hall is kept shut in the coldest weeks and on bad-weather days: ring the intercom at the entrance, and they'll open it if they can. The temple posts no entry fee or opening hours.",
    cost: 0, pairs: ["nri-narai-juku", "nri-taihoji"], sources: ["narai-chosenji.com", "tokimeguri.jp/guide/gokaji/"] }),

  // ¥100 to see the Maria Jizo. Rinzai Zen, founded 1582 by Narai
  // Yoshitaka; the headless Jizo found in a thicket nearby in 1932, thought
  // made for hidden Christians; a garden of the Kyoho era behind the hall,
  // azaleas about June; open "from morning to dusk", no hours given
  // (naraijuku.com/shop/post-52/ and post-53/; tokimeguri.jp/guide/taihoji,
  // whose pin is the position, and /gokaji for the year it was found). Walk
  // ESTIMATED from the map.
  draft({ id: "nri-taihoji", city: c, name: "Taiho-ji and its Maria Jizo", nameJa: "大宝寺", category: "temple", lat: 35.9659, lon: 137.8106,
    station: "narai", walk: 9, tags: ["shrines", "history"], energy: 0.2, crowd: 0.2, discovery: 0.6, signature: 0.35, physical: 0.2,
    taste: 10, typical: 15, full: 30,
    crowdNote: "Our guess: quiet.",
    tip: "¥100 to see the Maria Jizo. A Zen temple founded in 1582 by the local lord, Narai Yoshitaka. In its grounds stands a headless stone Jizo found in a thicket nearby in 1932 and thought to have been carved for hidden Christians to pray to in secret: only a cross on its chest is left. Behind the main hall is an 18th-century garden, with azaleas around June and red leaves in autumn. Open from morning to dusk.",
    cost: 100, pairs: ["nri-narai-juku", "nri-chosenji"], sources: ["naraijuku.com/shop/post-52/", "naraijuku.com/shop/post-53/", "tokimeguri.jp/guide/taihoji/", "tokimeguri.jp/guide/gokaji/"] }),

  // Free grounds: visiting "has no particular limits" (当社の参拝は特に制限は
  // ございません), from sunrise to sunset; the desk for amulets 9:00 to 16:00,
  // the office shut on a few days a month (its calendar)
  // (narai-shizumejinja.com/sanpai/ and /sanpai-time/, read 31 December
  // 2026). Sunrise to sunset is no clock time, and the desk isn't the visit,
  // so no hours are stored (place-data.md). No fee is named. Founded 1618 against an
  // epidemic, its god invited from Katori Shrine; the festival on 11 and 12
  // August; the main hall a city cultural property and the grove a natural
  // monument; 25 minutes from the station (tokimeguri.jp/guide/
  // shizumejinja, whose pin is near OpenStreetMap's). The walk from the pass
  // comes down past it (Shiojiri's map of the course).
  draft({ id: "nri-shizume", city: c, name: "Shizume Shrine", nameJa: "鎮神社", category: "shrine", lat: 35.9620, lon: 137.8079,
    station: "narai", walk: 25, tags: ["shrines", "history"], energy: 0.2, crowd: 0.1, discovery: 0.6, signature: 0.25, physical: 0.2,
    taste: 10, typical: 15, full: 25,
    crowdNote: "Our guess: quiet.",
    tip: "At the far end of the street from the station, where the old road starts up to the Torii Pass. Founded in 1618 to calm an epidemic in the town, with its god invited from Katori Shrine near Tokyo; its hall and its grove of trees are protected by the city. Its festival on 11 and 12 August is the town's liveliest two days of the year. No entry fee is posted for its grounds, which are open from sunrise to sunset; the desk for amulets and goshuin stamps is open 9:00 to 16:00, except on a few days a month when the shrine office is shut.",
    cost: 0, pairs: ["nri-narai-juku", "nri-torii-walk"], sources: ["narai-shizumejinja.com/sanpai/", "tokimeguri.jp/guide/shizumejinja/"] }),

  // Free. The Torii Pass, 1,197 m: about 6 km between Narai and Yabuhara
  // (tokimeguri.jp/guide/toritoge). Shiojiri's map of the course
  // (tokimeguri.jp/wp_cms/wp-content/uploads/2021/03/toriitouge_map-1.pdf):
  // 6.15 km and 3 hours from Yabuhara Station to Narai Station, 155 minutes
  // of it to Shizume Shrine; about 260 m up from either side; told from
  // Yabuhara, "ride back one stop from Narai"; Basho's poem stones, the view
  // of Mount Ontake, the rest house at Mine-no-chaya. Hats and bear bells
  // lent at Narai's tourist office, ¥2,000 deposit each, given back (9:00 to
  // 17:00, shut at New Year; tokimeguri toritoge). Kiso village's tourism
  // association, 22 December 2026: 15 to 20 cm of snow and more, the path
  // hidden; it asks walkers without snow gear, and anyone without a guide,
  // not to go (kisotourism.com): 「今の所は、村道である遊歩道を通行止めにする
  // 予定はありませんが…雪用の装備の方以外は通行をご遠慮いただきたい…ガイド
  // なしでの通行はご遠慮ください」. The path is NOT officially closed. Works
  // on the Yabuhara side's stone path send walkers round a detour from 7
  // December 2026 to the end of March 2027 (naraijuku.com/news/2026/12/6049/;
  // kisotourism.com). Leaving it out of plans to 31 March 2027 is Bento's own
  // choice (the snow notice gives no end; the works end then), held in
  // closedDates for want of another field; the tip says why, never "closed".
  // Look again in March, and in November 2027 for the next winter (the pass
  // snows over every year; no yearly range is published, so none is
  // stored: narai.test.ts fails from 1 November 2027 as a reminder). The
  // Japanese name is the pass, where the map link
  // opens; the walk starts at Yabuhara Station (walk 1: from its door).
  draft({ id: "nri-torii-walk", city: c, name: "Torii Pass walk, Yabuhara to Narai", nameJa: "鳥居峠", category: "hike", lat: 35.9309, lon: 137.7848,
    station: "yabuhara", walk: 1, skipIf: ["limited_mobility", "wheelchair", "step_free"], tags: ["nature", "history"], energy: 0.7, crowd: 0.2, discovery: 0.6, signature: 0.7, physical: 0.7,
    taste: 140, typical: 155, full: 180, window: ["morning", "late_morning"],
    crowdNote: "Our guess: quiet on weekdays; walkers set out after the morning trains.",
    tip: "Free. The old Nakasendo over the Torii Pass (1,197 m), once one of the road's hardest climbs: about 6 km and 3 hours from Yabuhara Station to Narai Station, some 260 m up and down, through forest and over old stone paving, past poems by Basho carved in stone and, on a clear day, a view of Mount Ontake. Take the local train one stop from Narai to Yabuhara and walk back; there's a rest house near the top. Narai's tourist office lends a cypress hat and a bear bell for a ¥2,000 deposit each, given back when you return them. In winter the path is under snow: the Kiso village tourist office asks walkers without snow gear, and anyone without a guide, not to go, so Bento leaves the walk out of plans until April. Until the end of March 2027 (planned), works on the Yabuhara side send walkers round a signposted detour.",
    cost: 0, closedDates: datesFrom("2026-12-31", "2027-03-31"), pairs: ["nri-shizume"], sources: ["tokimeguri.jp/guide/toritoge/", "tokimeguri.jp/wp_cms/wp-content/uploads/2021/03/toriitouge_map-1.pdf", "kisotourism.com", "naraijuku.com/news/2026/12/6049/"] }),

  // ¥400. 9:00 to 17:00 from April to November, 9:00 to 16:00 from December
  // to March, last entry 30 minutes before (the winter's, 15:30, stored as
  // its closing, as for the Nakamura Residence); shut Mondays, the day after a
  // public holiday, 29 December to 3 January and some winter days; 10
  // minutes from Kiso-Hirasawa station; 3,729 tools and pieces of Kiso
  // lacquer, a national folk-culture property; the ¥900 ticket with the
  // Nakamura Residence (www.city.shiojiri.lg.jp/soshiki/75/3803.html; tokimeguri
  // says 7 minutes, and its pin is the position). Kiso-Hirasawa, a protected
  // lacquer town since July 2006 (tokimeguri.jp/guide/kisohirasawa).
  // The page says only 「休館日 毎週月曜日 国民の祝日の翌日」 (tokimeguri:
  // 「月曜日・祝日の翌日」), with no exception for a day after a holiday that
  // is itself a holiday, and none (re-read 31 December 2026) for a Monday
  // that is a holiday: Mondays stay shut. No 2027 calendar is published. So every day
  // after a 2027 holiday is kept shut, holidays among them: 22 March and 4
  // and 5 May as well as 6 May. This may miss an opening; it never sends
  // anyone to a shut door.
  draft({ id: "nri-kiso-shikkikan", city: c, name: "Kiso Lacquerware Museum", nameJa: "木曽漆器館", category: "museum", lat: 35.9795, lon: 137.8282,
    station: "kiso-hirasawa", walk: 10, tags: ["art", "shopping", "history"], energy: 0.2, crowd: 0.2, discovery: 0.6, signature: 0.4, physical: 0.1,
    taste: 20, typical: 30, full: 50, opens: "09:00", closes: "15:30", hoursVary: true,
    crowdNote: "Our guess: quiet.",
    tip: "¥400. In Kiso-Hirasawa, one stop up the line from Narai, a lacquer-making town protected since 2006, its street lined with lacquerware shops. The museum shows how Kiso lacquer is made, with a nationally protected collection of 3,729 tools and pieces. Open from 9:00, with last entry half an hour before closing: 15:30 from December to March and an hour later the rest of the year. Closed on Mondays, the day after a public holiday and from 29 December to 3 January, and on some winter days. A ticket with the Nakamura Residence and the Niekawa checkpoint is ¥900.",
    cost: 400, closedWeekdays: [1], closedDates: holidaysToNextDay(HOLIDAYS_2027), closedYearly: ["12-29..01-03"], pairs: [], sources: ["www.city.shiojiri.lg.jp/soshiki/75/3803.html", "tokimeguri.jp/guide/kisoshikkikan/", "tokimeguri.jp/guide/kisohirasawa/"] }),
];
