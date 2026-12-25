/** Miyakojima, hand-seeded: Miyako Kyoei Bus lines 2, 4, 5 and 9 and
 *  Yachiyo Bus's Ikema line.
 *
 *  Sources, read 25 December 2026: both operators' stops, times and fares
 *  in Okinawa's open transport data (OTTOP, CC BY 4.0, credited on /about;
 *  Kyoei's feed runs to 27 March 2027, Yachiyo's to 31 December 2026 and is
 *  extended yearly), checked against Kyoei's timetable, its fare sheets
 *  (lines 1, 3 and 4 from 26 October 2025; line 9's timetable from 25
 *  October 2026, which prices only Shimojishima rides) and Yachiyo's route
 *  page. Line 5's fares are the feed's: its newest saved sheet is of 2021. Minutes: the slowest bus each way. Stops: the most on any run. Km:
 *  added up between stops along the run. Each pair is its own line name (as
 *  Ishigaki's), so no ride is priced as two tickets.
 *
 *  Left out, because a visitor can't count on getting back: Narikawa (for
 *  Sunayama Beach), with two buses a day; line 9's stops for Maehama and
 *  Toguchi beaches, whose buses are delayed or cancelled with their
 *  flights; Kurima Island, with two buses about five hours apart. */
import type { Edge, Station } from "../types";

const AIRPORT = "Miyako Kyoei Bus (2, 4, 5) (city–Miyako Airport)";
const UENO = "Miyako Kyoei Bus · Shinzato Line (5) (city–German Village)";
const UENO_AIRPORT = "Miyako Kyoei Bus · Shinzato Line (5) (Miyako Airport–German Village)";
const SHIMOJI = "Miyako Kyoei Bus (9) (Shimojishima Airport–city)";
const AIRPORTS = "Miyako Kyoei Bus (9) (Shimojishima Airport–Miyako Airport)";
const IKEMA_CK = "Yachiyo Bus · Ikema Line (city–Chugakko-mae)";
const IKEMA_K = "Yachiyo Bus · Ikema Line (city–Karimata)";

export const stations: Station[] = [
  { id: "ichiba-dori", name: "Ichiba-dori (Miyakojima city centre)", nameJa: "市場通り", cityId: "miyakojima", lat: 24.8047, lon: 125.2795, lines: [AIRPORT, UENO, SHIMOJI] },
  { id: "miyako-airport", name: "Miyako Airport", nameJa: "宮古空港", cityId: "miyakojima", lat: 24.7796, lon: 125.2981, lines: [AIRPORT, UENO_AIRPORT, AIRPORTS] },
  { id: "shimojishima-airport", name: "Miyako Shimojishima Airport", nameJa: "みやこ下地島空港", cityId: "miyakojima", lat: 24.8301, lon: 125.149, lines: [SHIMOJI, AIRPORTS] },
  { id: "ueno-german-village", name: "Ueno German Village", nameJa: "うえのドイツ村", cityId: "miyakojima", lat: 24.7203, lon: 125.3219, lines: [UENO, UENO_AIRPORT] },
  { id: "kita-sho-mae", name: "Kita-sho-mae", nameJa: "北小前", cityId: "miyakojima", lat: 24.8055, lon: 125.2815, lines: [IKEMA_CK, IKEMA_K] },
  { id: "chugakko-mae", name: "Chugakko-mae (Karimata)", nameJa: "中学校前", cityId: "miyakojima", lat: 24.8868, lon: 125.28, lines: [IKEMA_CK] },
  { id: "karimata", name: "Karimata", nameJa: "狩俣", cityId: "miyakojima", lat: 24.894, lon: 125.277, lines: [IKEMA_K] },
];

/** One pair: `there` minutes from `from`, `back` the other way; `stops` is
 *  the arrivals on the way, the destination included. */
const pair = (from: string, to: string, line: string, operator: string, km: number, there: number, back: number, fareJpy: number, stops: number, note: string): Edge[] => [
  { from, to, line, mode: "bus", operator, km, minutes: there, stops, fareJpy, note },
  { from: to, to: from, line, mode: "bus", operator, km, minutes: back, stops, fareJpy, note },
];

const TO_UENO = "Five a day from the city, 8:54 to 17:44; the last back leaves the German Village at 18:28.";
const FLIGHTS = "Runs only with its flights, a few times a day: a late flight delays it and a cancelled one cancels it. The last leaves Shimojishima Airport at 17:00, the city at 15:38 and Miyako Airport at 15:23, on the timetable to 27 March 2027. The first run each way is on Wednesdays and Saturdays only. Check it, or take a taxi.";
const IKEMA = "Seven a day at weekends and holidays, eight on weekdays, up to two hours apart in the daytime. The last back in the afternoon passes Karimata at 16:08, with an 18:08 on weekdays only, and then the 19:48.";

export const edges: Edge[] = [
  ...pair("ichiba-dori", "miyako-airport", AIRPORT, "miyako-kyoei-bus", 5.3, 18, 18, 240, 11, "The last leaves the city at 17:44 and the airport at 18:43. A taxi is the sure way for other flights."),
  ...pair("ichiba-dori", "ueno-german-village", UENO, "miyako-kyoei-bus", 17.7, 44, 43, 430, 30, TO_UENO),
  ...pair("miyako-airport", "ueno-german-village", UENO_AIRPORT, "miyako-kyoei-bus", 12.3, 26, 26, 300, 19, TO_UENO),
  ...pair("shimojishima-airport", "ichiba-dori", SHIMOJI, "miyako-kyoei-bus", 14.5, 28, 28, 600, 13, FLIGHTS),
  ...pair("shimojishima-airport", "miyako-airport", AIRPORTS, "miyako-kyoei-bus", 19.6, 43, 43, 700, 24, FLIGHTS),
  ...pair("kita-sho-mae", "chugakko-mae", IKEMA_CK, "yachiyo-bus", 11.7, 31, 31, 360, 11, IKEMA),
  ...pair("kita-sho-mae", "karimata", IKEMA_K, "yachiyo-bus", 12.5, 33, 33, 380, 12, IKEMA),
  // No Chugakko-mae – Karimata edge, though the bus takes 2 minutes: the next
  // one is up to two hours later, so a plan that hopped between the two
  // would miss the last bus back.
  // 323 m on foot between the two companies' stops (OpenStreetMap routing).
  { from: "ichiba-dori", to: "kita-sho-mae", line: "walk", mode: "walk", km: 0.3, minutes: 5 },
  { from: "kita-sho-mae", to: "ichiba-dori", line: "walk", mode: "walk", km: 0.3, minutes: 5 },
];
