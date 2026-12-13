/** Matsuyama, hand-seeded: the JR limited expresses from Okayama (the
 *  Shiokaze) and Takamatsu (the Ishizuchi), the city tram (line 5) from
 *  JR Matsuyama-ekimae past Okaido to Dogo Onsen, and the ropeway up to
 *  the castle.
 *
 *  Joined to the Okayama seed at Okayama and the Takamatsu seed at
 *  Takamatsu.
 *
 *  Sources (read December 2026):
 *  - Okayama – Matsuyama, the Shiokaze: fare ¥4,400 + unreserved limited
 *    express charge ¥2,420 = ¥6,820 (reserved ¥2,950), 214.4 km; 2 h 44 to
 *    2 h 59 by train, 2 h 48 kept (Ekitan, ekitan.com/transit/fare/
 *    sf-6489/st-7282 and the way back). The reserved-seat supplement varies
 *    by season (jr-shikoku.co.jp), so the notes give no figure.
 *  - Takamatsu – Matsuyama, the Ishizuchi: ¥3,960 + ¥2,200 = ¥6,160
 *    (reserved ¥2,730), 194.4 km, 2 h 35 (Ekitan, sf-7200/st-7282).
 *  - City tram, line 5: JR Matsuyama-ekimae – Dogo Onsen about 25 minutes,
 *    a flat ¥230 cashless, ¥250 cash (iyotetsu.co.jp/railbus/guide/
 *    dogo.html, as quoted by search: the page failed a certificate check
 *    when read directly; NAVITIME and Ekitan agree on ¥250 cash and 25 to
 *    31 minutes). The split at Okaido is ESTIMATED, as are the tram's km.
 *    The JR station is a short walk from the tram stop.
 *  - Ropeway: Shinonome-guchi – Chojagana-ru ¥270 one way (¥520 return),
 *    about 3 minutes; 8:30 to 17:00 in December and January, to 17:30 most
 *    months, 18:00 in August; the chairlift beside it (6 minutes) stops in
 *    rain and is closed for works 12 January to 4 March 2027 while the
 *    ropeway runs (city.matsuyama.ehime.jp, ropeway page updated 9 October
 *    2026, and its notice of 2 December 2026;
 *    matsuyamajo.jp/guide/). The keep is 10 minutes' walk from the top
 *    station (matsuyamajo.jp/guide/access.html). Okaido – Shinonome-guchi
 *    walk ESTIMATED from the map.
 *  - Positions: OpenStreetMap (Nominatim); Okaido's stop and both ropeway
 *    stations APPROXIMATE, from the map.
 *
 *  Not here: the tram's other lines and stops (Matsuyama-shi, Dogo-koen),
 *  the Iyotetsu trains and buses, the Botchan Ressha, the boats to
 *  Hiroshima from Matsuyama Kanko Port, the airport bus, the walking paths
 *  up the castle hill. A return on the ropeway is priced as two singles
 *  (¥540, not ¥520).
 *
 *  Every number here is a SEED VALUE. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";

const SHIOKAZE = "JR Limited Express Shiokaze";
const ISHIZUCHI = "JR Limited Express Ishizuchi";
const TRAM = "Matsuyama tram · Line 5";
const ROPEWAY = "Matsuyama Castle ropeway";
const c = "matsuyama";
/** The reserved-seat supplement changes with the season (JR Shikoku). */
const RESERVED = "Unreserved fare; a reserved seat costs extra, more at busy times of year.";

export const stations: Station[] = [
  { id: "matsuyama", name: "Matsuyama", nameJa: "松山", cityId: c, lat: 33.8398, lon: 132.7508, lines: [SHIOKAZE, ISHIZUCHI] },
  { id: "jr-matsuyama-ekimae", name: "JR Matsuyama-ekimae (tram)", nameJa: "JR松山駅前", cityId: c, lat: 33.8411, lon: 132.7524, lines: [TRAM] },
  { id: "okaido", name: "Okaido", nameJa: "大街道", cityId: c, lat: 33.8429, lon: 132.7698, lines: [TRAM] },
  { id: "dogo-onsen", name: "Dogo Onsen", nameJa: "道後温泉", cityId: c, lat: 33.8504, lon: 132.7851, lines: [TRAM] },
  { id: "shinonome-guchi", name: "Shinonome-guchi (ropeway)", nameJa: "東雲口", cityId: c, lat: 33.8457, lon: 132.7714, lines: [ROPEWAY] },
  { id: "chojagana-ru", name: "Chojagana-ru (castle ropeway top)", nameJa: "長者ヶ平", cityId: c, lat: 33.8462, lon: 132.7683, lines: [ROPEWAY] },
];

const e = (partial: Omit<Edge, "mode"> & { mode?: Edge["mode"] }): Edge => ({ mode: "rail", stops: 1, ...partial });
const tram = (from: string, to: string, km: number, minutes: number, stops: number) =>
  bothWays(e({ from, to, line: TRAM, operator: "iyotetsu-tram", km, minutes, stops, note: "A flat ¥230 by IC card or app, ¥250 in cash, paid on the way out." }));

export const edges: Edge[] = [
  ...bothWays(e({ from: "okayama", to: "matsuyama", line: SHIOKAZE, operator: "jr-shikoku", km: 214.4, minutes: 168, stops: 12, fareJpy: 6820,
    note: RESERVED })),
  ...bothWays(e({ from: "takamatsu", to: "matsuyama", line: ISHIZUCHI, operator: "jr-shikoku", km: 194.4, minutes: 155, stops: 12, fareJpy: 6160,
    note: RESERVED })),
  ...bothWays(e({ from: "matsuyama", to: "jr-matsuyama-ekimae", line: "walk", mode: "walk", km: 0.2, minutes: 3 })),
  ...tram("jr-matsuyama-ekimae", "okaido", 2.2, 13, 6),
  ...tram("okaido", "dogo-onsen", 2.1, 12, 6),
  ...bothWays(e({ from: "okaido", to: "shinonome-guchi", line: "walk", mode: "walk", km: 0.4, minutes: 5 })),
  ...bothWays(e({ from: "shinonome-guchi", to: "chojagana-ru", line: ROPEWAY, operator: "matsuyama-ropeway", km: 0.3, minutes: 3, fareJpy: 270,
    note: "¥270 one way, ¥520 return. Runs 8:30 to 17:00 in winter, later the rest of the year. The chairlift beside it stops in rain and sometimes for works." })),
];
