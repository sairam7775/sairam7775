/** Mount Fuji's north side, hand-seeded: the trains from Shinjuku to
 *  Kawaguchiko and the sightseeing buses around the lakes.
 *
 *  The Fuji Excursion runs direct from Shinjuku; the Kaiji to Otsuki and
 *  the Fujikyu Line from there is the way at any other hour. Joined to the
 *  Tokyo seed at Shinjuku. At Kawaguchiko, the Omni Bus Red Line along the
 *  north shore and the Green Line to Lake Saiko, with only the stops the
 *  drafted places need.
 *
 *  Sources (read December 2026):
 *  - Operating km and fares on the Fujikyu Line: the operator's own table,
 *    fujikyu-railway.jp/fare/. Shinjuku – Otsuki 77.5 km from ja.wikipedia
 *    中央本線 (87.8 and 10.3 from Tokyo).
 *  - Fuji Excursion times and fares: fujikyu-railway.jp/fujikaiyuu/, the
 *    timetable from 14 March 2026.
 *  - Bus times: Fujikyu Bus's sightseeing-bus pamphlet
 *    (fujikyubus.co.jp/pdf/SightseeingBusPamphlet.pdf, 7 October 2026).
 *  - Positions: Wikidata (CC0) and OpenStreetMap (© OpenStreetMap
 *    contributors, ODbL), as marked.
 *  - Bus fares are by section (from ¥180; ¥570 from the station to Oishi
 *    Park) and not every section's fare could be read, so the buses are
 *    unpriced, never free.
 *
 *  Not here: highway buses from Shinjuku and Tokyo, the bus to Mount Fuji's
 *  5th Station (the road closes for part of the winter), the Blue Line to
 *  Lakes Shoji and Motosu, and the buses to Oshino and Lake Yamanaka.
 *
 *  Every number here is a SEED VALUE: check after each March timetable
 *  change. No ODPT data, no Google Maps data. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";

const EXCURSION = "Fuji Excursion";
const KAIJI = "JR Chuo Line · Kaiji";
const FUJIKYU = "Fujikyu Line · Local";
const RED = "Omni Bus · Red Line";
const GREEN = "Omni Bus · Green Line";

export const stations: Station[] = [
  // ---- Outside Bento's cities: where the Chuo Line meets the Fujikyu Line.
  { id: "otsuki", name: "Otsuki", nameJa: "大月", cityId: null, lat: 35.6129, lon: 138.9422, lines: [KAIJI, FUJIKYU] }, // OpenStreetMap
  // ---- The Fujikyu Line
  { id: "shimoyoshida", name: "Shimoyoshida", nameJa: "下吉田", cityId: "kawaguchiko", lat: 35.4978, lon: 138.8033, lines: [EXCURSION, FUJIKYU] }, // Wikidata Q7497026
  { id: "fujisan", name: "Fujisan (Mt. Fuji)", nameJa: "富士山", cityId: "kawaguchiko", lat: 35.4836, lon: 138.7958, lines: [FUJIKYU] }, // Wikidata Q5507478
  { id: "fuji-q-highland", name: "Fuji-Q Highland", nameJa: "富士急ハイランド", cityId: "kawaguchiko", lat: 35.4894, lon: 138.7819, lines: [FUJIKYU] }, // OpenStreetMap
  { id: "kawaguchiko", name: "Kawaguchiko", nameJa: "河口湖", cityId: "kawaguchiko", lat: 35.4983, lon: 138.7686, lines: [EXCURSION, FUJIKYU, RED, GREEN] }, // Wikidata Q6379504
  // ---- Bus stops
  // Approximate: the middle of the ropeway (OpenStreetMap), just above it.
  { id: "kawaguchiko-ropeway", name: "Ropeway Entrance (bus)", nameJa: "遊覧船・ロープウェイ入口", cityId: "kawaguchiko", lat: 35.5038, lon: 138.7744, lines: [RED] },
  // Approximate: the museum's position (Wikidata Q11553670), at the stop.
  { id: "kawaguchiko-music-forest", name: "Music Forest Museum (bus)", nameJa: "音楽と森の美術館", cityId: "kawaguchiko", lat: 35.5222, lon: 138.7686, lines: [RED] },
  // Approximate: the museum's position (Wikidata Q130601177).
  { id: "kubota-museum", name: "Kubota Itchiku Museum (bus)", nameJa: "久保田一竹美術館", cityId: "kawaguchiko", lat: 35.5273, lon: 138.7598, lines: [RED] },
  // The stop itself, 河口湖自然生活館 (OpenStreetMap).
  { id: "oishi-park", name: "Oishi Park (bus)", nameJa: "河口湖自然生活館", cityId: "kawaguchiko", lat: 35.5233, lon: 138.7454, lines: [RED] },
  // Approximate: the village's position (Wikidata Q11629111).
  { id: "iyashi-no-sato", name: "Iyashi no Sato Nenba (bus)", nameJa: "西湖いやしの里根場", cityId: "kawaguchiko", lat: 35.505, lon: 138.6615, lines: [GREEN] },
  // The stop itself (OpenStreetMap).
  { id: "fugaku-wind-cave", name: "Fugaku Wind Cave (bus)", nameJa: "富岳風穴", cityId: "kawaguchiko", lat: 35.4791, lon: 138.6594, lines: [GREEN] },
];

const e = (partial: Omit<Edge, "mode"> & { mode?: Edge["mode"] }): Edge => ({ mode: "rail", stops: 1, ...partial });

const EXCURSION_NOTE = "Only four or five trains a day each way, and every seat is reserved: book ahead. At other hours, take the Kaiji to Otsuki and change to the Fujikyu Line.";

export const edges: Edge[] = [
  // ---- Fuji Excursion. Minutes: regular trains take 114–118 out and
  // 120–127 back to Kawaguchiko, 102–104 and 106–114 to Shimoyoshida; about
  // two hours, as published, and 110. Fares with the reserved seat:
  // ¥4,200 and ¥4,010. Run by JR East as far as Otsuki and Fujikyu beyond;
  // marked Fujikyu, so the Japan Rail Pass, which covers only the first
  // part, isn't shown as covering the whole ride.
  ...bothWays(e({ from: "shinjuku", to: "kawaguchiko", line: EXCURSION, operator: "fujikyu", km: 104.1, minutes: 120, stops: 8, fareJpy: 4200, note: EXCURSION_NOTE })),
  ...bothWays(e({ from: "shinjuku", to: "shimoyoshida", line: EXCURSION, operator: "fujikyu", km: 98.6, minutes: 110, stops: 5, fareJpy: 4010, note: EXCURSION_NOTE })),

  // ---- Kaiji, Shinjuku – Otsuki: 70 minutes, ¥2,430 with the reserved
  // seat (japan-guide.com, e6905). Stops at Tachikawa and Hachioji.
  ...bothWays(e({ from: "shinjuku", to: "otsuki", line: KAIJI, operator: "jr-east", km: 77.5, minutes: 70, stops: 3, fareJpy: 2430, note: "All seats are reserved: buy a limited express ticket as well as the fare." })),

  // ---- Fujikyu Line. Otsuki – Kawaguchiko is 55 minutes (japan-guide.com)
  // and Shimoyoshida – Kawaguchiko about 10–13 (the Excursion's timetable
  // gives 13 to 15 with its waits), so Otsuki – Shimoyoshida is the rest.
  // Fares: the operator's table, in fares.ts ("fujikyu").
  ...bothWays(e({ from: "otsuki", to: "shimoyoshida", line: FUJIKYU, operator: "fujikyu", km: 21.1, minutes: 42, stops: 13 })),
  ...bothWays(e({ from: "shimoyoshida", to: "fujisan", line: FUJIKYU, operator: "fujikyu", km: 2.5, minutes: 7, stops: 2 })),
  ...bothWays(e({ from: "fujisan", to: "fuji-q-highland", line: FUJIKYU, operator: "fujikyu", km: 1.4, minutes: 3 })),
  ...bothWays(e({ from: "fuji-q-highland", to: "kawaguchiko", line: FUJIKYU, operator: "fujikyu", km: 1.6, minutes: 3 })),

  // ---- Omni Bus Red Line, every 15 minutes. The larger of the two
  // directions, hop by hop.
  ...bothWays(e({ from: "kawaguchiko", to: "kawaguchiko-ropeway", line: RED, mode: "bus", operator: "fujikyu-bus", minutes: 13 })),
  ...bothWays(e({ from: "kawaguchiko-ropeway", to: "kawaguchiko-music-forest", line: RED, mode: "bus", operator: "fujikyu-bus", minutes: 8 })),
  ...bothWays(e({ from: "kawaguchiko-music-forest", to: "kubota-museum", line: RED, mode: "bus", operator: "fujikyu-bus", minutes: 2 })),
  ...bothWays(e({ from: "kubota-museum", to: "oishi-park", line: RED, mode: "bus", operator: "fujikyu-bus", minutes: 6 })),

  // ---- Omni Bus Green Line, every 30 minutes. It calls at the village on
  // the way out and again on the way back.
  ...bothWays(e({ from: "kawaguchiko", to: "iyashi-no-sato", line: GREEN, mode: "bus", operator: "fujikyu-bus", minutes: 40 })),
  ...bothWays(e({ from: "iyashi-no-sato", to: "fugaku-wind-cave", line: GREEN, mode: "bus", operator: "fujikyu-bus", minutes: 11 })),
];
