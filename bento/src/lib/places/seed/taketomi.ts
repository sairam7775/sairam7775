import { draft, type PlaceSeed } from "./types";

const c = "taketomi";

/** Taketomi's drafted places, read on 23 December 2026 from the pages their
 *  comments name (and Codex's reading of them). Stays at stub coverage, and
 *  on live until flights reach Ishigaki. Kondoi Beach's position from
 *  Wikidata; the village, Kaiji Beach and the cart are approximate. */
export const taketomi: PlaceSeed[] = [
  // Free; residents' homes: keep to the public lanes and cover swimwear
  // (takekou.info/island-tourist-information/, painusima.com/faq/).
  draft({ id: "tkt-village", city: c, name: "Taketomi village", nameJa: "竹富集落", category: "district", lat: 24.3247, lon: 124.0878,
    station: "taketomi-village", walk: 1, tags: ["history"], energy: 0.3, crowd: 0.5, discovery: 0.2, signature: 0.9, physical: 0.2,
    taste: 30, typical: 60, full: 120,
    crowdNote: "Day-trippers from mid-morning to mid-afternoon; early and late are quiet.",
    tip: "Free. Red-tiled houses behind coral-stone walls on white sand lanes, kept as they were. People live here: keep to the public lanes and cover swimwear in the village. From the port it's about 20 minutes on foot; Taketomijima Kotsu's bus meets the boats (¥300 a ride), and boarding it anywhere but the port needs a same-day reservation by phone, at least 15 minutes before the departure.",
    cost: 0, pairs: ["tkt-water-buffalo-cart"], sources: ["takekou.info/island-tourist-information/", "painusima.com/faq/"] }),

  // Free, no lifeguards; about 15–20 minutes' walk from the village
  // (takekou.info).
  draft({ id: "tkt-kondoi-beach", city: c, name: "Kondoi Beach", nameJa: "コンドイ浜", category: "nature", lat: 24.3253, lon: 124.0775,
    station: "taketomi-village", walk: 20, tags: ["nature"], energy: 0.2, crowd: 0.4, discovery: 0.3, signature: 0.7, physical: 0.1,
    taste: 20, typical: 60, full: 120,
    crowdNote: "Busiest at midday in summer.",
    tip: "Free. A shallow, pale-blue beach with a sandbar at low tide. There are no lifeguards. A walk or a rented bicycle from the village.",
    cost: 0, pairs: ["tkt-kaiji-beach"], sources: ["takekou.info/island-tourist-information/"] }),

  // Free; swimming isn't allowed; star sand (painusima.com, takekou.info).
  draft({ id: "tkt-kaiji-beach", city: c, name: "Kaiji Beach", nameJa: "カイジ浜", category: "nature", lat: 24.3214, lon: 124.0794,
    station: "taketomi-village", walk: 20, tags: ["nature"], energy: 0.2, crowd: 0.3, discovery: 0.4, signature: 0.5, physical: 0.1,
    taste: 15, typical: 30, full: 45,
    crowdNote: "Quiet but for tour groups.",
    tip: "Free. Known for star sand, the tiny star-shaped shells in the sand: look for it and leave it on the beach. Swimming isn't allowed here.",
    cost: 0, pairs: ["tkt-kondoi-beach"], sources: ["painusima.com/faq/", "takekou.info/island-tourist-information/"] }),

  // Taketomi Tourism Center's cart: ¥3,300 adult, ¥3,900 over New Year,
  // Golden Week, March, July and August (suigyu.net/info/6178148); rides
  // from 09:00 to 15:30, last check-in 15:20; its shuttle meets cart
  // customers at the port (suigyu.net). Cashless payment only
  // (suigyu.net/free/11). Closed 9 January 2027 (suigyu.net/info/7033856).
  // Nitta's carts are suspended. Stored closing 15:50, so even the shortest
  // visit (30 minutes) starts by 15:20.
  draft({ id: "tkt-water-buffalo-cart", city: c, name: "Water buffalo cart ride", nameJa: "水牛車観光", category: "district", lat: 24.3256, lon: 124.0869,
    station: "taketomi-village", walk: 5, tags: ["history"], energy: 0.1, crowd: 0.5, discovery: 0.2, signature: 0.7, physical: 0.0,
    taste: 30, typical: 45, full: 60, opens: "09:00", closes: "15:50",
    crowdNote: "Busy when the late-morning boats arrive.",
    tip: "¥3,300 (¥3,900 over New Year, in March, at Golden Week and in July–August). A slow ride through the village lanes in a cart pulled by a water buffalo, with a song from the driver. Rides from 09:00; last check-in 15:20. Card or other cashless payment only: no cash. Taketomi Tourism Center's shuttle meets its customers at the port.",
    cost: 3300, pairs: ["tkt-village"], closedDates: ["2027-01-09"],
    sources: ["suigyu.net/info/6178148", "suigyu.net/free/11", "suigyu.net/info/7033856"] }),
];
