/** Ise and Toba, hand-seeded: Kintetsu's limited expresses from Nagoya,
 *  Osaka and Kyoto, the trains on to Futami and Toba, and the buses between
 *  the two great shrines.
 *
 *  Joined to the other seeds at Nagoya (takayama.ts, by the walk to
 *  Kintetsu's own terminal), Kyoto and Namba (kansai-sanyo.ts).
 *
 *  Sources (read 27 December 2026):
 *  - Trains: Ekitan (ekitan.com/transit/fare/, for 20 January 2027; each
 *    way, the longer where trains differ). Kintetsu-Nagoya sf-4104, Ise-shi
 *    st-3853, Osaka-Namba sf-5213, Kyoto sf-5198, Yamato-Yagi st-6123,
 *    Toba st-4404, Isuzugawa st-9042, Futaminoura st-4604. Limited express
 *    fares are the ordinary seat's; the sightseeing Shimakaze costs more.
 *  - Kyoto – Ise: most trains mean a change at Yamato-Yagi (12:40
 *    and 15:40 out, 10:49 and 17:32 back), a few run through
 *    (8:10 out, 15:07 back, 123 and 128 minutes). Bento shows the change.
 *    One limited express ticket covers both trains when the wait is under 30
 *    minutes (kintetsu.co.jp, "How to transfer Limited Express Trains"):
 *    ¥4,070, in `TWO_TRAIN_FARES`. The wait, 7 to 15 minutes, is in
 *    `NEXT_TRAIN_CHANGES`. Kyoto – Yamato-Yagi alone is ¥1,070 and the ¥920
 *    charge for 41 to 80 km (ja.wikipedia, 近鉄特急).
 *  - Nara – Ise: ¥3,380, 107 to 128 minutes, with a change at
 *    Yamato-Saidaiji and mostly one at Yamato-Yagi too (sf-5212/st-3853).
 *    Bento adds up the two parts, about ¥3,640, marked as an estimate.
 *  - Buses: Mie Kotsu's own search (sanco.co.jp/krs/), routes 51 and 55,
 *    minutes from route 51, the longer. One line name for each pair of
 *    stops, each with its own fare, so no ride is priced in parts.
 *  - Positions: OpenStreetMap (Nominatim).
 *  - Walks: Nagoya's is ESTIMATED, as Meitetsu's next door is 5 minutes;
 *    Ise-shi to Geku-mae is ESTIMATED from the map.
 *
 *  Not here: the Rapid Mie (JR's train from Nagoya, in the note); the train
 *  between Ise-shi and Isuzugawa (¥190, 5 minutes: with no waits counted it
 *  would beat the direct bus to the Inner Shrine on paper); the CAN bus to
 *  Futami and Toba (about hourly, and its last useful one leaves the shrine
 *  at 14:14: in the tips); Kashikojima and Ago Bay.
 *
 *  Every number here is a SEED VALUE. */
import { bothWays } from "../graph";
import type { Edge, Station } from "../types";

const c = "ise";
export const KINTETSU_NAGOYA_ISE = "Kintetsu Limited Express (Nagoya–Ise)";
export const KINTETSU_OSAKA_ISE = "Kintetsu Limited Express (Osaka–Ise)";
export const KINTETSU_KYOTO_YAGI = "Kintetsu Limited Express (Kyoto–Yamato-Yagi)";
export const KINTETSU_YAGI_ISE = "Kintetsu Limited Express (Yamato-Yagi–Ise)";
const KASHIHARA = "Kintetsu Kashihara Line · Express";
const KINTETSU_ISE_TOBA = "Kintetsu Line (Ise-shi–Toba)";
const KINTETSU_ISUZUGAWA_TOBA = "Kintetsu Line (Isuzugawa–Toba)";
const SANGU_FUTAMI = "JR Sangu Line (Ise-shi–Futaminoura)";
const SANGU_TOBA = "JR Sangu Line (Futaminoura–Toba)";
const NAIKU_BUS = "Mie Kotsu bus 51 or 55 (Ise-shi–Naiku)";
const GEKU_NAIKU_BUS = "Mie Kotsu bus 51 or 55 (Geku–Naiku)";
const ISUZUGAWA_BUS = "Mie Kotsu bus (Isuzugawa–Naiku)";
const MUSEUM_BUS = "Mie Kotsu bus 51 (Ise-shi–Chokokan)";
const GEKU_MUSEUM_BUS = "Mie Kotsu bus 51 (Geku–Chokokan)";
const MUSEUM_NAIKU_BUS = "Mie Kotsu bus 51 (Chokokan–Naiku)";

export const stations: Station[] = [
  { id: "kintetsu-nagoya", name: "Kintetsu-Nagoya", nameJa: "近鉄名古屋", cityId: "nagoya", lat: 35.1698, lon: 136.8837, lines: [KINTETSU_NAGOYA_ISE] },
  // In Kashihara, only a change: no city of Bento's.
  { id: "yamato-yagi", name: "Yamato-Yagi", nameJa: "大和八木", cityId: null, lat: 34.5128, lon: 135.7927, lines: [KINTETSU_KYOTO_YAGI, KINTETSU_YAGI_ISE, KASHIHARA] },
  { id: "ise-shi", name: "Ise-shi", nameJa: "伊勢市", cityId: c, lat: 34.4911, lon: 136.7098, lines: [KINTETSU_NAGOYA_ISE, KINTETSU_OSAKA_ISE, KINTETSU_YAGI_ISE, KINTETSU_ISE_TOBA, SANGU_FUTAMI, NAIKU_BUS, MUSEUM_BUS] },
  { id: "isuzugawa", name: "Isuzugawa", nameJa: "五十鈴川", cityId: c, lat: 34.4766, lon: 136.7275, lines: [KINTETSU_ISUZUGAWA_TOBA, ISUZUGAWA_BUS] },
  { id: "futaminoura", name: "Futaminoura", nameJa: "二見浦", cityId: c, lat: 34.5040, lon: 136.7771, lines: [SANGU_FUTAMI, SANGU_TOBA] },
  // In Toba, the next town; its two sights are filed under Ise.
  { id: "toba", name: "Toba", nameJa: "鳥羽", cityId: c, lat: 34.4865, lon: 136.8427, lines: [KINTETSU_ISE_TOBA, KINTETSU_ISUZUGAWA_TOBA, SANGU_TOBA] },
  { id: "geku-mae", name: "Geku-mae (bus)", nameJa: "外宮前", cityId: c, lat: 34.4876, lon: 136.7071, lines: [GEKU_NAIKU_BUS, GEKU_MUSEUM_BUS] },
  { id: "naiku-mae", name: "Naiku-mae (bus)", nameJa: "内宮前", cityId: c, lat: 34.4598, lon: 136.7222, lines: [NAIKU_BUS, GEKU_NAIKU_BUS, ISUZUGAWA_BUS, MUSEUM_NAIKU_BUS] },
  { id: "chokokan-mae", name: "Jingu Chokokan-mae (bus)", nameJa: "神宮徴古館前", cityId: c, lat: 34.4847, lon: 136.7254, lines: [MUSEUM_BUS, GEKU_MUSEUM_BUS, MUSEUM_NAIKU_BUS] },
];

const SEATS = "All seats are reserved; the fare includes the seat. Kintetsu isn't JR, so a JR pass doesn't cover it.";
const kintetsu = (from: string, to: string, line: string, km: number, minutes: number, stops: number, fareJpy: number, note?: string): Edge =>
  ({ from, to, line, mode: "rail", operator: "kintetsu", km, minutes, stops, fareJpy, ...(note ? { note } : {}) });
const bus = (from: string, to: string, line: string, km: number, minutes: number, stops: number, fareJpy: number): Edge =>
  ({ from, to, line, mode: "bus", operator: "mie-kotsu", km, minutes, stops, fareJpy });

const FROM_NAGOYA = `${SEATS} With one, JR's Rapid Mie runs from Nagoya to Ise-shi in 95 to 111 minutes: ¥2,040, or ¥520 on top of the nationwide pass.`;
const BY_JR = "JR's train takes 18 minutes and costs ¥240.";

export const edges: Edge[] = [
  // ---- To Ise
  ...bothWays({ from: "nagoya", to: "kintetsu-nagoya", line: "walk", mode: "walk", km: 0.3, minutes: 5 }),
  kintetsu("kintetsu-nagoya", "ise-shi", KINTETSU_NAGOYA_ISE, 106.5, 83, 6, 3080, FROM_NAGOYA),
  kintetsu("ise-shi", "kintetsu-nagoya", KINTETSU_NAGOYA_ISE, 106.5, 81, 6, 3080, FROM_NAGOYA),
  ...bothWays(kintetsu("namba", "ise-shi", KINTETSU_OSAKA_ISE, 136.6, 104, 8, 3510, SEATS)),
  ...bothWays(kintetsu("kyoto", "yamato-yagi", KINTETSU_KYOTO_YAGI, 55.1, 49, 3, 1990, SEATS)),
  kintetsu("yamato-yagi", "ise-shi", KINTETSU_YAGI_ISE, 101.8, 73, 4, 3080, SEATS),
  kintetsu("ise-shi", "yamato-yagi", KINTETSU_YAGI_ISE, 101.8, 72, 4, 3080, SEATS),
  // From Nara: the fare by distance, with the Nara Line's.
  ...bothWays({ from: "yamato-saidaiji", to: "yamato-yagi", line: KASHIHARA, mode: "rail", operator: "kintetsu", km: 20.5, minutes: 22, stops: 4 }),
  // ---- On to Futami and Toba
  kintetsu("ise-shi", "toba", KINTETSU_ISE_TOBA, 13.8, 17, 6, 390, BY_JR),
  kintetsu("toba", "ise-shi", KINTETSU_ISE_TOBA, 13.8, 16, 6, 390, BY_JR),
  kintetsu("isuzugawa", "toba", KINTETSU_ISUZUGAWA_TOBA, 11.3, 12, 4, 360),
  kintetsu("toba", "isuzugawa", KINTETSU_ISUZUGAWA_TOBA, 11.3, 11, 4, 360),
  { from: "ise-shi", to: "futaminoura", line: SANGU_FUTAMI, mode: "rail", operator: "jr-central", km: 6.4, minutes: 8, stops: 2, fareJpy: 210 },
  { from: "futaminoura", to: "ise-shi", line: SANGU_FUTAMI, mode: "rail", operator: "jr-central", km: 6.4, minutes: 6, stops: 2, fareJpy: 210 },
  ...bothWays({ from: "futaminoura", to: "toba", line: SANGU_TOBA, mode: "rail", operator: "jr-central", km: 7.7, minutes: 10, stops: 2, fareJpy: 210 }),
  // ---- Between the shrines
  ...bothWays({ from: "ise-shi", to: "geku-mae", line: "walk", mode: "walk", km: 0.6, minutes: 7 }),
  bus("ise-shi", "naiku-mae", NAIKU_BUS, 6.5, 20, 15, 550),
  bus("naiku-mae", "ise-shi", NAIKU_BUS, 6.5, 21, 12, 550),
  bus("geku-mae", "naiku-mae", GEKU_NAIKU_BUS, 6.0, 17, 11, 550),
  bus("naiku-mae", "geku-mae", GEKU_NAIKU_BUS, 6.0, 24, 13, 550),
  bus("isuzugawa", "naiku-mae", ISUZUGAWA_BUS, 2.6, 9, 4, 310),
  bus("naiku-mae", "isuzugawa", ISUZUGAWA_BUS, 2.6, 6, 4, 310),
  bus("ise-shi", "chokokan-mae", MUSEUM_BUS, 3.0, 10, 6, 270),
  bus("chokokan-mae", "ise-shi", MUSEUM_BUS, 3.0, 11, 6, 270),
  bus("geku-mae", "chokokan-mae", GEKU_MUSEUM_BUS, 2.6, 7, 4, 270),
  bus("chokokan-mae", "geku-mae", GEKU_MUSEUM_BUS, 2.6, 14, 7, 270),
  ...bothWays(bus("chokokan-mae", "naiku-mae", MUSEUM_NAIKU_BUS, 3.5, 10, 6, 350)),
];
