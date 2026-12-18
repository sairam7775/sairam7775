import { draft, type PlaceSeed } from "./types";

const c = "hakodate";

/** Hakodate — 13 drafts: the night view from Mount Hakodate, Goryokaku
 *  (the star fort's park, its tower and the rebuilt magistrate's office),
 *  the morning market by the station, the red-brick warehouses on the bay,
 *  the Motomachi slopes (Hachiman-zaka, the Old Public Hall, the Orthodox
 *  church, the old British consulate), Cape Tachimachi, and at Yunokawa
 *  the botanical garden's bathing monkeys and the Trappistine convent.
 *  Facts from Hakodate city's tourism site, hakobura.jp (each place's spot
 *  page, read 18 December 2026), the ropeway's own site and the morning
 *  market's, as named. Positions from Wikidata, except where marked
 *  APPROXIMATE. Walks from hakobura's access lines where given, otherwise
 *  ESTIMATED from the map. Seed values throughout. */
export const hakodate: PlaceSeed[] = [
  // The observatory's roof is open whenever the summit is; the building
  // follows the ropeway: 10:00 to 21:00 from 1 October to 19 April (last
  // up 20:30), to 22:00 in summer (334.co.jp/ropeway/price/; hakobura
  // spots/468 and 398). Free; the ropeway is ¥1,200 one way, ¥1,800 return.
  draft({ id: "hkd-mount-hakodate", city: c, name: "Mount Hakodate night view", nameJa: "函館山展望台", category: "viewpoint", lat: 41.7590, lon: 140.7044,
    station: "hakodateyama-sancho", walk: 1, tags: ["nature", "nightlife"], energy: 0.2, crowd: 0.9, discovery: 0.05, signature: 0.95, physical: 0.1,
    taste: 30, typical: 60, full: 90, opens: "10:00", closes: "21:00", hoursVary: true, window: ["after 17:30"],
    crowdNote: "Packed for the half hour after sunset, with queues for the ropeway both ways; calmer an hour later.",
    tip: "Free; the ropeway up is ¥1,200 one way or ¥1,800 return, every 15 minutes. The view of the city's lights on the narrow neck of land between two bays is the one Hakodate is known for: go up just before sunset and stay into the dark. The last ropeway up is 20:30 from October to mid-April and an hour later in summer. It stops in high wind, so check on the day. Bring a warm layer: the summit is windy all year.",
    cost: 0, closedWeekdays: [], pairs: ["hkd-hachimanzaka", "hkd-red-brick-warehouses"], sources: ["334.co.jp/ropeway/price/", "hakobura.jp/spots/468", "hakobura.jp/spots/398"] }),

  // 9:00 to 18:00, tickets to 17:50, open every day; adult ¥1,200
  // (hakobura spots/470). Summer opening may be longer: the stored hours
  // are the shortest.
  draft({ id: "hkd-goryokaku-tower", city: c, name: "Goryokaku Tower", nameJa: "五稜郭タワー", category: "viewpoint", lat: 41.7947, lon: 140.7540,
    station: "goryokaku-koen-mae", walk: 13, tags: ["history"], energy: 0.2, crowd: 0.6, discovery: 0.1, signature: 0.8, physical: 0.1,
    taste: 30, typical: 45, full: 75, opens: "09:00", closes: "18:00", hoursVary: true,
    crowdNote: "Lifts queue at midday and in cherry-blossom season; quiet first thing.",
    tip: "¥1,200. From the observation floor at 90 m the whole star of the Goryokaku fort shows below, which you can't see from the ground, with dioramas of its history on the same floor. Last tickets 10 minutes before closing. Pair it with a walk round the fort's moat and the magistrate's office inside.",
    cost: 1200, closedWeekdays: [], pairs: ["hkd-goryokaku-park", "hkd-bugyosho"], sources: ["hakobura.jp/spots/470"] }),

  // Inside the walls 5:00 to 19:00 April to October, 5:00 to 18:00 November
  // to March; free (hakobura spots/555).
  draft({ id: "hkd-goryokaku-park", city: c, name: "Goryokaku fort and park", nameJa: "五稜郭公園", category: "park", lat: 41.7969, lon: 140.7569,
    station: "goryokaku-koen-mae", walk: 15, tags: ["history", "nature"], energy: 0.4, crowd: 0.4, discovery: 0.2, signature: 0.75, physical: 0.3,
    taste: 20, typical: 45, full: 90, opens: "05:00", closes: "18:00", hoursVary: true,
    crowdNote: "Busy in late April and May for the cherry blossom; spacious otherwise.",
    tip: "Free. The star-shaped fort the shogunate built on a European model, finished in 1864 after about seven years, and held by the shogunate's last holdouts until the new government took Hakodate in 1869. Walk the moat and the earthworks; the rebuilt magistrate's office stands in the middle. Inside the walls until 18:00 from November to March, an hour later in summer.",
    cost: 0, closedWeekdays: [], pairs: ["hkd-goryokaku-tower", "hkd-bugyosho"], sources: ["hakobura.jp/spots/555"] }),

  // 9:00 to 18:00 April to October, 9:00 to 17:00 November to March, 9:00
  // to 15:00 on 2 and 3 January; last entry 15 minutes before. Closed 31
  // December to 1 January. Adult ¥500 (hakobura spots/502). The stored
  // closing is the shortest day's, 15:00.
  draft({ id: "hkd-bugyosho", city: c, name: "Hakodate Magistrate's Office", nameJa: "箱館奉行所", category: "museum", lat: 41.7971, lon: 140.7565,
    station: "goryokaku-koen-mae", walk: 18, tags: ["history"], energy: 0.3, crowd: 0.3, discovery: 0.3, signature: 0.6, physical: 0.2,
    taste: 30, typical: 50, full: 75, opens: "09:00", closes: "15:00", hoursVary: true,
    crowdNote: "Rarely crowded; tour groups come through at midday.",
    tip: "¥500. A third of the shogunate's magistrate's office, rebuilt in 2010 inside Goryokaku with the original kinds of wood and tile, after excavation and old plans. The stored closing is 2 and 3 January's; on other days it stays open two to three hours later. Last entry 15 minutes before closing. Closed 31 December and 1 January.",
    cost: 500, closedWeekdays: [], closedYearly: ["12-31..01-01"], pairs: ["hkd-goryokaku-park", "hkd-goryokaku-tower"], sources: ["hakobura.jp/spots/502"] }),

  // Open every day, shops' own hours: 6:00 to after 14:00 January to
  // April, from 5:00 May to December (hakodate-asaichi.com, read 18
  // December 2026). By Hakodate station's west side.
  draft({ id: "hkd-morning-market", city: c, name: "Hakodate Morning Market", nameJa: "函館朝市", category: "market", lat: 41.7726, lon: 140.7254,
    station: "hakodate", walk: 1, tags: ["food", "shopping"], energy: 0.3, crowd: 0.7, discovery: 0.05, signature: 0.8, physical: 0.2,
    taste: 30, typical: 60, full: 90, opens: "06:00", closes: "14:00", hoursVary: true, window: ["before 09:00"],
    crowdNote: "Busiest from 8:00 to 10:00 with tour groups; early is calmer and the stalls are fuller.",
    tip: "Free to walk. Hundreds of stalls and canteens beside the station selling fish, shellfish, vegetables and everyday goods, with seafood rice bowls for breakfast. Each shop keeps its own hours, from 6:00 (earlier from May) to early afternoon.",
    cost: 0, closedWeekdays: [], sources: ["hakodate-asaichi.com", "hakobura.jp"] }),

  // 9:30 to 19:00 for the shops, varying with the season; open every day;
  // free (hakobura spots/899). Five minutes from Jujigai.
  draft({ id: "hkd-red-brick-warehouses", city: c, name: "Kanemori Red Brick Warehouses", nameJa: "金森赤レンガ倉庫", category: "shopping", lat: 41.7661, lon: 140.7176,
    station: "jujigai", walk: 5, tags: ["shopping", "history"], energy: 0.3, crowd: 0.6, discovery: 0.1, signature: 0.65, physical: 0.2,
    taste: 20, typical: 45, full: 90, opens: "09:30", closes: "19:00", hoursVary: true,
    crowdNote: "Busy on weekend afternoons and around the Christmas Fantasy in December.",
    tip: "Free. Brick warehouses of 1909 on the harbour, rebuilt after the great fire of 1907, now shops, a beer hall and cafés; a few are still working warehouses. In December the Hakodate Christmas Fantasy is held in front. Shop hours change a little with the season.",
    cost: 0, closedWeekdays: [], pairs: ["hkd-hachimanzaka", "hkd-mount-hakodate"], sources: ["hakobura.jp/spots/899"] }),

  // A public street: always open, free (hakobura spots/478). One minute from
  // Suehiro-cho. Position APPROXIMATE (the slope's middle, from the map).
  draft({ id: "hkd-hachimanzaka", city: c, name: "Hachiman-zaka slope", nameJa: "八幡坂", category: "street", lat: 41.7655, lon: 140.7128,
    station: "suehiro-cho", walk: 1, tags: ["history"], energy: 0.3, crowd: 0.5, discovery: 0.2, signature: 0.6, physical: 0.4,
    taste: 10, typical: 15, full: 30,
    crowdNote: "Photographers gather at the top at sunset and on winter evenings when the trees are lit.",
    tip: "Free. The straight slope running from the Motomachi hillside down to the harbour: the view down it from the top is Hakodate's postcard. Steep, with handrails on the steps; the pavements are heated in winter.",
    cost: 0, closedWeekdays: [], pairs: ["hkd-old-public-hall", "hkd-orthodox-church"], sources: ["hakobura.jp/spots/478"] }),

  // April to October Tuesday to Friday 9:00 to 18:00, Saturday to Monday to
  // 19:00; November to March 9:00 to 17:00; entry by 30 minutes before.
  // Closed 31 December to 3 January. ¥300 (hakobura spots/512).
  draft({ id: "hkd-old-public-hall", city: c, name: "Old Public Hall of Hakodate Ward", nameJa: "旧函館区公会堂", category: "museum", lat: 41.7650, lon: 140.7089,
    station: "suehiro-cho", walk: 7, tags: ["history", "art"], energy: 0.3, crowd: 0.4, discovery: 0.2, signature: 0.6, physical: 0.3,
    taste: 30, typical: 45, full: 75, opens: "09:00", closes: "17:00", hoursVary: true,
    crowdNote: "Busy at midday with groups; quieter late in the afternoon.",
    tip: "¥300. The blue-and-yellow Western-style hall of 1910 at the top of Motoi-zaka, an Important Cultural Property, with its period furniture and a balcony over the harbour; you can hire period dresses to wear inside. Entry by 30 minutes before closing, which is 17:00 from November to March and later in summer. Closed 31 December to 3 January.",
    cost: 300, closedWeekdays: [], closedYearly: ["12-31..01-03"], pairs: ["hkd-hachimanzaka", "hkd-british-consulate"], sources: ["hakobura.jp/spots/512"] }),

  // Monday to Friday 10:00 to 17:00, Saturday 10:00 to 16:00, Sunday 13:00
  // to 16:00; closed to visits from the afternoon of 25 December to 24
  // March; ¥200 offering (hakobura spots/524). Stored hours are Sunday's,
  // the shortest; the closed season is stored from 25 December.
  draft({ id: "hkd-orthodox-church", city: c, name: "Hakodate Orthodox Church", nameJa: "函館ハリストス正教会", category: "memorial", lat: 41.7628, lon: 140.7122,
    station: "jujigai", walk: 10, tags: ["history", "art"], energy: 0.2, crowd: 0.4, discovery: 0.2, signature: 0.55, physical: 0.3,
    taste: 15, typical: 20, full: 30, opens: "13:00", closes: "16:00", hoursVary: true,
    crowdNote: "Small inside, so a coach group fills it; between groups it is quiet.",
    tip: "¥200 offering. The white church with green domes, rebuilt in 1916 where Russia's consulate chapel stood, an Important Cultural Property; its bells are known as the 'gan-gan' church's. Sunday's visiting hours are the shortest; on other days it opens in the morning. Closed to visits from the afternoon of 25 December to 24 March, though anyone may attend the Saturday evening and Sunday morning services. The outside is the best of it in any season.",
    cost: 200, closedWeekdays: [], closedYearly: ["12-25..03-24"], pairs: ["hkd-hachimanzaka", "hkd-old-public-hall"], sources: ["hakobura.jp/spots/524"] }),

  // 9:00 to 19:00 April to October, 9:00 to 17:00 November to March; entry
  // by 30 minutes before. Closed 31 December and 1 January. ¥300 (hakobura
  // spots/507).
  draft({ id: "hkd-british-consulate", city: c, name: "Old British Consulate of Hakodate", nameJa: "函館市旧イギリス領事館", category: "museum", lat: 41.7659, lon: 140.7107,
    station: "suehiro-cho", walk: 5, tags: ["history"], energy: 0.2, crowd: 0.2, discovery: 0.4, signature: 0.4, physical: 0.2,
    taste: 30, typical: 40, full: 60, opens: "09:00", closes: "17:00", hoursVary: true,
    crowdNote: "Seldom busy.",
    tip: "¥300. Britain's consulate building of 1913, now a museum of the port's opening in 1859, with the consul's rooms as they were and a tea room. The rose garden in the courtyard flowers from late June to early August and is free. Entry by 30 minutes before closing, 17:00 from November to March. Closed 31 December and 1 January.",
    cost: 300, closedWeekdays: [], closedYearly: ["12-31..01-01"], pairs: ["hkd-old-public-hall"], sources: ["hakobura.jp/spots/507"] }),

  // Open ground, free; 20 minutes' walk from Yachigashira; the car park is
  // closed in winter (hakobura spots/587).
  draft({ id: "hkd-tachimachi-cape", city: c, name: "Cape Tachimachi", nameJa: "立待岬", category: "viewpoint", lat: 41.7446, lon: 140.7210,
    station: "yachigashira", walk: 20, tags: ["nature", "offbeat"], energy: 0.4, crowd: 0.2, discovery: 0.6, signature: 0.4, physical: 0.4,
    taste: 15, typical: 30, full: 45,
    crowdNote: "Quiet; a few cars at sunset in summer.",
    tip: "Free. A cliff 30 m above the Tsugaru Strait at the foot of Mount Hakodate, looking along the coast to Yunokawa, with a poem stone to the poets Yosano Hiroshi and Akiko. 20 minutes' walk from the Yachigashira tram stop, partly uphill; exposed and windy in winter.",
    cost: 0, closedWeekdays: [], sources: ["hakobura.jp/spots/587"] }),

  // 9:30 to 18:00 April to October, 9:30 to 16:30 November to March.
  // Closed 29 December to 1 January. Adult ¥300. The monkeys bathe from
  // December to May (hakobura spots/362). Walk from Yunokawa-onsen
  // ESTIMATED from the map.
  draft({ id: "hkd-tropical-botanical-garden", city: c, name: "Hakodate Tropical Botanical Garden", nameJa: "函館市熱帯植物園", category: "garden", lat: 41.7741, lon: 140.7897,
    station: "yunokawa-onsen", walk: 12, tags: ["nature"], energy: 0.2, crowd: 0.4, discovery: 0.4, signature: 0.45, physical: 0.2,
    taste: 20, typical: 45, full: 75, opens: "09:30", closes: "16:30", hoursVary: true,
    crowdNote: "Families at weekends; the monkey pool draws a crowd around feeding.",
    tip: "¥300. A glasshouse of tropical plants, and from December to May the Japanese macaques soaking in a hot-spring pool outside, the reason most people come. A free footbath sits opposite the monkeys. Open to 16:30 from November to March, later in summer. Closed 29 December to 1 January.",
    cost: 300, closedWeekdays: [], closedYearly: ["12-29..01-01"], pairs: ["hkd-trappistine"], sources: ["hakobura.jp/spots/362"] }),

  // Gate, shop and display room 8:30 to 16:30 in March, April, October and
  // November, 8:30 to 17:00 May to September, 9:00 to 16:00 December to
  // February; closed 29 December to 2 January; free. Bus stop
  // "Trappistine-iriguchi", 10 minutes' walk (hakobura spots/504). No bus
  // in the transit seed, so no station.
  draft({ id: "hkd-trappistine", city: c, name: "Trappistine Convent", nameJa: "トラピスチヌ修道院", category: "memorial", lat: 41.7879, lon: 140.8225,
    station: null, walk: null, tags: ["history", "offbeat"], energy: 0.3, crowd: 0.3, discovery: 0.4, signature: 0.45, physical: 0.3,
    taste: 20, typical: 40, full: 60, opens: "09:00", closes: "16:00", hoursVary: true,
    crowdNote: "Coach tours stop here at midday; otherwise peaceful.",
    tip: "Free. Japan's first convent of contemplative nuns, founded in 1898; the brick buildings of 1927 stand on a hill above the city. Visitors see the front garden, a small display room and the shop, which sells the nuns' madeleines and cookies; the cloister is closed. By bus to Trappistine-iriguchi, then 10 minutes' walk. Open 9:00 to 16:00 from December to February, longer the rest of the year. Closed 29 December to 2 January.",
    cost: 0, closedWeekdays: [], closedYearly: ["12-29..01-02"], pairs: ["hkd-tropical-botanical-garden"], sources: ["hakobura.jp/spots/504"] }),
];
