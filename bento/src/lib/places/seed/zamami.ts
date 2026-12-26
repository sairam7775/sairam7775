import { draft, type PlaceSeed } from "./types";

const c = "zamami";

/** Zamami's drafted places, read on 26 December 2026 from the pages their
 *  comments name. Positions: OpenStreetMap. Whale watching is left out: its
 *  boats leave at set times, and Bento can't hold a booked trip to one yet.
 *  Buses are the village's winter timetable (1 December to 31 March). */
export const zamami: PlaceSeed[] = [
  // The village's main beach; it drops off quickly from the shore
  // (env.go.jp, Kerama Shoto course 9). Lifeguards late April to October
  // (the same page). The 14:35 bus back is the last that meets the 16:00
  // boat of 10 January and 20 February, and leaves time to board on others.
  draft({ id: "zam-furuzamami-beach", city: c, name: "Furuzamami Beach", nameJa: "古座間味ビーチ", category: "nature", lat: 26.2237, lon: 127.3106,
    station: "furuzamami-bus", walk: 3, tags: ["nature"], energy: 0.3, crowd: 0.5, discovery: 0.4, signature: 0.9, physical: 0.2,
    taste: 45, typical: 120, full: 180,
    crowdNote: "Busy from late morning when the boats are in, above all in summer.",
    tip: "Free. White sand and very clear water, with coral and fish close to the shore. It gets deep quickly, so wear a life jacket to snorkel. Lifeguards are here from late April to October: swim only then. In winter the bus back to the port leaves at 12:40, 13:30, 14:35 and 15:55. For the afternoon boat Bento plans on the 14:35.",
    cost: 0, sources: ["env.go.jp/nature/nationalparks/list/kerama-shoto/course/09/", "vill.zamami.okinawa.jp"] }),

  // Shallow a long way out; sea turtles come in; the campsite is behind it
  // (env.go.jp course 9; mlit.go.jp tagengo-db 001538129). Lifeguards late
  // April to October. 15 minutes on foot from the port.
  draft({ id: "zam-ama-beach", city: c, name: "Ama Beach", nameJa: "阿真ビーチ", category: "nature", lat: 26.2269, lon: 127.2887,
    station: "ama-bus", walk: 6, tags: ["nature"], energy: 0.3, crowd: 0.3, discovery: 0.5, signature: 0.7, physical: 0.2,
    taste: 30, typical: 75, full: 180,
    crowdNote: "Quieter than Furuzamami.",
    tip: "Free. A calm, shallow bay where sea turtles come to feed, most often around high tide. Keep your distance and never touch or chase one. Lifeguards are here from late April to October: swim only then. It's a 15-minute walk from the port, or a short bus ride.",
    cost: 0, pairs: ["zam-kaminohama"], sources: ["env.go.jp/nature/nationalparks/list/kerama-shoto/course/09/", "mlit.go.jp/tagengo-db/common/001538129.docx"] }),

  // About 25 minutes on foot from the port, to 137 m (env.go.jp, Kerama
  // Shoto spots).
  draft({ id: "zam-takatsuki", city: c, name: "Mount Takatsuki lookout", nameJa: "高月山展望台", category: "viewpoint", lat: 26.2309, lon: 127.3095,
    station: "zamami-port", walk: 25, tags: ["nature"], energy: 0.5, crowd: 0.2, discovery: 0.5, signature: 0.5, physical: 0.5,
    taste: 15, typical: 30, full: 45, skipIf: ["limited_mobility", "wheelchair", "step_free"],
    crowdNote: "Rarely busy.",
    tip: "Free. A view over the port, Furuzamami's bay and the islands around it. It's about 25 minutes uphill on foot from the port, with no bus: bring water, and go in the cooler part of the day.",
    cost: 0, sources: ["env.go.jp/nature/nationalparks/list/kerama-shoto/spot/"] }),

  // On the cliffs at the west end, open on every side (env.go.jp, Kerama
  // Shoto spots). The walk from Ama is an estimate from the map (about 1 km as
  // the crow flies, uphill).
  draft({ id: "zam-kaminohama", city: c, name: "Kaminohama lookout", nameJa: "神の浜展望台", category: "viewpoint", lat: 26.2284, lon: 127.2831,
    station: "ama-bus", walk: 25, tags: ["nature"], energy: 0.4, crowd: 0.2, discovery: 0.6, signature: 0.4, physical: 0.4,
    taste: 15, typical: 30, full: 45, skipIf: ["limited_mobility", "wheelchair", "step_free"],
    crowdNote: "Usually quiet.",
    tip: "Free. A lookout on the cliffs at the island's west end, with nothing in the way: small islands, reefs and clear blue water all round. It's an uphill walk past Ama Beach. If you're staying the night and go for the evening, bring a light for the way back.",
    cost: 0, pairs: ["zam-ama-beach"], sources: ["env.go.jp/nature/nationalparks/list/kerama-shoto/spot/"] }),
];
