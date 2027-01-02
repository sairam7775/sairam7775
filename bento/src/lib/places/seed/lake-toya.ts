import { draft, type PlaceSeed } from "./types";
import { afterHoliday } from "./holiday-shift";

const c = "lake-toya";

/** Every date from `from` to `to`, both included, as YYYY-MM-DD. */
function datesFrom(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = new Date(`${from}T00:00:00Z`); d <= new Date(`${to}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) out.push(d.toISOString().slice(0, 10));
  return out;
}

/** Lake Toya's drafted places, each read on 22 December 2026 from the page
 *  its comment names. The city stays at stub coverage until it has eight
 *  verified places. Left out for now: the Nishiyama crater trail and the
 *  fireworks (seasons and the last bus back to read). Positions from
 *  Wikidata where it has one, else APPROXIMATE; walks ESTIMATED. */
export const lakeToya: PlaceSeed[] = [
  // ¥2,000 return; first car up 09:00, last down 16:00 in winter, every 15
  // minutes, about 6 minutes each way; runs as usual over New Year; closed
  // 12 January to 7 March 2027 for maintenance (usuzan.hokkaido.jp/ja/).
  // The last Donan bus back from Showa-shinzan leaves at 15:45 in winter
  // (donanbus.co.jp/map/toyako_syowashinzan2/), New Year included (the
  // holiday timetable PDF, page 2). The path to the crater lookout is
  // closed in winter (usuzan.hokkaido.jp/archives/blog/10216, a 2020
  // notice; the pattern each winter). The visit includes both
  // rides, as Tenguyama's does. Stored as the operator's hours (the last
  // car down at 16:00, winter's, the shorter season). The cars leave on the
  // quarter hour, so the 15:30 is the last that catches the 15:45 bus: the
  // tip says so. Bento has no "last ride back" for a place, so the planner
  // can end a visit at 16:00 for a traveller who then has no bus; known gap
  // (PR #219), as for Tenguyama's last bus.
  draft({ id: "toy-usuzan-ropeway", city: c, name: "Usuzan Ropeway", nameJa: "有珠山ロープウェイ", category: "viewpoint", shelter: "partly", lat: 42.5397, lon: 140.853,
    station: "showa-shinzan-bus", walk: 2, tags: ["nature"], energy: 0.3, crowd: 0.4, discovery: 0.2, signature: 0.8, physical: 0.2,
    taste: 45, typical: 75, full: 105, opens: "09:00", closes: "16:00", hoursVary: true,
    closedDates: datesFrom("2027-01-12", "2027-03-07"),
    crowdNote: "Busiest late morning with tour groups.",
    tip: "¥2,000 there and back, a car every 15 minutes, about six minutes each way; the time here includes both rides. At the top, a lookout over Lake Toya and Showa-shinzan; the path on to the crater lookout is closed in winter. The last car down leaves at 16:00 in winter, but going back by bus, take the 15:30 at the latest: it is the last that catches the last bus to Toyako Onsen.",
    cost: 2000, pairs: ["toy-showa-shinzan"], sources: ["usuzan.hokkaido.jp/ja/", "donanbus.co.jp/map/toyako_syowashinzan2/", "usuzan.hokkaido.jp/archives/blog/10216"] }),

  // The lava dome beside the ropeway's foot, from the eruptions of
  // 1943–45 (usuzan.hokkaido.jp/ja/, the geopark history). Free.
  draft({ id: "toy-showa-shinzan", city: c, name: "Showa-shinzan", nameJa: "昭和新山", category: "nature", lat: 42.5425, lon: 140.8644,
    station: "showa-shinzan-bus", walk: 3, tags: ["nature"], energy: 0.2, crowd: 0.4, discovery: 0.3, signature: 0.6, physical: 0.1,
    taste: 15, typical: 30, full: 45,
    crowdNote: "Busy when the ropeway is.",
    tip: "Free. The mountain that rose in Mount Usu's eruptions of 1943 to 1945, seen from beside the Usuzan Ropeway's foot.",
    cost: 0, pairs: ["toy-usuzan-ropeway"], sources: ["usuzan.hokkaido.jp/ja/"] }),

  // The Nakajima cruise: adult ¥1,800; winter (November to early April)
  // 09:00–16:00 every hour, about 45 minutes, no landing; summer (late
  // April to October) 08:30–16:30 every 30 minutes, landing on Oshima
  // (toyakokisen.com/price/). Pier behind Hotel Grand Toya. Stored as
  // winter's hours: the last sailing leaves at 16:00 and is back about
  // 16:45, so a visit ending by 16:00 has caught one.
  draft({ id: "toy-cruise", city: c, name: "Lake Toya Nakajima cruise", nameJa: "洞爺湖中島巡り遊覧船", category: "nature", shelter: "partly", lat: 42.5655, lon: 140.8192,
    station: "toyako-onsen-bus", walk: 5, tags: ["nature"], energy: 0.1, crowd: 0.4, discovery: 0.2, signature: 0.7, physical: 0.1,
    taste: 45, typical: 50, full: 80, opens: "09:00", closes: "16:00", hoursVary: true,
    crowdNote: "Rarely full outside midsummer.",
    tip: "¥1,800. A castle-shaped boat round the four islands in the middle of the lake. In winter it sails every hour from 9:00, about 45 minutes, and you stay aboard; from late April to October it sails every half hour, about 50 minutes, or about 80 minutes if you get off on the largest island and take a later boat back.",
    cost: 1800, pairs: ["toy-volcano-museum"], sources: ["toyakokisen.com/price/"] }),

  // Toyako Visitor Center and Volcano Science Museum: the museum adult ¥800
  // since April 2025; closed Mondays (the next weekday after a holiday);
  // 10:00–16:00 from 1 October to 31 March (toyako-vc.jp/revise.php/);
  // this winter closed 28 December, 29 December to 3 January and 4 January
  // (toyako-vc.jp). Mondays are stored all year, the safe side. Position
  // APPROXIMATE.
  draft({ id: "toy-volcano-museum", city: c, name: "Toyako Visitor Center and Volcano Science Museum", nameJa: "洞爺湖ビジターセンター・火山科学館", category: "museum", lat: 42.5638, lon: 140.8206,
    station: "toyako-onsen-bus", walk: 3, tags: ["history", "nature"], energy: 0.2, crowd: 0.2, discovery: 0.4, signature: 0.4, physical: 0.1,
    taste: 30, typical: 45, full: 75, opens: "10:00", closes: "16:00", hoursVary: true, closedWeekdays: [1], closedYearly: ["12-29..01-03"],
    closedDates: ["2026-12-28", "2027-01-04", ...afterHoliday([1])],
    crowdNote: "Quiet; a good stop out of the snow.",
    tip: "¥800 for the Volcano Science Museum, about Mount Usu's eruptions; the national park's visitor centre beside it is free. Closed on Mondays, or the next weekday when Monday is a holiday.",
    cost: 800, pairs: ["toy-cruise"], sources: ["toyako-vc.jp", "toyako-vc.jp/revise.php/"] }),
];
