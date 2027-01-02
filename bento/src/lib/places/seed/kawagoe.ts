import { afterHoliday, exceptHolidays, holidaysToNextDay, nthWeekdayIn2027 } from "./holiday-shift";
import { draft, type PlaceSeed } from "./types";

const c = "kawagoe";
/** Kawagoe — 9 drafts: "Little Edo", the day trip north-west of Tokyo. The
 *  warehouse street with its bell tower, the sweets alley and the Taisho
 *  street; Kita-in with its rooms from Edo Castle and its 500 Rakan; the
 *  castle's surviving palace and the city museum beside it; Hikawa Shrine;
 *  the festival museum.
 *  Facts from the City of Kawagoe (www.city.kawagoe.saitama.jp, its tourism
 *  pages and the city museum's, which also runs Honmaru Goten), Kita-in's own
 *  site (kitain.net), Hikawa Shrine's (www.kawagoehikawa.jp), the Taisho
 *  street's (www.koedo.com) and the Koedo Kawagoe tourist association
 *  (koedo.or.jp), all read 1 January 2027. Positions: the city pages' map
 *  pins, else OpenStreetMap. Every place is nearest Hon-Kawagoe (Seibu);
 *  walks are the pages' own where they give one, else ESTIMATED by Bento's
 *  own rule (straight line x 1.3 at 80 m a minute, engine/travel.ts).
 *  Lengths of a visit, crowd notes and best times are ours.
 *  Left out: the city art museum, the Kurazukuri Museum (shut for works), the
 *  former Yamazaki villa, Senba Toshogu and the loop buses. */

// Honmaru Goten and the city museum share one rule (museum/honmaru/
// 1011573.html, museum/1013701/1013703.html): 「毎週月曜日（休日の場合は翌日）、
// 第4金曜日（休日は除く）、年末年始（12月29日から1月3日）」. Their calendars to March
// 2027 (museum/1014603.html and 1014602.html) give exactly those days, and
// open on the Monday holidays, 11 January and 22 March, which Bento keeps
// shut like every Monday: it may miss an opening, never sends anyone to a
// shut door. Nothing is published past March 2027: those dates are the
// rule's (kawagoe.test.ts fails from 1 April 2027 as a reminder). 2027 only.
const MUSEUM_DAYS = [...new Set([...afterHoliday([1]), ...exceptHolidays(nthWeekdayIn2027(4, 5))])].sort();

// The festival museum: 「第2・4水曜日（休日の場合、その翌日が休館日）」
// (shisei/shisetsu/kanko/1013322/1013323.html). In 2027 only 11 August, a
// holiday, moves: to the 12th. 2027 only.
const MATSURI_DAYS = holidaysToNextDay([...nthWeekdayIn2027(2, 3), ...nthWeekdayIn2027(4, 3)]);

export const kawagoe: PlaceSeed[] = [
  // Free: a public street of shops. The city's page (kanko/k-spots/1011557/
  // 1011559.html): kura-style fireproof merchant houses, the Edo town-house
  // form; a national preservation district since December 1999; the Osawa
  // house of 1792 survived the fire of 1893 that burned a third of the town.
  // The Kurazukuri Museum on the street is shut for earthquake-proofing from
  // FY2023 to FY2026 (「令和5年度から令和8年度まで」, kanko/k-spots/1011557/
  // 1011560.html): to the end of March 2027, ASSUMED, as no reopening date is
  // given. Walk: the city's 15 minutes for Toki no Kane, on the street.
  draft({ id: "kwe-kurazukuri", city: c, name: "Kurazukuri warehouse street (Ichibangai)", nameJa: "蔵造りの町並み", category: "street", lat: 35.9237, lon: 139.4828,
    station: "hon-kawagoe", walk: 15, tags: ["history", "food", "shopping"], energy: 0.3, crowd: 0.7, discovery: 0.2, signature: 1, physical: 0.2,
    taste: 30, typical: 60, full: 120, window: ["morning", "late_morning", "afternoon"],
    crowdNote: "Our guess: packed from late morning to mid-afternoon at weekends; quieter early on weekdays.",
    tip: "Free. The heart of \"Little Edo\": a street of heavy, fireproof kura-style merchant shops, a form of Edo town house you can no longer see in Tokyo, and a nationally protected district since 1999. The Osawa house of 1792 came through the fire of 1893 that burned a third of the town, one of the buildings that led merchants to build in kura after it. The Kurazukuri Museum on the street is shut for earthquake-proofing works, planned to the end of March 2027.",
    cost: 0, pairs: ["kwe-toki-no-kane", "kwe-kashiya-yokocho", "kwe-matsuri-kaikan", "kwe-taisho-roman"], sources: ["www.city.kawagoe.saitama.jp/kanko/k-spots/1011557/1011559.html", "www.city.kawagoe.saitama.jp/kanko/k-spots/1011557/1011560.html"] }),

  // Free, in the open. The city's page (kanko/k-spots/1011557/1011562.html):
  // 15 minutes from Hon-Kawagoe; struck by an automatic striker at 6:00,
  // 12:00, 15:00 and 18:00; first built 1627–1634 by the lord Sakai
  // Tadakatsu; today's tower rebuilt the year after the 1893 fire, three
  // tiers and about 16 m; one of the "100 soundscapes of Japan" (1996).
  draft({ id: "kwe-toki-no-kane", city: c, name: "Toki no Kane bell tower", nameJa: "時の鐘", category: "viewpoint", lat: 35.9235, lon: 139.4833,
    station: "hon-kawagoe", walk: 15, tags: ["history"], energy: 0.1, crowd: 0.7, discovery: 0.2, signature: 0.8, physical: 0.1,
    taste: 5, typical: 10, full: 20,
    crowdNote: "Our guess: a crowd for photos at weekends; busiest around the midday and 3 pm bells.",
    tip: "Free. Kawagoe's symbol, a wooden bell tower about 16 m high just off the warehouse street. The first was built between 1627 and 1634 by the castle's lord to tell the town the time; this one went up in 1894, the year after the great fire. The bell still rings four times a day, at 6:00, 12:00, 15:00 and 18:00, and is one of the 100 sounds of Japan chosen in 1996 to be kept.",
    cost: 0, pairs: ["kwe-kurazukuri"], sources: ["www.city.kawagoe.saitama.jp/kanko/k-spots/1011557/1011562.html"] }),

  // Free alley of shops. The city's page (kanko/k-spots/1011557/1011568.html):
  // sweets made here from early Meiji; after the 1923 earthquake it made
  // cheap sweets in Tokyo's place, about 70 makers in early Showa; thirty-odd
  // shops now; one of the Environment Ministry's "100 fragrance landscapes"
  // (2001). No shop hours are published. Walk ESTIMATED (1.2 km straight).
  draft({ id: "kwe-kashiya-yokocho", city: c, name: "Kashiya Yokocho (candy alley)", nameJa: "菓子屋横丁", category: "street", lat: 35.9250, lon: 139.4812,
    station: "hon-kawagoe", walk: 21, tags: ["food", "shopping"], energy: 0.2, crowd: 0.8, discovery: 0.3, signature: 0.7, physical: 0.1,
    taste: 15, typical: 30, full: 45, window: ["late_morning", "afternoon"],
    crowdNote: "Our guess: shoulder to shoulder on weekend afternoons; a short, narrow lane.",
    tip: "Free to walk. A short lane of thirty-odd old-style sweet shops, a few minutes from the warehouse street. Sweets have been made here since the early Meiji era; after the 1923 earthquake it made cheap sweets in Tokyo's place, with about 70 makers by the early Showa years. The smell of candy and rice crackers got it onto Japan's list of 100 fragrance landscapes. Each shop keeps its own hours.",
    cost: 0, pairs: ["kwe-kurazukuri"], sources: ["www.city.kawagoe.saitama.jp/kanko/k-spots/1011557/1011568.html"] }),

  // ¥400 (children ¥200). Kita-in's own page (kitain.net/information/visit/):
  // 9:00 to 16:30 on weekdays and 16:50 on Sundays and holidays from 1 March to
  // 23 November, 9:00 to 16:00 and 16:20 from 24 November to the end of
  // February; last entry 30 minutes before, so the shortest, 15:30, is stored
  // as closing; January may vary. お休み: 12月25日～1月8日、2月2日（午後）・3日、
  // 4月2日～4日. The city's page (kanko/k-spots/1011583/1011584.html) has
  // 4月2日～5日 and 8月16日 as well: both kept, the safe side; 2 February is
  // kept whole. From 1 January only the 500 Rakan are open, 9:00 to 15:30
  // (kitain.net/news/post-2999/). The main hall (Jikei Daishi-do) isn't shown
  // from 1 January to 3 February and on February weekends; the paid rooms
  // are (post-3013). The Sanmon gate is under repair to about September 2027
  // (「令和9年9月ごろまでの予定」, post-3072; kawagoe.test.ts fails from 1
  // October 2027). Rooms from Edo Castle's Momijiyama, moved by Iemitsu after
  // the fire of 1638; 538 Rakan; 15 minutes from Hon-Kawagoe (its own page).
  draft({ id: "kwe-kitain", city: c, name: "Kita-in temple and its 500 Rakan", nameJa: "喜多院", category: "temple", lat: 35.9178, lon: 139.4890,
    station: "hon-kawagoe", walk: 15, tags: ["history", "shrines"], energy: 0.3, crowd: 0.4, discovery: 0.3, signature: 0.8, physical: 0.2,
    taste: 30, typical: 50, full: 75, opens: "09:00", closes: "15:30", hoursVary: true, window: ["morning", "late_morning"],
    crowdNote: "Our guess: busiest at weekend middays.",
    tip: "¥400, children ¥200. A temple that grew under its abbot Tenkai, trusted by Tokugawa Ieyasu. After a fire in 1638 the third shogun, Iemitsu, had halls moved here from Edo Castle, the only buildings of that castle left: you can see the room said to be where he was born and the make-up room of Kasuga no Tsubone, with their gardens. The same ticket takes you to the 500 Rakan by the gate, 538 figures, each with a different expression. Open from 9:00, last entry 30 minutes before closing: 15:30 on winter weekdays, later in summer and on Sundays. Closed 25 December to 8 January, though from 1 January the 500 Rakan alone can be seen, 9:00 to 15:30, while the halls stay shut (Bento leaves the temple out of plans until the 9th); on 3 January its Daruma market fills the grounds. Also closed on 2 February (from the afternoon) and 3 February, for Setsubun (Bento leaves it out of plans all day on both), 2 to 5 April and 16 August; the main gate is under repair until about September 2027, with signs showing the way round.",
    cost: 400, closedYearly: ["12-25..01-08", "02-02..02-03", "04-02..04-05", "08-16"], pairs: ["kwe-taisho-roman"], sources: ["kitain.net/information/visit/", "kitain.net/news/post-2999/", "kitain.net/news/post-3013/", "kitain.net/news/post-3072/", "www.city.kawagoe.saitama.jp/kanko/k-spots/1011583/1011584.html"] }),

  // Free: "どなたでもご自由にご参拝いただけます", no hours or fee published
  // (www.kawagoehikawa.jp/gosanpai/). Its access page says to take a bus from
  // the stations: Tobu bus from Kawagoe stop 7 or Hon-Kawagoe stop 5 to the
  // shrine's own stop (www.kawagoehikawa.jp/access/). The city's page
  // (kanko/k-spots/1011572/1011581.html): the old castle town's guardian
  // shrine; its main hall, a national Important Cultural Property, carved
  // with the festival floats' figures; the festival began as its procession.
  // Walk ESTIMATED (1.7 km straight).
  draft({ id: "kwe-hikawa", city: c, name: "Kawagoe Hikawa Shrine", nameJa: "川越氷川神社", category: "shrine", lat: 35.9275, lon: 139.4886,
    station: "hon-kawagoe", walk: 28, tags: ["shrines", "history"], energy: 0.2, crowd: 0.5, discovery: 0.3, signature: 0.6, physical: 0.2,
    taste: 15, typical: 30, full: 45, window: ["morning", "late_morning"],
    crowdNote: "Our guess: busiest at weekends, when weddings and couples come for its matchmaking charms.",
    tip: "Free; the shrine posts no hours for its grounds. The guardian shrine of the old castle town, and where the Kawagoe Festival began, as its own procession. Its main hall, a national Important Cultural Property, is carved with figures from the festival floats. It's known for matchmaking: its charms are pebbles from the grounds, gathered by shrine maidens and blessed each morning. The shrine suggests a bus from the stations: Tobu bus to the Kawagoe Hikawa Jinja stop, from stop 7 at Kawagoe station or stop 5 at Hon-Kawagoe.",
    cost: 0, pairs: ["kwe-honmaru-goten"], sources: ["www.kawagoehikawa.jp/gosanpai/", "www.kawagoehikawa.jp/access/", "www.city.kawagoe.saitama.jp/kanko/k-spots/1011572/1011581.html"] }),

  // ¥100 (high school and university students ¥50, junior high and under
  // free). museum/honmaru/1011573.html: built 1848 by the lord Matsudaira
  // Naritsune; the entrance part and the relocated elders' office are shown;
  // 9:00 to 17:00, last entry 16:30 (stored as closing, as Narai's museums).
  // museum/honmaru/1014722.html: the castle built in 1457 by Ota Doshin and
  // Dokan; Edo's northern guard; entrance, great hall and elders' office
  // left. Closed days: see MUSEUM_DAYS. Combined tickets (kanko/k-benri/
  // 1011625.html): with the museum and the art museum ¥370. Walk ESTIMATED
  // (1.5 km straight); the city's access is by bus.
  draft({ id: "kwe-honmaru-goten", city: c, name: "Honmaru Goten (Kawagoe Castle palace)", nameJa: "川越城本丸御殿", category: "castle", lat: 35.9244, lon: 139.4915,
    station: "hon-kawagoe", walk: 25, tags: ["history"], energy: 0.2, crowd: 0.4, discovery: 0.4, signature: 0.7, physical: 0.2,
    taste: 15, typical: 30, full: 45, opens: "09:00", closes: "16:30",
    crowdNote: "Our guess: busiest at weekend middays; small, so it fills quickly.",
    tip: "¥100; high school and university students ¥50, younger children free. What is left of Kawagoe Castle, built in 1457 by Ota Doshin and his son Dokan and in the Edo period the northern guard of the shogun's capital: the palace's grand entrance and great hall of 1848, and the elders' office, moved back and restored. Open from 9:00, with last entry at 16:30, half an hour before closing. Closed on Mondays, on the fourth Friday of the month unless it's a holiday, and from 29 December to 3 January. When a Monday is a public holiday it opens and closes the next day instead; Bento leaves it out of plans on both days. A ticket with the city museum and the art museum is ¥370.",
    cost: 100, closedWeekdays: [1], closedDates: MUSEUM_DAYS, closedYearly: ["12-29..01-03"], pairs: ["kwe-city-museum", "kwe-hikawa"], sources: ["www.city.kawagoe.saitama.jp/museum/honmaru/1011573.html", "www.city.kawagoe.saitama.jp/museum/honmaru/1014722.html", "www.city.kawagoe.saitama.jp/museum/1014603.html", "www.city.kawagoe.saitama.jp/kanko/k-benri/1011625.html"] }),

  // ¥200 (high school and university students ¥100, junior high and under
  // free). museum/1013701/1013703.html: 9:00 to 17:00, last entry 16:30
  // (stored as closing); Honmaru Goten's closed days, and 「臨時休館日（館内
  // 消毒期間：令和8年は令和8年6月22日から7月1日まで）」: 2027's cleaning dates
  // aren't out, so none are stored (kawagoe.test.ts fails from 1 April 2027).
  // museum/1013701/1013704.html: a hands-on room for archaeology, history and
  // folk traditions, weaving sessions. Position: its access page's map pin.
  // Walk ESTIMATED (1.6 km straight).
  draft({ id: "kwe-city-museum", city: c, name: "Kawagoe City Museum", nameJa: "川越市立博物館", category: "museum", lat: 35.9259, lon: 139.4915,
    station: "hon-kawagoe", walk: 27, tags: ["history"], energy: 0.2, crowd: 0.2, discovery: 0.6, signature: 0.3, physical: 0.1,
    taste: 20, typical: 40, full: 75, opens: "09:00", closes: "16:30",
    crowdNote: "Our guess: quiet.",
    tip: "¥200; high school and university students ¥100, younger children free. The city's museum, a short walk from Honmaru Goten, with a hands-on room for archaeology, history and folk traditions, where weaving sessions are held regularly. Open from 9:00, with last entry at 16:30, half an hour before closing, and the same closing days as Honmaru Goten: open on a Monday public holiday and closed the next day, though Bento leaves it out of plans on both; it also shut for cleaning from 22 June to 1 July 2026, and 2027's cleaning dates aren't out yet.",
    cost: 200, closedWeekdays: [1], closedDates: MUSEUM_DAYS, closedYearly: ["12-29..01-03"], pairs: ["kwe-honmaru-goten"], sources: ["www.city.kawagoe.saitama.jp/museum/1013701/1013703.html", "www.city.kawagoe.saitama.jp/museum/1013701/1013704.html", "www.city.kawagoe.saitama.jp/museum/1014602.html"] }),

  // ¥300 (primary and junior high ¥100). shisei/shisetsu/kanko/1013322/
  // 1013323.html: two real floats; a 6-minute festival film every 20 minutes
  // on a 6 x 4 m screen; 9:30 to 18:30 (entry to 18:00) April to September,
  // 9:30 to 17:30 (entry to 17:00) October to March: the winter's last entry
  // stored as closing; closed the 2nd and 4th Wednesdays (see MATSURI_DAYS),
  // 29 December to 1 January and on other days it sets; an audio guide for
  // visitors from abroad. The festival is usually in mid-October (koedo.or.jp/
  // faq/). Walk ESTIMATED (1.2 km straight).
  draft({ id: "kwe-matsuri-kaikan", city: c, name: "Kawagoe Festival Museum", nameJa: "川越まつり会館", category: "museum", lat: 35.9243, lon: 139.4829,
    station: "hon-kawagoe", walk: 20, tags: ["history", "art"], energy: 0.2, crowd: 0.4, discovery: 0.4, signature: 0.5, physical: 0.1,
    taste: 15, typical: 30, full: 45, opens: "09:30", closes: "17:00", hoursVary: true,
    crowdNote: "Our guess: busiest on weekend afternoons.",
    tip: "¥300, children ¥100. The Kawagoe Festival, about 370 years old and held each October, without the crowds: two real festival floats, and a six-minute film of the festival on a big screen every 20 minutes. There's an audio guide in other languages. Open from 9:30, last entry half an hour before closing: 17:00 from October to March and an hour later in summer. Closed on the second and fourth Wednesdays (the next day when that is a holiday), from 29 December to 1 January and on some other days.",
    cost: 300, closedDates: MATSURI_DAYS, closedYearly: ["12-29..01-01"], pairs: ["kwe-kurazukuri"], sources: ["www.city.kawagoe.saitama.jp/shisei/shisetsu/kanko/1013322/1013323.html", "koedo.or.jp/faq/"] }),

  // Free: a shopping street. The city's page (kanko/k-spots/1011557/
  // 1011570.html) and the street's own (www.koedo.com): once Kawagoe's
  // "Ginza" shopping street; its arcade came down in 1995 and the street was
  // rebuilt in a Taisho-era style, granite paving and wires underground;
  // often used for TV and film. Position: OpenStreetMap (the street's
  // middle). Walk ESTIMATED (700 m straight).
  draft({ id: "kwe-taisho-roman", city: c, name: "Taisho Roman Yume-dori", nameJa: "大正浪漫夢通り", category: "street", lat: 35.9199, lon: 139.4836,
    station: "hon-kawagoe", walk: 12, tags: ["history", "shopping"], energy: 0.2, crowd: 0.4, discovery: 0.4, signature: 0.4, physical: 0.1,
    taste: 10, typical: 20, full: 30,
    crowdNote: "Our guess: calmer than the warehouse street, even at weekends.",
    tip: "Free. A short shopping street rebuilt after 1995, when its arcade came down, in the look of the Taisho era: Western-style shopfronts and old town houses on a granite-paved street with no wires overhead. It was once Kawagoe's main shopping street, and it's often used for filming. On the way between Hon-Kawagoe and the warehouse street.",
    cost: 0, pairs: ["kwe-kurazukuri", "kwe-kitain"], sources: ["www.city.kawagoe.saitama.jp/kanko/k-spots/1011557/1011570.html", "www.koedo.com"] }),
];
