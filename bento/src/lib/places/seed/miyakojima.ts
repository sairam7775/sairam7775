import { draft, type PlaceSeed } from "./types";

const c = "miyakojima";
const CITY = "city.miyakojima.lg.jp/kanko/kankouannai/";

/** Miyakojima's drafted places, read on 25 December 2026 from the pages
 *  their comments name. Positions from OpenStreetMap, except Irabu Bridge
 *  (approximate, from the map). Where no dependable bus goes (miyako.ts),
 *  a place has no station and its tip says car or taxi. Walks measured on
 *  OpenStreetMap's footpaths. */
export const miyakojima: PlaceSeed[] = [
  // Free, open ground (the city's beach page: 7 km of white sand). Its bus,
  // Kyoei's line 9, runs with flights: an access tip, not a station.
  draft({ id: "myk-maehama-beach", city: c, name: "Yonaha Maehama Beach", nameJa: "与那覇前浜", category: "nature", lat: 24.736, lon: 125.263,
    station: null, walk: null, tags: ["nature"], energy: 0.2, crowd: 0.5, discovery: 0.1, signature: 0.95, physical: 0.2,
    taste: 30, typical: 90, full: 180,
    crowdNote: "Our guess: busiest on summer afternoons.",
    tip: "Free. About 7 km of white sand and clear emerald water, often called one of the most beautiful beaches in East Asia. Go by car or taxi: the one bus here runs with certain flights and is cancelled when they are. The city warns that its natural beaches aren't official swimming beaches, so watch the depth and currents.",
    cost: 0, pairs: ["myk-german-village"], sources: [CITY] }),

  // Free; a national place of scenic beauty (the city's scenery page).
  draft({ id: "myk-higashi-hennazaki", city: c, name: "Cape Higashi-Hennazaki", nameJa: "東平安名崎", category: "viewpoint", lat: 24.7188, lon: 125.4691,
    station: null, walk: null, tags: ["nature"], energy: 0.3, crowd: 0.4, discovery: 0.2, signature: 0.9, physical: 0.3,
    taste: 30, typical: 60, full: 90,
    crowdNote: "Our guess: quieter early in the day.",
    tip: "Free. A narrow cape reaching 2 km into the sea, with the East China Sea on one side and the Pacific on the other. White trumpet lilies bloom in early spring. Go by car or taxi: the nearest bus stop is more than 4 km away.",
    cost: 0, pairs: ["myk-hennazaki-lighthouse", "myk-aragusuku-beach"], sources: [CITY] }),

  // ¥300; 9:30–12:00 and 13:00–16:30 (to 17:00 at weekends, holidays and
  // busy times from March to September), last entry 15 minutes before each
  // (tokokai.org, from 1 March 2026). One span a day here: the afternoon.
  draft({ id: "myk-hennazaki-lighthouse", city: c, name: "Hennazaki Lighthouse", nameJa: "平安名埼灯台", category: "viewpoint", lat: 24.7195, lon: 125.4685,
    station: null, walk: null, tags: ["nature"], energy: 0.4, crowd: 0.3, discovery: 0.3, signature: 0.5, physical: 0.6,
    taste: 15, typical: 30, full: 45, opens: "13:00", closes: "16:30", skipIf: ["limited_mobility", "wheelchair", "step_free"],
    crowdNote: "Our guess: a short wait at busy times.",
    tip: "¥300. A white lighthouse you can climb, at the end of Cape Higashi-Hennazaki. It also opens in the morning, and shuts for an hour from noon. Last entry is 15 minutes before it closes. Bad weather can close it. Go by car or taxi.",
    cost: 300, pairs: ["myk-higashi-hennazaki"], sources: ["tokokai.org"] }),

  // Free (the city's beach page: over a sand hill, a rock tunnel). Two
  // buses a day pass Narikawa, 1.2 km off: no station. Travel sites say the
  // arch is fenced off; no official page found, so the tip says to check.
  draft({ id: "myk-sunayama-beach", city: c, name: "Sunayama Beach", nameJa: "砂山ビーチ", category: "nature", lat: 24.8394, lon: 125.2806,
    station: null, walk: null, tags: ["nature"], energy: 0.4, crowd: 0.5, discovery: 0.2, signature: 0.8, physical: 0.5,
    taste: 20, typical: 45, full: 90, skipIf: ["limited_mobility", "wheelchair", "step_free"],
    crowdNote: "Our guess: busiest around sunset.",
    tip: "Free. You climb a hill of white sand and the sea opens up below, with a natural rock arch on the beach. The city warns that its natural beaches aren't official swimming beaches, so watch the depth and currents. Look at the arch from a distance, and follow any signs or fences around it. Go by car or taxi: only two buses a day pass nearby.",
    cost: 0, pairs: ["myk-painagama-beach"], sources: [CITY] }),

  // 3,540 m, opened 31 January 2015, no toll (car.watch.impress.co.jp,
  // nikkei.com). Sites disagree about walking across: not said.
  draft({ id: "myk-irabu-bridge", city: c, name: "Irabu Bridge", nameJa: "伊良部大橋", category: "viewpoint", lat: 24.806, lon: 125.24,
    station: null, walk: null, tags: ["nature"], energy: 0.1, crowd: 0.3, discovery: 0.1, signature: 0.85, physical: 0.1,
    taste: 15, typical: 30, full: 45,
    crowdNote: "Our guess: rarely crowded.",
    tip: "Free. A 3,540 m bridge over clear blue water to Irabu Island, the longest toll-free bridge in Japan when it opened in 2015. Cross it by car or taxi on the way to Toguchi Beach and Toriike.",
    cost: 0, pairs: ["myk-toguchi-beach", "myk-toriike"], sources: ["car.watch.impress.co.jp/docs/news/686483.html", "nikkei.com/article/DGXLASDG31H3E_R30C15A1CC1000/"] }),

  // Free; a national place of scenic beauty (the city's scenery page).
  draft({ id: "myk-toriike", city: c, name: "Toriike Pond", nameJa: "通り池", category: "nature", lat: 24.8242, lon: 125.1363,
    station: null, walk: null, tags: ["nature"], energy: 0.2, crowd: 0.3, discovery: 0.4, signature: 0.6, physical: 0.3,
    taste: 20, typical: 40, full: 60,
    crowdNote: "Our guess: quiet outside tour-group visits.",
    tip: "Free. Deep blue ponds worn into the limestone of Shimoji Island and joined to the sea underneath, so divers love them. Go by car or taxi, over Irabu Bridge.",
    cost: 0, pairs: ["myk-irabu-bridge", "myk-toguchi-beach"], sources: [CITY] }),

  // Free (the city's beach page: fine white sand, few people). Line 9 again.
  draft({ id: "myk-toguchi-beach", city: c, name: "Toguchi Beach", nameJa: "渡口の浜", category: "nature", lat: 24.8115, lon: 125.18,
    station: null, walk: null, tags: ["nature"], energy: 0.2, crowd: 0.3, discovery: 0.3, signature: 0.65, physical: 0.2,
    taste: 20, typical: 60, full: 120,
    crowdNote: "The city says it is rarely crowded.",
    tip: "Free. Fine white sand and emerald water on Irabu Island. Go by car or taxi: the one bus here runs with certain flights and is cancelled when they are. The city warns that its natural beaches aren't official swimming beaches, so watch the depth and currents.",
    cost: 0, pairs: ["myk-irabu-bridge", "myk-toriike"], sources: [CITY] }),

  // Free (the city's scenery page). Nearest stop 1.7 km off.
  draft({ id: "myk-nishi-hennazaki", city: c, name: "Cape Nishi-Hennazaki and Ikema Bridge view", nameJa: "西平安名崎", category: "viewpoint", lat: 24.9102, lon: 125.2552,
    station: null, walk: null, tags: ["nature"], energy: 0.2, crowd: 0.2, discovery: 0.4, signature: 0.6, physical: 0.2,
    taste: 15, typical: 30, full: 60,
    crowdNote: "Our guess: quiet.",
    tip: "Free. The island's north-western tip, with Ikema Bridge to the right and Irabu Island to the left. Go by car or taxi, and drive on over the 1,425 m bridge to Ikema Island if you have time.",
    cost: 0, pairs: ["myk-yukishio-museum", "myk-underwater-observatory"], sources: [CITY] }),

  // Free (the city's beach page: tropical fish and coral in the shallows).
  draft({ id: "myk-aragusuku-beach", city: c, name: "Aragusuku Beach", nameJa: "新城海岸", category: "nature", lat: 24.7613, lon: 125.423,
    station: null, walk: null, tags: ["nature"], energy: 0.5, crowd: 0.4, discovery: 0.3, signature: 0.65, physical: 0.4,
    taste: 45, typical: 90, full: 150,
    crowdNote: "Our guess: busiest in the summer holidays.",
    tip: "Free. Tropical fish and coral in the shallows just off the sand, which makes it a favourite for snorkelling. The city warns that its natural beaches aren't official swimming beaches, so watch the depth and currents. Don't touch or stand on the coral. Go by car or taxi.",
    cost: 0, pairs: ["myk-higashi-hennazaki"], sources: [CITY] }),

  // The grounds are free; the castle museum (博愛記念館) ¥750, the
  // Kinderhaus ¥210, both ¥850; closed Tuesdays and Thursdays
  // (hakuaiueno.com). Its pages don't give opening hours, and other sites
  // disagree: 9:30–17:30, last entry 17:00 (Rurubu, Ekitan), stored here,
  // or 9:00–18:00 (Jalan, the tourism association). 301 m from its stop.
  draft({ id: "myk-german-village", city: c, name: "Ueno German Culture Village", nameJa: "うえのドイツ文化村", category: "museum", lat: 24.7191, lon: 125.3243,
    station: "ueno-german-village", walk: 4, tags: ["history", "offbeat"], energy: 0.2, crowd: 0.2, discovery: 0.5, signature: 0.45, physical: 0.2,
    taste: 30, typical: 60, full: 120, opens: "09:30", closes: "17:30", closedWeekdays: [2, 4],
    crowdNote: "Our guess: quiet.",
    tip: "¥750 for the castle museum; the seaside grounds are free. A full-size copy of a Rhine castle, built to remember the islanders who saved a wrecked German ship's crew in 1873. The museum is closed on Tuesdays and Thursdays. Last entry is around 17:00: call ahead if you plan to arrive late.",
    cost: 750, pairs: ["myk-maehama-beach"], sources: ["hakuaiueno.com/information.html", "rurubu.jp/andmore/spot/80043028", "jalan.net/kankou/spt_47373ca3280126327/"] }),

  // ¥1,000; 9:00–17:00, last entry 16:45 (miyakojima-kaichukoen.com).
  // 1,452 m, 19 minutes on foot from Chugakko-mae.
  draft({ id: "myk-underwater-observatory", city: c, name: "Miyakojima Underwater Observatory", nameJa: "宮古島海中公園", category: "aquarium", lat: 24.8787, lon: 125.2747,
    station: "chugakko-mae", walk: 20, tags: ["nature"], energy: 0.3, crowd: 0.3, discovery: 0.3, signature: 0.55, physical: 0.4,
    taste: 30, typical: 45, full: 75, opens: "09:00", closes: "17:00",
    crowdNote: "Our guess: busier when it rains.",
    tip: "¥1,000. Windows below the surface look out at the reef's fish, without getting wet. Last entry 16:45. By bus it's a 20-minute walk with little shade: carry water, and take a taxi in summer. At weekends and on holidays, a bus back leaves at 16:10 and the next is nearly four hours later.",
    cost: 1000, pairs: ["myk-yukishio-museum"], sources: ["miyakojima-kaichukoen.com"] }),

  // Free; 9:00–17:00 from September to March, to 18:00 from April to
  // August, 10:00–17:00 on 1 January (Yukishio's own page). 1,324 m, 18
  // minutes on foot from Karimata.
  draft({ id: "myk-yukishio-museum", city: c, name: "Yukishio Museum", nameJa: "雪塩ミュージアム", category: "museum", lat: 24.9022, lon: 125.2682,
    station: "karimata", walk: 20, tags: ["food", "offbeat"], energy: 0.3, crowd: 0.3, discovery: 0.5, signature: 0.35, physical: 0.4,
    taste: 20, typical: 40, full: 60, opens: "09:00", closes: "17:00", hoursVary: true, datedHours: [{ date: "2027-01-01", opens: "10:00", closes: "17:00" }],
    crowdNote: "Our guess: busiest around midday.",
    tip: "Free. See how the island's powder-fine snow salt is made from seawater. Open an hour longer from April to August. By bus it's a 20-minute walk with little shade: carry water, and take a taxi in summer. At weekends and on holidays, a bus back leaves at 16:08 and the next is nearly four hours later.",
    cost: 0, pairs: ["myk-underwater-observatory", "myk-nishi-hennazaki"], sources: ["yukishio.com"] }),

  // Free (the city's beach page). 1,051 m, 14 minutes from Ichiba-dori.
  draft({ id: "myk-painagama-beach", city: c, name: "Painagama Beach", nameJa: "パイナガマビーチ", category: "nature", lat: 24.8029, lon: 125.2709,
    station: "ichiba-dori", walk: 14, tags: ["nature"], energy: 0.2, crowd: 0.3, discovery: 0.4, signature: 0.45, physical: 0.2,
    taste: 20, typical: 45, full: 90,
    crowdNote: "Our guess: locals in the evening, quiet by day.",
    tip: "Free. The town's own beach, a short walk from the centre and lovely for an evening stroll in the cool. The city warns that its natural beaches aren't official swimming beaches, so watch the depth and currents.",
    cost: 0, pairs: ["myk-sunayama-beach"], sources: [CITY] }),
];
