/** The flights to Okinawa and between its main islands, hand-seeded: the
 *  only practical way there (the flights decision). No stations of its own:
 *  it joins the airports of the Sapporo, Tokyo, Osaka, Fukuoka, Naha,
 *  Ishigaki and Miyakojima networks, so tests that build a graph without
 *  one of those leave this file out too.
 *
 *  Sources, read 25 December 2026:
 *  - Times: Ekitan's route timetables for every airline (ekitan.com/
 *    timetable/airplane/domestic/section/all/, valid 1 December 2026 to 31
 *    January 2027, the day shown 25 December), checked against ANA's
 *    winter timetable PDF. The longest scheduled time each way; one way is
 *    much slower than the other for the wind. Flights that day each way,
 *    codeshares counted once: Haneda–Naha 37, Fukuoka–Naha 23,
 *    Naha–Ishigaki 14, Naha–Miyako 14, Kansai–Naha 7, Haneda–Ishigaki 4,
 *    Haneda–Miyako 3, Kansai–Ishigaki 3, Miyako–Ishigaki 3, Kansai–Miyako 1
 *    (JTA, the same time on five January dates too). Nothing read says
 *    Kansai–Miyako runs all year: recheck when the summer timetable is out.
 *  - Fares: typical one-way economy fares bought weeks ahead, so always
 *    estimates (the flights decision): about half the middle one of ANA's
 *    lowest return fares for January to May 2027 (ana.co.jp/ja-jp/
 *    flights-from-…): Haneda–Naha ¥21,352–26,280, Osaka–Naha
 *    ¥19,552–24,950, Fukuoka–Naha ¥19,444–26,990, Naha–Ishigaki
 *    ¥12,360–13,020, Naha–Miyako ¥10,864–12,360, Haneda–Ishigaki
 *    ¥24,256–33,170, Haneda–Miyako ¥29,965–35,040, Osaka–Ishigaki
 *    ¥24,704–32,250, Osaka–Miyako ¥29,610–31,700. Miyako–Ishigaki is JAL's
 *    lowest one way (from ¥12,870 in October 2026, over ¥18,000 in July),
 *    as a web search quoted JAL's page. Naha–Miyako is a little over half
 *    its middle return (¥6,000): JAL's lowest one way is ¥6,840. ANA flies
 *    from Osaka mostly out of Itami, not Kansai. These are each month's
 *    lowest, so they lean low; in December most cost far more.
 *
 *  - New Chitose–Naha and Fukuoka–Ishigaki: one flight a day each, by
 *    Peach alone (on five dates in December and January, always at the
 *    same time), so there is no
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

/** Routes with only a few flights: the time of day can't be chosen freely.
 *  One a day says when, each way: Bento's plan doesn't follow it yet. */
const FEW: Record<string, string> = {
  "Haneda–Ishigaki": "About four a day.",
  "Ishigaki–Haneda": "About four a day.",
  "Kansai–Ishigaki": "About three a day.",
  "Ishigaki–Kansai": "About three a day.",
  "Haneda–Miyako": "About three a day.",
  "Miyako–Haneda": "About three a day.",
  "Miyako–Ishigaki": "About three a day.",
  "Ishigaki–Miyako": "About three a day.",
  "Kansai–Miyako": only("7:40"),
  "Miyako–Kansai": only("19:45"),
  "New Chitose–Naha": only("11:30"),
  "Naha–New Chitose": only("12:15"),
  "Fukuoka–Ishigaki": only("12:00"),
  "Ishigaki–Fukuoka": only("15:20"),
};

function only(at: string): string {
  return `One a day, at ${at} on the December 2026 to January 2027 timetable: plan the day around it, and check it runs on your date.`;
}

const flight = (from: Airport, to: Airport, minutes: number, fareJpy?: number): Edge => {
  const few = FEW[`${from}–${to}`];
  return {
    from: AIRPORTS[from], to: AIRPORTS[to], line: `Flight · ${from}–${to}`, mode: "flight", operator: "air", minutes, stops: 1, ...(fareJpy == null ? {} : { fareJpy }),
    note: `${few ? `${few} ` : ""}${fareJpy == null ? "Only Peach flies it, and Bento has no fare for it: check with Peach." : "A typical fare: it changes with the date and the airline."}`,
  };
};

export const edges: Edge[] = ROUTES.flatMap(([a, b, there, back, fare]) => [flight(a, b, there, fare), flight(b, a, back, fare)]);
