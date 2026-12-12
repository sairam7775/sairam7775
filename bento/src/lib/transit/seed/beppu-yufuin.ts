/** Beppu and Yufuin, hand-seeded: the Sonic from Hakata to Beppu, the Yufuin
 *  no Mori from Hakata to Yufuin, the bus between the two towns, and Beppu's
 *  buses to Kannawa (the hells), the ropeway and Takasakiyama.
 *
 *  Joined to the Fukuoka seed at Hakata.
 *
 *  Sources (read December 2026):
 *  - Hakata – Beppu: the Sonic, ¥6,380 unreserved (fare ¥4,180, charge
 *    ¥2,200), about two hours (jr-group.jp/sonic-ryokin, NAVITIME; JR Kyushu
 *    gives 2 hours 1 minute at fastest). Km ESTIMATED.
 *  - Hakata – Yufuin: the Yufuin no Mori, all seats reserved, ¥6,130 (JR
 *    Kyushu, jrkyushu.co.jp/trains/yufuinnomori), 2 hours 10 to 20 minutes
 *    (matcha-jp.com). Km ESTIMATED.
 *  - Beppu – Yufuin: Kamenoi Bus 36 from the station's west exit, ¥1,100
 *    (busdoko-oita.jp), 52 minutes both ways on most runs; it calls at the
 *    ropeway's lower station, 22 minutes from Beppu (¥500, japan-guide.com,
 *    e4706) and 30 from Yufuin (¥750, NAVITIME). Times from the operator's
 *    weekday timetable of 14 March 2026 (kamenoibus.com/scheduled_tt/pdf/
 *    202603/36d.pdf).
 *  - Beppu – Kannawa: Kamenoi Bus 5 or 7, ¥390, 17 minutes out and 18 back
 *    (kamenoibus.com timetables 5d and 5-41d, NAVITIME). Beppu – Takasakiyama: Oita Kotsu, ¥280, 10 minutes
 *    (japan-guide.com, e4703).
 *  - Positions: en and ja.wikipedia (the stations); the bus stops from the
 *    map by eye, APPROXIMATE.
 *
 *  Not here: the Yufu (with unreserved seats), trains via Oita, the bus to
 *  the Shibaseki hells (their place walks from Kannawa), highway buses from
 *  Fukuoka, the airport bus, ferries. From anywhere but Hakata the fare is
 *  two tickets, via Hakata.
 *
 *  Every number here is a SEED VALUE. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";

const SONIC = "Sonic";
const MORI = "Yufuin no Mori";

export const stations: Station[] = [
  { id: "beppu", name: "Beppu", nameJa: "別府", cityId: "beppu", lat: 33.2795, lon: 131.5003, lines: [SONIC, "Kamenoi Bus"] },
  { id: "kannawa", name: "Kannawa (bus terminal)", nameJa: "鉄輪", cityId: "beppu", lat: 33.3155, lon: 131.4760, lines: ["Kamenoi Bus"] },
  { id: "beppu-ropeway", name: "Beppu Ropeway (bus stop)", nameJa: "別府ロープウェイ", cityId: "beppu", lat: 33.2870, lon: 131.4520, lines: ["Kamenoi Bus"] },
  { id: "takasakiyama", name: "Takasakiyama (bus stop)", nameJa: "高崎山", cityId: "beppu", lat: 33.2560, lon: 131.5330, lines: ["Oita Kotsu Bus"] },
  { id: "yufuin", name: "Yufuin", nameJa: "由布院", cityId: "yufuin", lat: 33.2626, lon: 131.3551, lines: [MORI, "Kamenoi Bus"] },
];

const e = (partial: Omit<Edge, "mode"> & { mode?: Edge["mode"] }): Edge => ({ mode: "rail", stops: 1, ...partial });

export const edges: Edge[] = [
  ...bothWays(e({ from: "hakata", to: "beppu", line: SONIC, operator: "jr-kyushu", km: 190, minutes: 125, stops: 7, fareJpy: 6380, note: "Unreserved. Every half hour or so." })),
  ...bothWays(e({ from: "hakata", to: "yufuin", line: MORI, operator: "jr-kyushu", km: 140, minutes: 135, stops: 5, fareJpy: 6130,
    note: "All seats reserved: book ahead. A few trains a day." })),
  ...bothWays(e({ from: "beppu", to: "yufuin", line: "Kamenoi Bus 36", mode: "bus", operator: "kamenoi-bus", km: 25, minutes: 52, stops: 10, fareJpy: 1100 })),
  ...bothWays(e({ from: "beppu", to: "beppu-ropeway", line: "Kamenoi Bus 36", mode: "bus", operator: "kamenoi-bus", km: 8, minutes: 22, stops: 6, fareJpy: 500 })),
  ...bothWays(e({ from: "beppu-ropeway", to: "yufuin", line: "Kamenoi Bus 36", mode: "bus", operator: "kamenoi-bus", km: 17, minutes: 30, stops: 4, fareJpy: 750 })),
  e({ from: "beppu", to: "kannawa", line: "Kamenoi Bus 5", mode: "bus", operator: "kamenoi-bus", km: 5, minutes: 17, stops: 8, fareJpy: 390 }),
  e({ from: "kannawa", to: "beppu", line: "Kamenoi Bus 5", mode: "bus", operator: "kamenoi-bus", km: 5, minutes: 18, stops: 8, fareJpy: 390 }),
  ...bothWays(e({ from: "beppu", to: "takasakiyama", line: "Oita Kotsu Bus", mode: "bus", operator: "oita-kotsu", km: 6, minutes: 10, stops: 4, fareJpy: 280 })),
];
