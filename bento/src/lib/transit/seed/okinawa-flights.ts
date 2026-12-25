/** The flights to Okinawa and between its main islands, hand-seeded: the
 *  only practical way there (the flights decision). No stations of its own:
 *  it joins the airports of the Sapporo, Tokyo, Osaka, Fukuoka, Naha,
 *  Ishigaki and Miyakojima networks, so tests that build a graph without one of those
 *  leave this file out too.
 *
 *  Sources, read 25 December 2026:
 *  - Times: Ekitan's route timetables for every airline (ekitan.com/
 *    timetable/airplane/domestic/section/all/, valid 1 December 2026 to 31
 *    January 2027, the day shown 25 December), checked against ANA's
 *    winter timetable PDF. The longest scheduled time each way; one way is
 *    much slower than the other for the wind. Flights that day each way:
 *    Haneda–Naha 40, Fukuoka–Naha 24, Naha–Ishigaki 16, Naha–Miyako 14,
 *    Kansai–Naha 7, Haneda–Ishigaki 4, Haneda–Miyako 3, Kansai–Ishigaki 3,
 *    Miyako–Ishigaki 3, Kansai–Miyako 1 (shown on three January dates too).
 *  - Fares: typical one-way economy fares bought weeks ahead, so always
 *    estimates (the flights decision): about half the middle one of ANA's
 *    lowest return fares for January to May 2027 (ana.co.jp/ja-jp/
 *    flights-from-…): Haneda–Naha ¥21,352–26,280, Osaka–Naha
 *    ¥19,552–24,950, Fukuoka–Naha ¥19,444–26,990, Naha–Ishigaki
 *    ¥12,360–13,020, Naha–Miyako ¥10,864–12,360, Haneda–Ishigaki
 *    ¥24,256–33,170, Haneda–Miyako ¥29,965–35,040, Osaka–Ishigaki
 *    ¥24,704–32,250, Osaka–Miyako ¥29,610–31,700. Miyako–Ishigaki is JAL's
 *    lowest one way (from ¥12,870 in October 2026, over ¥18,000 in July),
 *    as a web search quoted JAL's page. In December most cost far more.
 *
 *  - New Chitose–Naha and Fukuoka–Ishigaki: one flight a day each, by
 *    Peach alone (on five dates in December and January), so there is no
 *    full-service fare to show and the ride is left unpriced. They are here
 *    because the way without them is far worse: 13 hours from Sapporo by
 *    way of Haneda, and back through Osaka from Fukuoka.
 *
 *  Not here: Haneda–Shimojishima (Skymark), since Miyako Airport is served;
 *  and Itami, Kobe and Nagoya's Centrair, airports Bento has no trains for
 *  yet. Bento never joins two flights (the flights decision), so Hokkaido
 *  to Ishigaki or Miyakojima is a very long train ride and one flight. */
import type { Edge, Station } from "../types";

export const stations: Station[] = [];

const AIRPORTS = {
  "New Chitose": "new-chitose-airport", Haneda: "haneda-t1-t2", Kansai: "kansai-airport", Fukuoka: "fukuoka-airport",
  Naha: "naha-airport", Ishigaki: "ishigaki-airport", Miyako: "miyako-airport",
} as const;
type Airport = keyof typeof AIRPORTS;

/** [from, to, minutes there, minutes back, one-way fare]; no fare: only a
 *  low-cost airline flies it. */
const ROUTES: [Airport, Airport, number, number, number?][] = [
  ["Haneda", "Naha", 190, 140, 12000],
  ["Kansai", "Naha", 150, 120, 10500],
  ["Fukuoka", "Naha", 120, 110, 11000],
  ["Haneda", "Ishigaki", 215, 155, 14500],
  ["Kansai", "Ishigaki", 175, 130, 14500],
  ["Haneda", "Miyako", 205, 145, 17000],
  ["Kansai", "Miyako", 165, 120, 15500],
  ["Naha", "Ishigaki", 65, 65, 6500],
  ["Naha", "Miyako", 60, 60, 6500],
  ["Miyako", "Ishigaki", 35, 35, 13000],
  ["New Chitose", "Naha", 250, 190],
  ["Fukuoka", "Ishigaki", 150, 120],
];

/** Routes with only a few flights: the time of day can't be chosen freely. */
const FEW: Record<string, string> = {
  "Haneda–Ishigaki": "About four a day.",
  "Kansai–Ishigaki": "About three a day.",
  "Haneda–Miyako": "About three a day.",
  "Kansai–Miyako": "About one a day.",
  "Miyako–Ishigaki": "About three a day.",
};

const flight = (from: Airport, to: Airport, minutes: number, fareJpy?: number, few?: string): Edge => ({
  from: AIRPORTS[from], to: AIRPORTS[to], line: `Flight · ${from}–${to}`, mode: "flight", operator: "air", minutes, stops: 1, ...(fareJpy == null ? {} : { fareJpy }),
  note: fareJpy == null
    ? "Only Peach flies this, about once a day. Bento has no fare for it: check with Peach."
    : `${few ? `${few} ` : ""}A typical fare: it changes with the date and the airline.`,
});

export const edges: Edge[] = ROUTES.flatMap(([a, b, there, back, fare]) => [
  flight(a, b, there, fare, FEW[`${a}–${b}`]),
  flight(b, a, back, fare, FEW[`${a}–${b}`]),
]);
