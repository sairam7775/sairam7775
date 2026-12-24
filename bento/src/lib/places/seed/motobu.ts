import { draft, type PlaceSeed } from "./types";

const c = "motobu";

/** Motobu's drafted places (with Nakijin Castle next door), read on 24
 *  December 2026 from the pages their comments name. A stub until verified,
 *  and Okinawa stays a stub on live until flights reach it. Positions: the
 *  aquarium and the castle from Wikidata; Bise from OpenStreetMap (the
 *  village, approximate). Ocean Expo Park itself waits until its own pages
 *  (oki-park.jp) are read: its Wednesday partial closures and paid gardens. */
export const motobu: PlaceSeed[] = [
  // ¥2,180 adult (churaumi.okinawa/en/guide/info/). Off season 08:30–18:30,
  // last admission 17:30; longer in the peak seasons (Golden Week, late July,
  // August: 08:30–20:00 or 21:00), so hoursVary with the off-season hours.
  // No scheduled closing days until 31 March 2027, typhoons apart; open over
  // New Year 08:30–18:30 (/hour/). About 10 minutes' walk from the
  // Kinen-koen-mae stop (/access/).
  draft({ id: "mtb-churaumi-aquarium", city: c, name: "Okinawa Churaumi Aquarium", nameJa: "沖縄美ら海水族館", category: "aquarium", lat: 26.6944, lon: 127.8779,
    station: "kinen-koen-mae", walk: 10, tags: ["nature"], energy: 0.3, crowd: 0.8, discovery: 0.05, signature: 0.95, physical: 0.3,
    taste: 60, typical: 120, full: 180, opens: "08:30", closes: "18:30", hoursVary: true,
    crowdNote: "Our guess: busiest from late morning to mid-afternoon.",
    tip: "¥2,180. Whale sharks and manta rays in the Kuroshio Sea tank, one of the world's largest. Last admission 17:30 (later in Golden Week, late July and August). The last Yanbaru Express bus back to Naha leaves Kinen-koen-mae at 17:15, so a day trip by bus leaves before closing time. Typhoons can close it at short notice.",
    cost: 2180, pairs: ["mtb-bise-fukugi"], sources: ["churaumi.okinawa/en/guide/info/", "churaumi.okinawa/en/guide/hour/", "churaumi.okinawa/en/guide/access/", "yanbaru-expressbus.com/timetable/"] }),

  // Free, a lived-in village: about 1 km of lanes lined with fukugi trees
  // out to Bise Point (motobu-ka.com/tourist_info/tourist_info-post-687/);
  // about 10 minutes' walk from the aquarium (fukugi-namiki.com), so about
  // 20 from the Kinen-koen-mae stop.
  draft({ id: "mtb-bise-fukugi", city: c, name: "Bise Fukugi tree-lined lanes", nameJa: "備瀬のフクギ並木", category: "street", lat: 26.703, lon: 127.8844,
    station: "kinen-koen-mae", walk: 20, tags: ["nature", "offbeat"], energy: 0.3, crowd: 0.4, discovery: 0.4, signature: 0.6, physical: 0.3,
    taste: 30, typical: 60, full: 90,
    crowdNote: "Our guess: quieter early and late in the day.",
    tip: "Free. Lanes under old fukugi trees planted as windbreaks round the houses, about 1 km out to Bise Point and the sea. People live here, so please be considerate. Bicycles can be rented in the village.",
    cost: 0, pairs: ["mtb-churaumi-aquarium"], sources: ["motobu-ka.com/tourist_info/tourist_info-post-687/", "fukugi-namiki.com/find/fukugi/"] }),

  // ¥1,000 adult since 1 September 2025; 08:00–18:00, last entry 17:30;
  // 1 May–31 August until 19:00 (last 18:30); open every day (the history
  // centre beside it has its own closures); no eating or drinking inside the
  // walls; cherry blossom festival 30 January–7 February 2027
  // (nakijinjoseki-osi.jp news). In Nakijin village, next to Motobu. From
  // the entrance stop about 1 km uphill: 15 minutes.
  draft({ id: "mtb-nakijin-castle", city: c, name: "Nakijin Castle ruins", nameJa: "今帰仁城跡", category: "castle", lat: 26.6908, lon: 127.9303,
    station: "nakijin-castle-entrance", walk: 15, tags: ["history"], energy: 0.4, crowd: 0.3, discovery: 0.4, signature: 0.7, physical: 0.4,
    taste: 30, typical: 60, full: 90, opens: "08:00", closes: "18:00", hoursVary: true,
    crowdNote: "Our guess: quiet most of the year. Busy at the cherry blossom festival (late January to early February).",
    tip: "¥1,000. The winding stone walls of a 13th–15th-century castle in Nakijin village, a World Heritage site with views to the sea. Last entry 17:30 (an hour later from May to August, when it stays open longer). No eating or drinking inside the walls. Okinawa's earliest cherry blossoms, in late January and early February. The last Yanbaru Express bus to Naha leaves the entrance stop at 16:58, before last entry.",
    cost: 1000, pairs: [], sources: ["nakijinjoseki-osi.jp", "yanbaru-expressbus.com/timetable/"] }),
];
