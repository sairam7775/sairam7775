import { draft, type PlaceSeed } from "./types";

const c = "tokashiki";

/** Tokashiki's drafted places, read on 26 December 2026 from the village's
 *  site (vill.tokashiki.okinawa.jp). Positions: OpenStreetMap. A day keeps to
 *  one bay: no bus joins Aharen and Tokashiku. */
export const tokashiki: PlaceSeed[] = [
  // Lifeguards 9:00–18:00 from mid-April; the village's page (May 2025) says
  // to the end of November. The winter bus back leaves at 9:00, 14:30 and
  // 16:00 only, so even a short visit is long: there is no bus to go back on
  // in between.
  draft({ id: "tok-aharen-beach", city: c, name: "Aharen Beach", nameJa: "阿波連ビーチ", category: "nature", lat: 26.1691, lon: 127.3446,
    station: "aharen-bus", walk: 3, tags: ["nature"], energy: 0.3, crowd: 0.5, discovery: 0.4, signature: 0.9, physical: 0.2,
    taste: 90, typical: 150, full: 180,
    crowdNote: "Busy in summer between the morning and afternoon boats.",
    tip: "Free. A curve of white sand and clear water in front of the village, with places to eat and rent snorkel gear. Swim only where there's a lifeguard (from mid-April to November, 9:00–18:00), and snorkelling there needs a life jacket: it's the village's rule. In winter the bus back to the port leaves only at 9:00, 14:30 and 16:00, so plan to spend the time here. Bring cash.",
    cost: 0, pairs: ["tok-kubandaki"], conflicts: ["tok-tokashiku-beach"], sources: ["vill.tokashiki.okinawa.jp", "env.go.jp/nature/nationalparks/list/kerama-shoto/spot/"] }),

  // A path up from the east to a lookout on a 27 m hill, on the headland west
  // of the beach. A village place of worship is just below it, to the west.
  draft({ id: "tok-kubandaki", city: c, name: "Kubandaki lookout", nameJa: "クバンダキ展望台", category: "viewpoint", lat: 26.1705, lon: 127.3414,
    station: "aharen-bus", walk: 10, tags: ["nature"], energy: 0.3, crowd: 0.2, discovery: 0.6, signature: 0.4, physical: 0.4,
    taste: 15, typical: 25, full: 40, skipIf: ["limited_mobility", "wheelchair", "step_free"],
    crowdNote: "Usually quiet.",
    tip: "Free. A short climb from the west end of Aharen Beach to a view over the whole bay. A place where the village prays is just below the lookout: leave it undisturbed.",
    cost: 0, pairs: ["tok-aharen-beach"], conflicts: ["tok-tokashiku-beach"], sources: ["vill.tokashiki.okinawa.jp"] }),

  // No bus. The walk from the port is an estimate: about 2.7 km as the crow
  // flies, over a hill. The village's sign for this beach gives lifeguards to
  // 31 October.
  draft({ id: "tok-tokashiku-beach", city: c, name: "Tokashiku Beach", nameJa: "トカシクビーチ", category: "nature", lat: 26.1858, lon: 127.346,
    station: "tokashiki-port", walk: 55, tags: ["nature"], energy: 0.4, crowd: 0.3, discovery: 0.6, signature: 0.6, physical: 0.5,
    taste: 45, typical: 120, full: 240, skipIf: ["limited_mobility", "wheelchair", "step_free"],
    crowdNote: "Quieter than Aharen.",
    tip: "Free. A long, quiet beach where sea turtles come close to the shore. Keep your distance and never touch or chase one. Swim only where there's a lifeguard (from mid-April to 31 October), and snorkelling there needs a life jacket: it's the village's rule. There's no bus: it's a hilly walk of nearly an hour from the port, so book a taxi or a rental car before you go.",
    cost: 0, conflicts: ["tok-aharen-beach", "tok-kubandaki"], sources: ["vill.tokashiki.okinawa.jp", "env.go.jp/nature/nationalparks/list/kerama-shoto/spot/"] }),
];
