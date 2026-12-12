/** Nagasaki, hand-seeded: the Relay Kamome from Hakata to Takeo-Onsen and
 *  the Nishi (West) Kyushu Shinkansen (Kamome) on to Nagasaki, with a change on
 *  the same platform; and the trams through the city.
 *
 *  Joined to the Fukuoka seed at Hakata.
 *
 *  Sources (read December 2026):
 *  - Hakata – Nagasaki: NAVITIME, the 06:00 Relay Kamome 1 (60 minutes,
 *    81.9 km) and Kamome 1 (30 minutes, 69.6 km), fare ¥3,300 and
 *    unreserved charges ¥2,660: ¥5,960 in all. As with Kanazawa, the
 *    Shinkansen carries its own unreserved fare (Takeo-Onsen – Nagasaki
 *    ¥3,270, ekitan.com) and the Relay Kamome the rest of the through fare
 *    (¥2,690): Takeo-Onsen on its own would be priced too low, but it is
 *    only a place to change.
 *  - Trams: a flat ¥150 a ride, and a change paid by IC card within 30
 *    minutes is one fare (japan-guide.com, e4410); every 5 to 8 minutes.
 *    Nagasaki Station to Dejima 5 minutes, to Ohato 3, to the Peace Park
 *    10, to Oura-kaigan-dori 15 (japan-guide.com); the other minutes and
 *    the km are ESTIMATED from the map.
 *  - Positions: en.wikipedia (the JR stations); Heiwa-Koen, Ohato,
 *    Meganebashi, Nishihamanomachi and Sofukuji corrected in review from
 *    ja.wikipedia; the others from the map by eye, APPROXIMATE.
 *
 *  Not here: the other JR lines and buses into Nagasaki, the airport bus,
 *  the bus up Mount Inasa (its place has no station), the tram lines'
 *  other stops. From anywhere but Hakata the fare is two tickets, via
 *  Hakata (a little high).
 *
 *  Every number here is a SEED VALUE. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";

const RELAY = "Relay Kamome";
const KAMOME = "Nishi Kyushu Shinkansen · Kamome";
const TRAM1 = "Nagasaki tram · Line 1";
const TRAM5 = "Nagasaki tram · Line 5";
const c = "nagasaki-city";

export const stations: Station[] = [
  { id: "nagasaki", name: "Nagasaki", nameJa: "長崎", cityId: c, lat: 32.7528, lon: 129.8705, lines: [KAMOME] },
  // ---- Only a place to change, across the platform.
  { id: "takeo-onsen", name: "Takeo-Onsen", nameJa: "武雄温泉", cityId: null, lat: 33.1967, lon: 130.0235, lines: [RELAY, KAMOME] },
  // ---- Tram stops (APPROXIMATE positions).
  { id: "nagasaki-ekimae", name: "Nagasaki-Ekimae (tram)", nameJa: "長崎駅前", cityId: c, lat: 32.7520, lon: 129.8715, lines: [TRAM1] },
  { id: "heiwa-koen", name: "Heiwa-Koen (Peace Park)", nameJa: "平和公園", cityId: c, lat: 32.7743, lon: 129.8620, lines: [TRAM1] },
  { id: "genbaku-shiryokan", name: "Genbaku-Shiryokan (Atomic Bomb Museum)", nameJa: "原爆資料館", cityId: c, lat: 32.7706, lon: 129.8649, lines: [TRAM1] },
  { id: "ohato", name: "Ohato", nameJa: "大波止", cityId: c, lat: 32.7455, lon: 129.8720, lines: [TRAM1] },
  { id: "dejima-tram", name: "Dejima (tram)", nameJa: "出島", cityId: c, lat: 32.7432, lon: 129.8726, lines: [TRAM1] },
  { id: "shinchi-chukagai", name: "Shinchi-Chukagai", nameJa: "新地中華街", cityId: c, lat: 32.7418, lon: 129.8749, lines: [TRAM1, TRAM5] },
  { id: "nishihamanomachi", name: "Nishihamanomachi", nameJa: "西浜町", cityId: c, lat: 32.7438, lon: 129.8761, lines: [TRAM1, TRAM5] },
  { id: "sofukuji-tram", name: "Sofukuji (tram)", nameJa: "崇福寺", cityId: c, lat: 32.7413, lon: 129.8825, lines: [TRAM1] },
  { id: "oura-tenshudo", name: "Oura-Tenshudo", nameJa: "大浦天主堂", cityId: c, lat: 32.7350, lon: 129.8711, lines: [TRAM5] },
  { id: "meganebashi", name: "Meganebashi (tram)", nameJa: "めがね橋", cityId: c, lat: 32.7470, lon: 129.8784, lines: [TRAM5] },
];

const e = (partial: Omit<Edge, "mode"> & { mode?: Edge["mode"] }): Edge => ({ mode: "rail", stops: 1, ...partial });
// One fare across a change only by tapping an IC or contactless card;
// with cash, each tram is ¥150 (japan-guide.com, e4410).
const TRAM_NOTE = "¥150 a tram. A change within 30 minutes is free only by tapping an IC card or contactless card; with cash each tram is ¥150.";
const tram = (from: string, to: string, line: string, km: number, minutes: number, stops = 1) =>
  bothWays(e({ from, to, line, operator: "nagasaki-tram", km, minutes, stops, note: TRAM_NOTE }));

export const edges: Edge[] = [
  // Each direction its own note: bothWays would copy one onto the other.
  e({ from: "hakata", to: "takeo-onsen", line: RELAY, operator: "jr-kyushu", km: 81.9, minutes: 60, stops: 5, fareJpy: 2690,
    note: "Unreserved. Change at Takeo-Onsen to the Kamome, across the same platform. Buy one ticket for the whole way to Nagasaki." }),
  e({ from: "takeo-onsen", to: "nagasaki", line: KAMOME, operator: "jr-kyushu", km: 69.6, minutes: 30, stops: 4, fareJpy: 3270, note: "Unreserved." }),
  e({ from: "nagasaki", to: "takeo-onsen", line: KAMOME, operator: "jr-kyushu", km: 69.6, minutes: 30, stops: 4, fareJpy: 3270,
    note: "Unreserved. Change at Takeo-Onsen to the Relay Kamome, across the same platform. Buy one ticket for the whole way to Hakata." }),
  e({ from: "takeo-onsen", to: "hakata", line: RELAY, operator: "jr-kyushu", km: 81.9, minutes: 60, stops: 5, fareJpy: 2690, note: "Unreserved." }),

  // ---- Trams.
  ...bothWays(e({ from: "nagasaki", to: "nagasaki-ekimae", line: "walk", mode: "walk", km: 0.2, minutes: 4 })),
  ...tram("nagasaki-ekimae", "genbaku-shiryokan", TRAM1, 2.4, 8, 7),
  ...tram("genbaku-shiryokan", "heiwa-koen", TRAM1, 0.4, 2),
  ...tram("nagasaki-ekimae", "ohato", TRAM1, 0.6, 3, 2),
  ...tram("ohato", "dejima-tram", TRAM1, 0.5, 2),
  ...tram("dejima-tram", "shinchi-chukagai", TRAM1, 0.3, 2),
  ...tram("shinchi-chukagai", "nishihamanomachi", TRAM1, 0.4, 2),
  ...tram("nishihamanomachi", "sofukuji-tram", TRAM1, 0.8, 4, 3),
  ...tram("shinchi-chukagai", "nishihamanomachi", TRAM5, 0.4, 2),
  ...tram("shinchi-chukagai", "oura-tenshudo", TRAM5, 0.9, 6, 3),
  ...tram("nishihamanomachi", "meganebashi", TRAM5, 0.4, 3, 2),
];
