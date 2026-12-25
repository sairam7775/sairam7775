import { draft, type PlaceSeed } from "./types";

const c = "biei";

/** Biei's drafted places, read on 23 December 2026 from the pages their
 *  comments name. Stays at stub coverage until eight are verified.
 *  Positions from Wikidata. */
export const biei: PlaceSeed[] = [
  // Free, open all day; Dohoku Bus 39 or 42 from Biei Station, about 22
  // minutes, ¥800; last from Biei 17:15, last back from the pond 18:05
  // (dohokubus.com/files/biei_shirogane.pdf, 1 October 2026). Lit up from 22
  // October 2026 to 21 April 2027, until 21:00, from 17:00 (16:30 in
  // December, 17:30 in February, 18:00 in March, 18:30 in April), as snow
  // hides the blue water in winter (biei-hokkaido.jp/ja/shirogane-blue-pond/).
  // The New Year buses: Dohoku's year-end notices and NAVITIME, as
  // transit/seed/asahikawa-furano.ts says.
  draft({ id: "bie-blue-pond", city: c, name: "Shirogane Blue Pond", nameJa: "白金青い池", category: "nature", lat: 43.4936, lon: 142.614,
    station: "shirogane-blue-pond-bus", walk: 3, tags: ["nature"], energy: 0.2, crowd: 0.6, discovery: 0.2, signature: 0.8, physical: 0.1,
    taste: 20, typical: 30, full: 45,
    crowdNote: "Tour buses at midday; early morning is quietest.",
    tip: "Free. A pond of milky blue water among standing dead larches; the colour depends on the light and the season. Snow hides the blue water in winter. The pond is lit after dark from 22 October 2026 to 21 April 2027; in March and April the lights come on about when the last bus leaves, or later. On the regular timetable the last bus back to Biei leaves at 18:05, but on 31 December and 2 January the last leaves the pond at 16:35 (the 18:05 doesn't run), and 1 January has a special timetable. Winter buses can fill.",
    cost: 0, pairs: ["bie-shirahige-falls"], sources: ["biei-hokkaido.jp/ja/shirogane-blue-pond/", "dohokubus.com/files/biei_shirogane.pdf", "asahikawa-concierge.com/column/blue-pond/", "biei-hokkaido.jp/en/24314"] }),

  // Free; three minutes' walk from the Shirogane Onsen bus stop, one stop
  // past the Blue Pond (the same pages).
  draft({ id: "bie-shirahige-falls", city: c, name: "Shirahige Falls", nameJa: "白ひげの滝", category: "nature", lat: 43.4747, lon: 142.6392,
    station: "shirogane-onsen-bus", walk: 3, tags: ["nature"], energy: 0.2, crowd: 0.4, discovery: 0.3, signature: 0.6, physical: 0.1,
    taste: 15, typical: 20, full: 30,
    crowdNote: "Busy when the Blue Pond is.",
    tip: "Free. Groundwater falling from the cliffs into a blue river, seen from a bridge in Shirogane Onsen.",
    cost: 0, pairs: ["bie-blue-pond"], sources: ["asahikawa-concierge.com/column/blue-pond/", "biei-hokkaido.jp/en/24314"] }),

  // A poplar in the fields, from a 1970s car advert; free, about 30
  // minutes' walk from Biei Station (biei-hokkaido.jp/en/facility/ken-merry-tree).
  draft({ id: "bie-ken-mary-tree", city: c, name: "Ken and Mary Tree", nameJa: "ケンとメリーの木", category: "nature", lat: 43.6091, lon: 142.4642,
    station: "biei", walk: 30, tags: ["nature"], energy: 0.3, crowd: 0.3, discovery: 0.4, signature: 0.4, physical: 0.3,
    taste: 10, typical: 15, full: 20,
    crowdNote: "Busy with tour buses at midday.",
    tip: "Free. A lone poplar in the farmland, known from a 1970s car advert. The fields around it are private farms: stay on the road. In winter the walk is on snowy roads.",
    cost: 0, pairs: [], sources: ["biei-hokkaido.jp/en/facility/ken-merry-tree"] }),

  // Read 25 December 2026 (shikisainooka.jp: guide, access and winter
  // pages). January 08:40–16:30, February to April 09:10–17:00, May and
  // October 08:40–17:00, June to September 08:40–17:30, November and
  // December 09:10–16:30: stored as the span open all year. Closed 31
  // December and 1 January. ¥800 from July to September, else free. Its page
  // says 25 minutes' walk from Bibaushi; the map says 2.95 km, 39 minutes.
  // Position from OpenStreetMap.
  draft({ id: "bie-shikisai", city: c, name: "Shikisai-no-oka", nameJa: "四季彩の丘", category: "garden", lat: 43.5281, lon: 142.466,
    station: "bibaushi", walk: 39, tags: ["nature"], energy: 0.4, crowd: 0.6, discovery: 0.2, signature: 0.8, physical: 0.4,
    taste: 40, typical: 75, full: 120, opens: "09:10", closes: "16:30", hoursVary: true, closedYearly: ["12-31..01-01"],
    crowdNote: "Our guess: busiest in July and August, at midday.",
    tip: "¥800 from July to September, and free otherwise; the alpacas and the tractor bus cost extra. Bands of flowers across Biei's hills from late April to late October, and snow activities from December to March once there is enough snow; November has neither. The walk from Bibaushi Station takes about 40 minutes and is on snowy roads in winter: a taxi from Biei is easier, and bicycles can be rented at Bibaushi if you book.",
    cost: 800, pairs: [], sources: ["shikisainooka.jp/about/guide/", "shikisainooka.jp/access/", "shikisainooka.jp/winter/"] }),
];
