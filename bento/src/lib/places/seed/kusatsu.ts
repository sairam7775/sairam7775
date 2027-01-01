import { nthWeekdayIn2027 } from "./holiday-shift";
import { draft, type PlaceSeed } from "./types";

const c = "kusatsu-onsen";
const BT = "kusatsu-onsen-bt";
/** Kusatsu Onsen — 8 drafts: the onsen town round the Yubatake, its hot
 *  water field. The Yubatake and the yumomi show beside it; the three
 *  day-use baths the town's tourism company runs (Otaki-no-yu, Goza-no-yu
 *  and the big open-air bath at Sainokawara); Shirahata-no-yu, the largest
 *  of the free public baths; Sainokawara Park and Kosenji temple.
 *  Facts from the Kusatsu Onsen tourism association (kusatsu-onsen.ne.jp, its
 *  spot pages and Netsu-no-yu's), the three baths' own site
 *  (onsen-kusatsu.com: their guides, FAQs, pass page and notices) and Gunma
 *  prefecture's tourism site (visit-gunma.jp), all read 1 January 2027.
 *  Positions: the tourism association's map pins, else OpenStreetMap. Every
 *  place is reached on foot from the bus terminal; walks are the pages' own
 *  where they give one, else ESTIMATED (noted at each). Lengths of a visit,
 *  crowd notes and best times are ours.
 *  Left out: Mount Shirane and the Yugama crater lake (Moto-Shirane's
 *  eruption alert level was raised to 2 on 31 December 2026, with entry
 *  barred within 1 km of its crater, and route 292 over the mountain is shut
 *  for the winter: kusatsu-onsen.ne.jp/information/2059.php;
 *  kusatsu.test.ts fails from 1 April 2027 to look again); Kusatsu Tropical
 *  Wonderland (its own site shows no readable text, so its last entry is
 *  unknown); the ski area; Chiyo-no-yu, Jizo-no-yu and the town's other
 *  free baths. */

// The three baths' shared facts: no closing day (「無休」, closed now and then
// for maintenance: each spot page), tattoos not refused (「刺青（タトゥー）
// のある方の入館、入浴を特にお断りはしておりません」, each FAQ), and the pass
// for one bath at each, ¥2,100 instead of ¥2,900, children ¥1,050, with no
// end date (onsen-kusatsu.com/tickets/).
const THREE_BATHS = "Tattoos are allowed at this and the town's two other big day-use baths, and one pass, ¥2,100 (children ¥1,050), takes you into each of the three once, with no end date; buy it at any of them. Bento's day totals count each bath at its own price, not the pass.";
const BATH_SOURCES = ["onsen-kusatsu.com/tickets/", "onsen-kusatsu.com/news/"];

// The open-air bath shuts early, at 17:00 with last entry 16:30, on the
// second Wednesday of every month for cleaning (「毎月第二水曜日」, its notice of
// 26 July 2026 on onsen-kusatsu.com/news/, which lists 1/13, 2/10 and 3/10).
// Written out for 2027 only from that rule; opening kept at the winter's
// 9:00, the later of the two (kusatsu.test.ts fails from 1 November 2027).
const SHORT_WEDNESDAYS = nthWeekdayIn2027(2, 3).map((date) => ({ date, opens: "09:00", closes: "16:30" }));

export const kusatsu: PlaceSeed[] = [
  // Free, in the open. The tourism association's page (kankou/1004.php):
  // about 4,000 litres a minute; seven wooden channels (湯樋) cool it on its
  // way to the inns, and the mineral deposit (yunohana) is gathered from
  // them, hence the name, "hot water field"; the stone pillar marking the
  // water drawn for the eighth shogun, Yoshimune; pH 2.1; 5 minutes from the
  // bus terminal; its map pin. Lit up at night (visit-gunma.jp's Kusatsu page).
  draft({ id: "kus-yubatake", city: c, name: "Yubatake (hot water field)", nameJa: "湯畑", category: "viewpoint", lat: 36.6231, lon: 138.5968,
    station: BT, walk: 5, tags: ["onsen", "history"], energy: 0.1, crowd: 0.7, discovery: 0.1, signature: 1, physical: 0.1,
    taste: 15, typical: 30, full: 45,
    crowdNote: "Our guess: busiest from late morning into the evening, when it is lit up.",
    tip: "Free, and open all the time. The heart of the town: about 4,000 litres of hot spring water a minute pour out and run down seven wooden channels that cool it on its way to the town's baths, leaving the mineral deposit, yunohana, that is gathered from them and gives the field its name. A stone pillar marks the water drawn here for the eighth shogun, Yoshimune. The water is strongly acidic (pH 2.1). After dark the field is lit up.",
    cost: 0, pairs: ["kus-netsunoyu", "kus-gozanoyu", "kus-shirahata-no-yu", "kus-kosenji"], sources: ["www.kusatsu-onsen.ne.jp/kankou/1004.php", "www.visit-gunma.jp/en/discover/destinations/kusatsu/"] }),

  // ¥700 (primary school ¥350). Netsu-no-yu's show page (netsunoyu/show.html):
  // the yumomi and dance show every day, six a day: 9:30, 10:00, 10:30, 15:30,
  // 16:00, 16:30; from December to February 10:00, 10:30, 11:00 and the same
  // afternoon three. Tickets only at the counter, from 30 minutes before each
  // show, cash or PayPay; no reservations; shows stop now and then for
  // maintenance or events. Its calendar (netsunoyu/index.html) adds a 15:00
  // show ("15:00～15:30") on some January days. The afternoon shows are the
  // same all year, so they are stored as its hours, from the first show's
  // start to the last show's end, as Kabuki-za's and the Kagura night's
  // are: 15:30 to 17:00. The show's length isn't given: 30 minutes is ours,
  // from the half-hour slots. The planner has no notion of start times, so
  // it may begin the visit between shows; the tip says so. Beside the Yubatake (visit-gunma.jp); walk ESTIMATED as
  // the Yubatake's. Position: OpenStreetMap.
  draft({ id: "kus-netsunoyu", city: c, name: "Netsu-no-yu yumomi and dance show", nameJa: "熱乃湯 湯もみと踊りショー", category: "performance", lat: 36.6227, lon: 138.5963,
    station: BT, walk: 5, tags: ["onsen", "history"], energy: 0.1, crowd: 0.7, discovery: 0.2, signature: 0.8, physical: 0.1,
    taste: 30, typical: 30, full: 30, opens: "15:30", closes: "17:00",
    crowdNote: "Our guess: the seats fill for the afternoon shows at weekends; be at the counter when tickets go on sale.",
    tip: "¥700, primary school children ¥350. Kusatsu's water comes out too hot to bathe in, and yumomi is the old way of cooling it: a team churns the water with long wooden boards in time to a song. The show, in the hall beside the Yubatake, opens with a short film, then dances and the yumomi itself. Six shows a day, every day: three in the afternoon, at 15:30, 16:00 and 16:30 all year, and three in the morning, half an hour later from December to February than the rest of the year; on some January days an extra show comes half an hour before the afternoon ones. Bento keeps only the afternoon free for it, not a show's time: shows start at 15:30, 16:00 and 16:30, so arrive for one of those. Check the morning times on the show's page if you'd rather go early. Tickets are sold only at the counter, from 30 minutes before each show, in cash or by PayPay; no bookings. Now and then a show is cancelled for maintenance or an event.",
    cost: 700, pairs: ["kus-yubatake"], sources: ["www.kusatsu-onsen.ne.jp/netsunoyu/show.html", "www.kusatsu-onsen.ne.jp/netsunoyu/index.html", "www.visit-gunma.jp/en/discover/destinations/kusatsu/"] }),

  // ¥900 (children 3 to primary school ¥450). onsen-kusatsu.com/gozanoyu/
  // guide/ and faq/: 7:00 to 21:00 from 1 April to 30 November, 8:00 to 21:00
  // from 1 December to 31 March, last entry 20:30: the winter's stored, last
  // entry as closing. Indoor baths only; shampoo and body soap; no towels to
  // borrow (sold, ¥380); not barrier-free; the big hall upstairs free to
  // bathers, 9:00 to 20:00; yukata to wear out, ¥2,500 for three hours.
  // The spot page (kankou/1090.php): a communal bath of the Edo and Meiji
  // periods rebuilt; two baths, of wood and of stone, swapping between men
  // and women each day, fed by the Yubatake and Bandai springs; the 45-mat
  // hall looks over the Yubatake; 5 minutes from the terminal; its map pin.
  draft({ id: "kus-gozanoyu", city: c, name: "Goza-no-yu bathhouse", nameJa: "御座之湯", category: "onsen", lat: 36.6224, lon: 138.5960,
    station: BT, walk: 5, skipIf: ["wheelchair", "step_free"], tags: ["onsen", "history"], energy: 0.2, crowd: 0.6, discovery: 0.2, signature: 0.7, physical: 0.2,
    taste: 30, typical: 45, full: 75, opens: "08:00", closes: "20:30", hoursVary: true,
    crowdNote: "Our guess: busiest in the late afternoon and evening.",
    tip: `¥900, children ¥450. A wooden bathhouse on the Yubatake, built in the style of the town's old communal baths, with two indoor baths, one of wood and one of stone, fed by two different springs; men and women swap between them each day. Shampoo and soap are there; bring a towel or buy one. Upstairs a big tatami hall, free to bathers, looks over the Yubatake. You can also rent a yukata to walk round town in. Open from 8:00 (an hour earlier from April to November), with last entry at 20:30, half an hour before closing. The building isn't barrier-free. ${THREE_BATHS}`,
    cost: 900, pairs: ["kus-yubatake"], sources: ["onsen-kusatsu.com/gozanoyu/guide/", "onsen-kusatsu.com/gozanoyu/faq/", "www.kusatsu-onsen.ne.jp/kankou/1090.php", ...BATH_SOURCES] }),

  // Free. The tourism association's page (kankou/1097.php): the largest of
  // the communal baths, which are set up for the people of the town and run
  // by them; no lockers that lock, so bring no valuables; cleaning times,
  // mostly in the morning, when nobody may bathe; 8:00 to 23:00; beside the
  // Yubatake; its own spring, Shirahata; its map pin. The cleaning times
  // aren't given, so the page's hours are stored. Walk ESTIMATED as the
  // Yubatake's.
  draft({ id: "kus-shirahata-no-yu", city: c, name: "Shirahata-no-yu (free public bath)", nameJa: "白旗の湯", category: "onsen", lat: 36.6226, lon: 138.5962,
    station: BT, walk: 5, tags: ["onsen", "offbeat"], energy: 0.2, crowd: 0.5, discovery: 0.5, signature: 0.4, physical: 0.2,
    taste: 15, typical: 20, full: 30, opens: "08:00", closes: "23:00", window: ["afternoon", "evening"],
    crowdNote: "Our guess: small and often full of locals in the evening.",
    tip: "Free, 8:00 to 23:00. The biggest of Kusatsu's free public baths, just beside the Yubatake, with its own spring. These baths are kept by locals for their own daily use, so keep to bath manners: wash before you get in, and keep it quiet. There are no lockers that lock, so bring nothing valuable. It is closed for cleaning at times, mostly in the morning, so an afternoon or evening visit is surer.",
    cost: 0, pairs: ["kus-yubatake"], sources: ["www.kusatsu-onsen.ne.jp/kankou/1097.php"] }),

  // Free: no fee or hours are published for the temple grounds. visit-gunma.jp
  // (spots/kosenji-temple/, updated 21 December 2020): a hilltop temple looking
  // over the Yubatake, with a monument to the haiku poet Kobayashi Issa
  // (1763–1828), who came to Kusatsu three times; a short walk from the
  // terminal. The tourism association (kusatsuno-haru/): the Shaka-do's
  // Buddha, the "late-blooming Buddha", came to light after 300 years.
  // Position: OpenStreetMap. Walk ESTIMATED by Bento's rule (140 m straight).
  draft({ id: "kus-kosenji", city: c, name: "Kosenji temple", nameJa: "光泉寺", category: "temple", lat: 36.6218, lon: 138.5953,
    station: BT, walk: 3, tags: ["shrines", "history"], energy: 0.2, crowd: 0.2, discovery: 0.5, signature: 0.3, physical: 0.3,
    taste: 10, typical: 20, full: 30,
    crowdNote: "Our guess: quiet, a few steps above the Yubatake's crowds.",
    tip: "Free; the temple posts no hours for its grounds. A short climb above the Yubatake, with a view down over the steaming field. The Buddha in its Shaka hall is called the \"late-blooming Buddha\", as it came to light only after 300 years. There's also a monument to the haiku poet Kobayashi Issa, who came to Kusatsu three times.",
    cost: 0, pairs: ["kus-yubatake"], sources: ["visit-gunma.jp/en/spots/kosenji-temple/", "www.kusatsu-onsen.ne.jp/kusatsuno-haru/"] }),

  // ¥1,200 (children 3 to primary school ¥600). onsen-kusatsu.com/ohtakinoyu/
  // guide/ and faq/: 9:00 to 21:00, last entry 20:00 (stored as closing), the
  // same all year; no regular closing day, shut now and then for
  // maintenance (「定休日 無休（メンテナンスによる休館あり）」, kankou/1092.php);
  // a private bath ¥2,000 an hour, booked; towel set ¥250;
  // restaurant and lounge; barrier-free but for the basement. The spot page
  // (kankou/1092.php): a big indoor bath, an open-air bath with a hot
  // waterfall, and awase-yu, baths of rising heat, laid out differently for
  // men and women; the Nikawa spring; "milky water days" on the second and
  // fourth Saturdays; 12 minutes from the terminal; its map pin.
  draft({ id: "kus-otakinoyu", city: c, name: "Otaki-no-yu", nameJa: "大滝乃湯", category: "onsen", lat: 36.6229, lon: 138.6014,
    station: BT, walk: 12, tags: ["onsen"], energy: 0.2, crowd: 0.5, discovery: 0.3, signature: 0.7, physical: 0.2,
    taste: 45, typical: 75, full: 120, opens: "09:00", closes: "20:00",
    crowdNote: "Our guess: busiest on weekend afternoons; quieter in the morning.",
    tip: `¥1,200, children ¥600. A day-use bath with a large indoor bath, an open-air bath with a waterfall of hot water, and awase-yu, baths kept at different heats; the men's and women's sides are laid out differently. On the second and fourth Saturdays the water is left to turn milky. Towels to rent (¥250), a restaurant, and a free rest area downstairs. Open from 9:00, with last entry at 20:00, an hour before closing; no regular closing day, though it shuts now and then for maintenance. ${THREE_BATHS}`,
    cost: 1200, pairs: ["kus-yubatake"], sources: ["onsen-kusatsu.com/ohtakinoyu/guide/", "onsen-kusatsu.com/ohtakinoyu/faq/", "www.kusatsu-onsen.ne.jp/kankou/1092.php", ...BATH_SOURCES] }),

  // Free: a public park; no fee or hours are published. The tourism
  // association (kusatsuno-haru/): hot water wells up all over its riverbed,
  // about 1,400 litres a minute; 10 minutes on foot from the Yubatake.
  // Walk ESTIMATED: the Yubatake's 5 and those 10. Position: OpenStreetMap.
  draft({ id: "kus-sainokawara-park", city: c, name: "Sainokawara Park", nameJa: "西の河原公園", category: "park", lat: 36.6243, lon: 138.5895,
    station: BT, walk: 15, tags: ["nature", "onsen"], energy: 0.3, crowd: 0.4, discovery: 0.3, signature: 0.6, physical: 0.3,
    taste: 15, typical: 30, full: 45, window: ["morning", "late_morning", "afternoon"],
    crowdNote: "Our guess: a stream of people at weekends, thinning towards the far end.",
    tip: "Free; a public park with no gate. A short valley west of the Yubatake where hot water wells up all over the riverbed, about 1,400 litres a minute, and steams among rocks and trees; the big open-air bath is at its far end. About 10 minutes' walk west from the Yubatake.",
    cost: 0, pairs: ["kus-sainokawara-rotenburo"], sources: ["www.kusatsu-onsen.ne.jp/kusatsuno-haru/"] }),

  // ¥800 (children 3 to primary school ¥400). onsen-kusatsu.com/sainokawara/
  // guide/ and faq/: 7:00 to 20:00 from 1 April to 30 November, 9:00 to 20:00
  // from 1 December to 31 March, last entry 19:30: the winter's stored, last
  // entry as closing; open-air only, with no washing place and no dryer;
  // bring a towel (sold); no re-entry; not barrier-free; 12 minutes from the
  // Yubatake. Its mixed-bathing page (mixed-bathing/): every Friday 17:30 to
  // 20:00 the men's bath is mixed, bathing wear required (women rent it,
  // ¥400; men's free), except set days. The spot page (kankou/1091.php):
  // 500 m² in all; lit up at night; about 20 minutes from the terminal; its
  // map pin. Short days: SHORT_WEDNESDAYS.
  draft({ id: "kus-sainokawara-rotenburo", city: c, name: "Sainokawara open-air bath", nameJa: "西の河原露天風呂", category: "onsen", shelter: "outdoor", lat: 36.6243, lon: 138.5883,
    station: BT, walk: 20, skipIf: ["wheelchair", "step_free"], tags: ["onsen", "nature"], energy: 0.3, crowd: 0.6, discovery: 0.2, signature: 0.9, physical: 0.3,
    taste: 30, typical: 45, full: 75, opens: "09:00", closes: "19:30", hoursVary: true, datedHours: SHORT_WEDNESDAYS,
    crowdNote: "Our guess: busiest on weekend afternoons; in winter, a snowy morning is the quiet time.",
    tip: `¥800, children ¥400. One of the biggest open-air baths in Japan, 500 m² for men and women together, in the woods at the top of Sainokawara Park, with fresh green, autumn leaves or snow around it by the season. Open-air only, with no place to wash and no hairdryer; bring a towel or buy one, and once out you can't go back in. Open from 9:00 (two hours earlier from April to November), with last entry at 19:30, half an hour before closing, and Bento plans your visit to end by the last entry. On the second Wednesday of each month it closes at 17:00 for cleaning (last entry 16:30). On those days Bento plans from 9:00 all year, the later of its two openings. On Fridays from 17:30 the men's side becomes mixed, in bathing wear (women can rent it, ¥400). It isn't barrier-free. ${THREE_BATHS}`,
    cost: 800, pairs: ["kus-sainokawara-park"], sources: ["onsen-kusatsu.com/sainokawara/guide/", "onsen-kusatsu.com/sainokawara/faq/", "onsen-kusatsu.com/sainokawara/mixed-bathing/", "www.kusatsu-onsen.ne.jp/kankou/1091.php", ...BATH_SOURCES] }),
];
