import { draft, type PlaceSeed } from "./types";

const c = "kiso-valley";
/** The Kiso Valley — 3 drafts: two post towns of the old Nakasendo, Magome
 *  and Tsumago, and the walk between them.
 *  Facts from the towns' own pages (kiso-magome.com, tsumago.jp) and Nagano
 *  prefecture's guide (go-nagano.net), read 27 December 2026. Positions from
 *  OpenStreetMap. Lengths of a visit are ours unless a line says otherwise.
 *  The walk goes from Magome to Tsumago: Magome's side of the pass is short
 *  and steep, Tsumago's long and gentle (tsumago.jp/walk). It is left from
 *  Tsumago (`WALK_ENDS`, engine/walk-ends.ts).
 *  Each town's museum is in its tip, not a place of its own: as one, a short
 *  visit next door, it took the day's time from the other town.
 *  Wheelchairs: Magome's street is a steep stone slope. Tsumago's is not
 *  hidden: the prefecture's guide names the car park to use.
 *  Left out: Magome's waki-honjin museum (no fixed closing day), the
 *  Shimizuya, Momosuke Bridge by Nagiso Station, and Narai. */
export const kisoValley: PlaceSeed[] = [
  // Free. The stone slope, its shops, no cars 10:00 to 16:00
  // (kiso-magome.com, /access). The Toson museum: ¥500, 9:00 to 17:00, to
  // 16:00 from December to March, shut on Wednesdays from December to
  // February (spots/42); that page names no year-end break.
  draft({ id: "ksv-magome", city: c, name: "Magome post town", nameJa: "馬籠宿", category: "street", lat: 35.5268, lon: 137.5677,
    station: "magome-bus", walk: 5, skipIf: ["wheelchair", "step_free"], tags: ["history", "food"], energy: 0.3, crowd: 0.6, discovery: 0.3, signature: 1, physical: 0.4,
    taste: 40, typical: 60, full: 75, window: ["morning", "late_morning"],
    crowdNote: "Our guess: busiest from late morning to mid-afternoon, and calm before the first buses and after the last.",
    tip: "Free. A post town on the old Nakasendo road from Kyoto to Edo: one steep, stone-paved street of wooden inns, tea houses and grilled gohei-mochi rice cakes, with no cars from 10:00 to 16:00. The bus stops at the bottom. Winter mornings are often below freezing, so wear shoes with grip. Halfway up, a small museum stands on the site of the inn where the novelist Shimazaki Toson was born (¥500, from 9:00, closed on Wednesdays from December to February). The walk to Tsumago starts at the top of the street.",
    cost: 0, pairs: ["ksv-magome-tsumago-walk"], sources: ["kiso-magome.com", "kiso-magome.com/access", "kiso-magome.com/spots/42"] }),

  // 9 km, 2.5 to 3 hours, the pass at 790 m, the rest house and the two
  // falls, slippery stones, luggage and bells: tsumago.jp/walk and
  // /kumasuzu. The short way by the bus to the pass: the same page. The
  // Japanese name is the viewpoint above Magome, where the walk sets out:
  // the map link searches for it, and the trail's own name opens a list.
  draft({ id: "ksv-magome-tsumago-walk", city: c, name: "Magome to Tsumago walk", nameJa: "馬籠上陣場展望広場", category: "hike", lat: 35.5285, lon: 137.5694,
    station: "magome-bus", walk: 10, skipIf: ["limited_mobility", "wheelchair", "step_free"], tags: ["nature", "history"], energy: 0.7, crowd: 0.4, discovery: 0.4, signature: 0.9, physical: 0.7,
    taste: 150, typical: 165, full: 190, window: ["morning", "late_morning"],
    crowdNote: "Our guess: quietest early, before walkers from the first buses set out.",
    tip: "Free. The best-kept stretch of the old Nakasendo: 9 km through forest, farms and hamlets, 2½ to 3 hours. From Magome it's a short, steep climb to the pass at 790 m, then a long, gentle way down past a rest house and two waterfalls to Tsumago. The stones are slippery after rain, and there can be snow or ice in winter: wear shoes with grip, and ask the tourist office about the path before you set out. The tourist offices rent bells to keep bears away (¥2,100, with ¥2,000 back; from 20 March 2027 ¥2,500, with ¥2,300 back), and send bags on to the other town: ¥1,000 each from 20 March to 30 November if handed in from 8:30 to 11:30, ¥2,500 in winter, collected by 16:30. Neither runs from 29 December to 3 January. For half of it, take the bus to the pass (Magome-toge) and walk down. To be sure of the last bus from Tsumago to Nagiso Station (17:41 until 31 March 2027), leave Magome by 14:00. From 31 December to 3 January it goes at 15:26: leave by 12:00.",
    cost: 0, pairs: ["ksv-magome", "ksv-tsumago"], sources: ["tsumago.jp/walk/", "tsumago.jp/kumasuzu/"] }),

  // Free; about 1 km, two to three hours with a meal and shopping, no cars
  // 10:00 to 16:00, the first district of its kind protected (1976), the
  // car park for wheelchairs: go-nagano.net id21649. The power poles were moved
  // behind the houses (tsumago.jp/learn). The honjin is free
  // (tsumago.jp/view/wakihonjin). The Okuya: ¥800 with the history museum
  // from 1 April 2026, 9:00 to 17:00, last entry 16:45, shut on the 2nd and
  // 4th Thursdays, but not on a public holiday
  // (town.nagiso.nagano.jp/category/7-0-0-0-0-0-0.html), and 29 December to
  // 3 January; the honjin shuts on the same days (go-nagano.net, whose entry
  // fee for it is older than the free entry). Our length leaves it out: about 40 minutes more.
  draft({ id: "ksv-tsumago", city: c, name: "Tsumago post town", nameJa: "妻籠宿", category: "street", lat: 35.5770, lon: 137.5954,
    station: "tsumago-bus", walk: 4, tags: ["history", "food"], energy: 0.3, crowd: 0.6, discovery: 0.3, signature: 0.95, physical: 0.2,
    taste: 40, typical: 60, full: 75, window: ["morning", "afternoon"],
    crowdNote: "Our guess: busiest around midday, and very quiet once the day's visitors leave.",
    tip: "Free. About 1 km of dark wooden inns and shops with no wires in sight: in 1976 it was among the first old towns Japan protected, and people still live in it. No cars from 10:00 to 16:00. The honjin, the inn where lords stayed, is free to enter, and the Waki-honjin Okuya, the grandest house on the street, rebuilt in cypress in 1877, is ¥800 with its history museum: allow 40 minutes more. Both are open from 9:00 to 17:00 (last entry to the Okuya 16:45), and closed from 29 December to 3 January and on the 2nd and 4th Thursdays, unless one is a public holiday. Until 31 March 2027 the last bus to Nagiso Station leaves at 17:41 (15:26 from 31 December to 3 January). With a wheelchair, come by car or taxi and use the Central car park (Chuo), the easiest way onto the street: the bus has a step.",
    cost: 0, pairs: ["ksv-magome-tsumago-walk"], sources: ["go-nagano.net/tradition-and-culture/id21649", "tsumago.jp/access", "tsumago.jp/view/wakihonjin/", "tsumago.jp/2026-2027/"] }),
];
