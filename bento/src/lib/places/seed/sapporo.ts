import { draft, type PlaceSeed } from "./types";

const c = "sapporo";

/** Every date from `from` to `to`, both included, as YYYY-MM-DD. */
function datesFrom(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = new Date(`${from}T00:00:00Z`); d <= new Date(`${to}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) out.push(d.toISOString().slice(0, 10));
  return out;
}

/** Sapporo — 9 drafts: Odori Park, the clock tower, the red-brick former
 *  government office, the Nijo fish market, Susukino in the evening, the
 *  Sapporo Beer Museum, Hokkaido Shrine in Maruyama Park, the night view
 *  from Mount Moiwa, and Shiroi Koibito Park. Facts from each place's own
 *  site, or the city's tourism site (sapporo.travel) where that is the
 *  only page that loaded, as named, all read 18 December 2026. Positions
 *  from Wikidata. Walks from the places' own access lines or ja.wikipedia,
 *  as named, otherwise ESTIMATED from the map. Seed values throughout. */
export const sapporo: PlaceSeed[] = [
  // A public park: always open, free. About 1.5 km from 1-chome to
  // 12-chome, about 30 minutes' walk end to end (sapporo.travel/spot/
  // facility/odori_park/). The 2027 Snow Festival is 4 to 11 February
  // (snowfes.com/news/948.html).
  draft({ id: "spr-odori-park", city: c, name: "Odori Park", nameJa: "大通公園", category: "park", lat: 43.0597, lon: 141.3464,
    station: "odori", walk: 2, tags: ["nature"], energy: 0.3, crowd: 0.5, discovery: 0.1, signature: 0.8, physical: 0.2,
    taste: 20, typical: 45, full: 90,
    crowdNote: "Crowded day and night during the Snow Festival; easy to stroll the rest of the year.",
    tip: "Free. A strip of lawns, flowerbeds and fountains about 1.5 km long, twelve blocks from 1-chome to 12-chome, laid out as a firebreak in 1871; walking its length takes about half an hour. Isamu Noguchi's black granite slide is in 8-chome. In early February the Snow Festival fills it with snow and ice sculptures (4 to 11 February in 2027), and in November and December lights hang in the trees in the evenings.",
    cost: 0, pairs: ["spr-clock-tower"], sources: ["sapporo.travel/spot/facility/odori_park/", "snowfes.com/news/948.html"] }),

  // 8:45 to 17:10, entry to 17:00; closed 1 to 3 January; adult ¥350
  // (sapporoshi-tokeidai.jp/inspect/guide.php). Five minutes from Odori
  // station (ja.wikipedia 札幌市時計台).
  draft({ id: "spr-clock-tower", city: c, name: "Sapporo Clock Tower", nameJa: "札幌市時計台", category: "museum", lat: 43.0626, lon: 141.3537,
    station: "odori", walk: 5, tags: ["history"], energy: 0.2, crowd: 0.5, discovery: 0.1, signature: 0.7, physical: 0.1,
    taste: 15, typical: 30, full: 45, opens: "08:45", closes: "17:10",
    crowdNote: "Tour groups photograph the front from across the road; inside is calmer.",
    tip: "¥350. The wooden drill hall of the Sapporo Agricultural College, built in 1878, with the clock added in 1881 and still striking the hours; inside, the college's story and the clock's works. Last entry 10 minutes before closing. The best photograph is from across the street. Closed 1 to 3 January.",
    cost: 350, closedYearly: ["01-01..01-03"], pairs: ["spr-odori-park", "spr-akarenga"], sources: ["sapporoshi-tokeidai.jp/inspect/guide.php", "ja.wikipedia.org/wiki/札幌市時計台"] }),

  // 8:45 to 21:00, last entry 20:30; closed 29 December to 3 January and on
  // inspection days. Reopened on 25 July 2025. Adults ¥300 (its top page,
  // hokkaido-redbrick.jp, read 18 December 2026); the guided
  // tower balcony tour ¥1,200, booked ahead, four times a day. About 4
  // minutes from exit 10 of the subway's Sapporo station
  // (hokkaido-redbrick.jp/information/).
  draft({ id: "spr-akarenga", city: c, name: "Former Hokkaido Government Office (Akarenga)", nameJa: "北海道庁旧本庁舎（赤れんが庁舎）", category: "museum", lat: 43.0639, lon: 141.3480,
    station: "sapporo-namboku", walk: 4, tags: ["history"], energy: 0.2, crowd: 0.4, discovery: 0.2, signature: 0.65, physical: 0.1,
    taste: 30, typical: 45, full: 75, opens: "08:45", closes: "21:00",
    crowdNote: "Busiest at midday; the front garden is quiet early and in the evening.",
    tip: "¥300 to go in. The red-brick seat of Hokkaido's government, finished in 1888, reopened in 2025 after restoration, with exhibitions on Hokkaido's history inside. The guided tour up to the octagonal tower's balcony is ¥1,200 and booked ahead. Last entry half an hour before closing; closed 29 December to 3 January and on some inspection days.",
    cost: 300, closedYearly: ["12-29..01-03"], pairs: ["spr-clock-tower"], sources: ["hokkaido-redbrick.jp", "hokkaido-redbrick.jp/information/"] }),

  // About 7:00 to 17:00, the eateries to about 21:00, each shop its own
  // hours and days off (sapporo.travel/spot/facility/nijo_fish_market/).
  // The walk from Bus Center-mae is ESTIMATED.
  draft({ id: "spr-nijo-market", city: c, name: "Nijo Market", nameJa: "二条市場", category: "market", lat: 43.0583, lon: 141.3585,
    station: "bus-center-mae", walk: 5, tags: ["food"], energy: 0.3, crowd: 0.6, discovery: 0.2, signature: 0.6, physical: 0.1,
    taste: 30, typical: 60, full: 90, opens: "07:00", closes: "17:00", window: ["before 10:00"],
    crowdNote: "Each shop and eatery keeps its own hours and days off.",
    tip: "Hokkaido's seafood in about 25 fish shops, with crab, hokke and scallops, plus fruit and vegetable stalls, and small restaurants serving seafood bowls from the morning. Most shops will ship what you buy, for a fee. Look back from the market's edge for the TV Tower framed between the buildings.",
    cost: 0, pairs: ["spr-odori-park"], sources: ["sapporo.travel/spot/facility/nijo_fish_market/"] }),

  // The entertainment district south of Odori, about 3,500 restaurants,
  // bars and hotels (sapporo.travel/night-view-guide/spot/susukino/).
  draft({ id: "spr-susukino", city: c, name: "Susukino", nameJa: "すすきの", category: "district", lat: 43.0549, lon: 141.3534,
    station: "susukino", walk: 1, tags: ["nightlife", "food"], energy: 0.2, crowd: 0.7, discovery: 0.1, signature: 0.65, physical: 0.1,
    taste: 30, typical: 90, full: 180, window: ["after 18:00"],
    crowdNote: "Busiest from about eight in the evening; Friday and Saturday are the loud nights.",
    tip: "The largest nightlife district north of Tokyo: about 3,500 restaurants, bars and hotels in its towers and side streets, under the neon. Come in the evening for miso ramen, or Genghis Khan lamb grilled at the table.",
    cost: 0, pairs: ["spr-nijo-market"], sources: ["sapporo.travel/night-view-guide/spot/susukino/"] }),

  // 11:00 to 18:00, last entry 17:30; closed over the New Year and some
  // other days. From 1 July 2026 entry is ¥1,000 (adults; under 20 ¥500,
  // children free); the guided tour with two tastings ¥2,000
  // (sapporobreweries.com/newsroom/release/detail/20260527000010.html; the
  // museum's own pages were down for maintenance). About 10 minutes from
  // Higashi-kuyakusho-mae (ja.wikipedia サッポロビール博物館). Its access
  // page (s_museum/access/), as indexed: 「年中無休（※ただし、12月31日は全館
  // 休業、ならびに臨時休館する場合があります）」, open every day but 31
  // December, with occasional closures (quoted by the reviewer; the page
  // was down for maintenance when read on 18 December 2026). The city's
  // tourism page adds 1 January, and no guided tours on Mondays (Tuesday
  // after a holiday Monday) or over the New Year (sapporo.travel/spot/
  // facility/sapporo_beer_garden/, read 24 December 2026).
  draft({ id: "spr-beer-museum", city: c, name: "Sapporo Beer Museum", nameJa: "サッポロビール博物館", category: "museum", lat: 43.0717, lon: 141.3689,
    station: "higashi-kuyakusho-mae", walk: 10, tags: ["history", "food"], energy: 0.2, crowd: 0.6, discovery: 0.2, signature: 0.6, physical: 0.1,
    taste: 30, typical: 60, full: 90, opens: "11:00", closes: "18:00",
    crowdNote: "Busy on weekend afternoons; the beer garden next door fills in the evening.",
    tip: "¥1,000, with an audio guide on your phone; the guided tour with two tastings, including a revival of the 1876 brewery's beer, is ¥2,000 and doesn't run on Mondays (Tuesday when Monday is a holiday) or over the New Year. The red-brick building went up in 1890 as a sugar factory and passed to the brewery; Sapporo's beer began here with the colonial government's brewery in 1876. Last entry half an hour before closing. Closed on 31 December and 1 January, and sometimes at short notice, so check before you go over the holidays.",
    cost: 1000, closedYearly: ["12-31..01-01"], pairs: [], sources: ["sapporo.travel/spot/facility/sapporo_beer_garden/", "sapporobeer.jp/brewery/s_museum/access/", "sapporobreweries.com/newsroom/release/detail/20260527000010.html", "ja.wikipedia.org/wiki/サッポロビール博物館"] }),

  // Gates 7:00 to 16:00 from November to February, to 17:00 in March, 6:00
  // to 17:00 from April to October; longer over the New Year (open from
  // midnight on 1 January). Free (sapporo.travel/spot/facility/
  // hokkaido_shrine/). 15 minutes' walk from Maruyama-koen station
  // (hokkaidojingu.or.jp/china/access/index.html, read in the search
  // listing). The stored hours are the winter's, the shortest.
  draft({ id: "spr-hokkaido-shrine", city: c, name: "Hokkaido Shrine", nameJa: "北海道神宮", category: "shrine", lat: 43.0542, lon: 141.3077,
    station: "maruyama-koen", walk: 15, tags: ["shrines", "nature"], energy: 0.4, crowd: 0.4, discovery: 0.2, signature: 0.65, physical: 0.3,
    taste: 30, typical: 60, full: 90, opens: "07:00", closes: "16:00", hoursVary: true,
    crowdNote: "Packed for the first days of January and in cherry-blossom season; quiet on weekday mornings.",
    tip: "Free. Hokkaido's main shrine, founded in 1869 as the guardian of the island's settlement, in the woods of Maruyama Park; the park's cherry trees bloom in early May. The walk from the station goes through the park. Gates close at 16:00 from November to February and later the rest of the year.",
    cost: 0, pairs: [], sources: ["sapporo.travel/spot/facility/hokkaido_shrine/", "hokkaidojingu.or.jp/china/access/index.html"] }),

  // The ropeway and mini cable car run 10:30 to 22:00 from April to
  // November and 11:00 to 22:00 from December to March, the last up 21:30;
  // the mini cable car to the summit 10:30 (winter 11:10) to 21:50, its
  // last car down at 21:50, so the stored hours end at 21:45;
  // closed 31 December and 1 January, and for yearly maintenance (29 March
  // to 28 April in 2027). ¥1,050 one way, ¥2,100 return (mt-moiwa.jp/
  // guide/, read 18 December 2026). The stored hours are the winter's, the
  // shortest; the 2027 maintenance is closedDates.
  draft({ id: "spr-mount-moiwa", city: c, name: "Mount Moiwa viewpoint", nameJa: "もいわ山山頂展望台", category: "viewpoint", shelter: "partly", lat: 43.0219, lon: 141.3222,
    station: "moiwa-sancho", walk: 1, tags: ["nature", "nightlife"], energy: 0.2, crowd: 0.6, discovery: 0.2, signature: 0.8, physical: 0.1,
    taste: 30, typical: 60, full: 90, opens: "11:10", closes: "21:45", hoursVary: true, window: ["after 16:00"],
    crowdNote: "Busiest around sunset and on weekend evenings; the last cars down can queue.",
    tip: "Free at the top; the ropeway and mini cable car up are ¥1,050 one way or ¥2,100 return. The whole of Sapporo's grid of lights spreads below, the city's night view. The last ride up is 21:30; leave the summit in time for the last car down. Closed on 31 December and 1 January and for about a month of maintenance in spring, and the ropeway stops in high wind, so check on the day.",
    cost: 0, closedYearly: ["12-31..01-01"], closedDates: datesFrom("2027-03-29", "2027-04-28"), pairs: [], sources: ["mt-moiwa.jp/guide/", "mt-moiwa.jp/faq/"] }),

  // The park 10:00 to 19:00, the paid area 10:00 to 17:30, last entry
  // 16:30; adult ¥1,200 (shiroikoibitopark.jp, its top page and
  // facility/counter.html). Over the New Year 10:00 to 17:00, closed 1 and
  // 2 January 2027, and on 31 December and 3 January tickets to the paid
  // area sold only until 15:30 (its year-end notice, information/uploads/
  // a24bc4a731fc1cdad93b7b2df0570023.pdf). The stored hours end at 16:15,
  // so the shortest visit starts by that 15:30. The clock-tower show runs
  // on the hour, 10:00 to 18:00, from 1 December to 31 March (its winter
  // timetable, information/uploads/a1ca26e8e6a480274f3d694dd861be4a_1.pdf);
  // it was stopped for maintenance from 30 May 2026. About 7 minutes from Miyanosawa
  // (ja.wikipedia 白い恋人パーク).
  draft({ id: "spr-shiroi-koibito", city: c, name: "Shiroi Koibito Park", nameJa: "白い恋人パーク", category: "museum", lat: 43.0886, lon: 141.2717,
    station: "miyanosawa", walk: 7, tags: ["food", "popculture"], energy: 0.2, crowd: 0.6, discovery: 0.3, signature: 0.5, physical: 0.1,
    taste: 45, typical: 90, full: 120, opens: "10:00", closes: "16:15", hoursVary: true,
    crowdNote: "Busy at weekends and in school holidays; weekday mornings are easiest.",
    tip: "¥1,200 for the paid area, last entry an hour before it closes: the factory line making Shiroi Koibito, the white-chocolate biscuits Hokkaido is known for, and the company's chocolate history, with a biscuit-making class to book. The garden, shop and café are free. From December to March the courtyard's clock-tower show runs every hour until early evening. Closed on 1 and 2 January 2027; on 31 December and 3 January tickets are sold until 15:30.",
    cost: 1200, closedDates: ["2027-01-01", "2027-01-02"], pairs: [], sources: ["shiroikoibitopark.jp", "shiroikoibitopark.jp/facility/counter.html", "shiroikoibitopark.jp/information/uploads/a24bc4a731fc1cdad93b7b2df0570023.pdf", "shiroikoibitopark.jp/information/uploads/a1ca26e8e6a480274f3d694dd861be4a_1.pdf"] }),
];
