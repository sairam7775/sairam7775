import { draft, type PlaceSeed } from "./types";

const c = "noboribetsu";

/** Every date from `from` to `to`, both included, as YYYY-MM-DD. */
function datesFrom(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = new Date(`${from}T00:00:00Z`); d <= new Date(`${to}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) out.push(d.toISOString().slice(0, 10));
  return out;
}

/** Noboribetsu's drafted places, each read on 22 December 2026 from the page
 *  its comment names. The city stays at stub coverage until it has eight
 *  verified places. Positions from Wikidata where it has one, else
 *  APPROXIMATE; walks from the onsen bus terminal ESTIMATED. */
export const noboribetsu: PlaceSeed[] = [
  // The volcanic valley above the onsen town, free and open ground. In
  // winter the tourism association lists Jigokudani and the Oyunuma River
  // footbath as the sights still open, some trails around them closed
  // (noboribetsu-spa.jp, the winter trail notice).
  draft({ id: "nbt-jigokudani", city: c, name: "Jigokudani (Hell Valley)", nameJa: "登別地獄谷", category: "nature", lat: 42.4975, lon: 141.1487,
    station: "noboribetsu-onsen-bus", walk: 10, tags: ["nature", "onsen"], energy: 0.3, crowd: 0.6, discovery: 0.1, signature: 0.9, physical: 0.2,
    taste: 20, typical: 40, full: 60,
    crowdNote: "Tour buses arrive mid-morning; early and late in the day are quieter.",
    tip: "Free. A steaming volcanic valley at the top of the onsen town, the sight Noboribetsu is known for. In winter some of the trails around it close; the valley itself stays open.",
    cost: 0, pairs: ["nbt-oyunuma-footbath"], sources: ["noboribetsu-spa.jp", "noboribetsu-spa.jp/news (winter trail notice)"] }),

  // A warm river from Oyunuma where visitors sit with their feet in the
  // water. In winter reached only from the entrance on the Sekisuitei side
  // (the same notice). Position APPROXIMATE.
  draft({ id: "nbt-oyunuma-footbath", city: c, name: "Oyunuma River natural footbath", nameJa: "大湯沼川天然足湯", category: "onsen", shelter: "outdoor", lat: 42.5005, lon: 141.1517,
    station: "noboribetsu-onsen-bus", walk: 20, tags: ["onsen", "nature"], energy: 0.3, crowd: 0.4, discovery: 0.4, signature: 0.6, physical: 0.3,
    taste: 20, typical: 40, full: 60,
    crowdNote: "Busiest at midday; bring a small towel.",
    tip: "Free. A hot stream in the woods where you sit on the bank with your feet in the water. In winter the path in is only from the footbath entrance on the Sekisuitei side; the trails beyond are closed.",
    cost: 0, pairs: ["nbt-jigokudani"], sources: ["noboribetsu-spa.jp/news (winter trail notice)"] }),

  // Adult ¥3,200 including the ropeway there and back; 09:30–16:30 from
  // 21 October to 20 April (last entry 15:50), 09:00–17:00 from 21 April
  // to 20 October (last entry 16:20); closed 5 to 23 April 2027 for the
  // ropeway's legal inspection (bearpark.jp/information/). The ropeway's
  // foot is in the onsen town, 7 minutes up, every 30 seconds. Stored as
  // winter's hours, the shorter season.
  draft({ id: "nbt-bear-park", city: c, name: "Noboribetsu Bear Park", nameJa: "のぼりべつクマ牧場", category: "nature", lat: 42.4902, lon: 141.1593,
    station: "noboribetsu-onsen-bus", walk: 5, tags: ["nature"], energy: 0.3, crowd: 0.5, discovery: 0.2, signature: 0.6, physical: 0.2,
    taste: 60, typical: 90, full: 120, opens: "09:30", closes: "16:30", hoursVary: true,
    closedDates: datesFrom("2027-04-05", "2027-04-23"),
    crowdNote: "Busiest late morning; the first hour is quiet.",
    tip: "¥3,200, which includes the ropeway up and back (7 minutes each way, a car every 30 seconds). Brown bears on a hilltop above the onsen town. Last entry 40 minutes before closing. Shut in April for the ropeway's yearly inspection.",
    cost: 3200, pairs: ["nbt-jigokudani"], sources: ["bearpark.jp/information/"] }),

  // Adult ¥3,300; 09:00–16:00 from 1 November to 19 March, 09:00–17:00 the
  // rest of the year, last entry an hour before closing; open every day,
  // but closed 8 to 11 March 2027 for maintenance and on some other days
  // shown on its calendar (edo-trip.jp/information/). 6 minutes by Donan
  // Bus from JR Noboribetsu (edo-trip.jp/access/). Winter shows: ninja
  // 9:40, 11:00, 13:00, 14:35; oiran 10:15, 12:15, 13:45, 15:15 (edo-trip.jp).
  draft({ id: "nbt-date-jidaimura", city: c, name: "Noboribetsu Date Jidaimura", nameJa: "登別伊達時代村", category: "museum", shelter: "partly", lat: 42.4639, lon: 141.1607,
    station: "date-jidaimura-bus", walk: 1, tags: ["history", "popculture"], energy: 0.4, crowd: 0.4, discovery: 0.3, signature: 0.5, physical: 0.3,
    taste: 60, typical: 120, full: 180, opens: "09:00", closes: "16:00", hoursVary: true,
    closedDates: datesFrom("2027-03-08", "2027-03-11"),
    crowdNote: "Fills around the show times; quiet in between.",
    tip: "¥3,300. A recreated Edo-period town with ninja, samurai and oiran shows several times a day; plan the visit around one. Last entry an hour before closing, and it shuts on a few days besides, so check its calendar.",
    cost: 3300, pairs: [], sources: ["edo-trip.jp/information/", "edo-trip.jp/access/"] }),
];
