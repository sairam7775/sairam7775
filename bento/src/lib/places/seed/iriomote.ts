import { draft, type PlaceSeed } from "./types";

const c = "iriomote";

/** Iriomote's drafted places, read on 25 December 2026 from the pages their
 *  comments name: the two sights a day trip by ferry from Ishigaki can reach
 *  by bus or on foot. Stays at stub coverage until flights reach Ishigaki.
 *  Positions from OpenStreetMap. The north (Uehara) isn't here: rough seas
 *  often cancel its boats in winter. The two never share a day (`conflicts`):
 *  four buses a day reach Yubu, and the 15:00 cruise, the only one after it,
 *  doesn't sail on every date. */
export const iriomote: PlaceSeed[] = [
  // ¥2,000 with the return cart, ¥700 on foot; 09:15–16:30, last entry 15:45
  // (so no visit under 45 minutes); open all year, storms aside
  // (yubujima.com). High tides open it late on the 2027 dates below (its
  // notice of 14 September 2026; a guide only). Some of the notice's dates
  // and weekdays disagree (25 May, 17 and 29 August): both days are kept. On
  // 5 September the carts stop from 09:30 to 11:00: opens 11:00 here.
  draft({ id: "iri-yubu-island", city: c, name: "Yubu Island by buffalo cart", nameJa: "由布島", category: "garden", lat: 24.3431, lon: 123.9335,
    station: "yubu-buffalo-bus", walk: 1, tags: ["nature"], energy: 0.2, crowd: 0.5, discovery: 0.2, signature: 0.9, physical: 0.1,
    taste: 45, typical: 90, full: 150, opens: "09:15", closes: "16:30",
    datedHours: ([
      ["2027-02-23", "09:30"], ["2027-02-24", "09:45"], ["2027-03-11", "09:30"], ["2027-03-12", "09:45"], ["2027-03-13", "09:30"],
      ["2027-03-25", "09:45"], ["2027-03-26", "09:45"], ["2027-04-09", "09:30"], ["2027-04-10", "09:45"], ["2027-04-11", "10:15"],
      ["2027-04-24", "09:30"], ["2027-04-25", "09:30"], ["2027-05-08", "09:30"], ["2027-05-09", "09:45"], ["2027-05-10", "10:30"],
      ["2027-05-11", "11:00"], ["2027-05-23", "09:30"], ["2027-05-24", "09:30"], ["2027-05-25", "09:30"], ["2027-05-26", "09:30"],
      ["2027-06-06", "09:30"], ["2027-06-07", "10:15"], ["2027-06-08", "11:00"], ["2027-06-09", "11:45"], ["2027-06-10", "12:15"],
      ["2027-06-21", "09:30"], ["2027-06-22", "10:00"], ["2027-06-23", "10:30"], ["2027-06-24", "10:30"], ["2027-07-05", "09:45"],
      ["2027-07-06", "10:30"], ["2027-07-07", "11:15"], ["2027-07-08", "11:45"], ["2027-07-09", "12:15"], ["2027-07-20", "09:45"],
      ["2027-07-21", "10:15"], ["2027-07-22", "10:45"], ["2027-07-23", "11:00"], ["2027-07-24", "11:15"], ["2027-08-03", "09:45"],
      ["2027-08-04", "10:30"], ["2027-08-05", "11:15"], ["2027-08-06", "11:45"], ["2027-08-07", "11:45"], ["2027-08-17", "11:00"],
      ["2027-08-18", "09:30"], ["2027-08-19", "10:00"], ["2027-08-20", "10:30"], ["2027-08-21", "10:45"], ["2027-08-22", "11:00"],
      ["2027-08-23", "11:00"], ["2027-08-28", "09:30"], ["2027-08-29", "09:30"], ["2027-09-01", "09:30"], ["2027-09-02", "10:20"],
      ["2027-09-03", "10:45"], ["2027-09-04", "11:15"], ["2027-09-05", "11:00"], ["2027-09-17", "09:30"], ["2027-09-18", "09:45"],
      ["2027-09-19", "10:15"], ["2027-09-20", "10:00"], ["2027-10-01", "09:45"], ["2027-10-02", "10:00"], ["2027-10-03", "10:00"],
    ] as const).map(([date, opens]) => ({ date, opens, closes: "16:30" })),
    crowdNote: "Tour groups through the middle of the day.",
    tip: "¥2,000 with the return cart ride, or ¥700 if you walk across. A water buffalo pulls you over the shallow sea to a small island garden. Buy tickets on the Iriomote side at least 10 minutes before a cart; the last one out is at 15:45. Only four buses a day come here and they don't wait for the ferries: on a day trip take the 10:00 from Ohara Port and the 14:04 back (winter timetable). The next one back is too late for the last boat. High tides delay opening on some mornings from February to October, and storms close it: check its website.",
    cost: 2000, pairs: [], conflicts: ["iri-nakama-cruise"], sources: ["yubujima.com", "iriomote.com/assets/pdf/bus-schedule202610.pdf"] }),

  // The Mangrove Course: ¥3,500, 50–60 minutes, usually 10:00, 11:25 and
  // 15:00; the longer course is suspended (iriomote.com/cruise/). Stored
  // 10:00–16:00 with every visit an hour, so one starts by 15:00. Its
  // three-month schedule drops the 15:00 on 17 days in January and February
  // 2027. The ticket shop is 30 seconds from the ferry terminal.
  draft({ id: "iri-nakama-cruise", city: c, name: "Nakama River mangrove cruise", nameJa: "仲間川マングローブクルーズ", category: "nature", shelter: "partly", lat: 24.27184, lon: 123.8828,
    station: "ohara-port", walk: 1, tags: ["nature"], energy: 0.1, crowd: 0.4, discovery: 0.3, signature: 0.8, physical: 0.0,
    taste: 60, typical: 60, full: 60, opens: "10:00", closes: "16:00",
    crowdNote: "The operator says afternoon sailings are the quieter ones.",
    tip: "¥3,500. About an hour by boat through one of Japan's largest mangrove forests, from beside Ohara's ferry terminal. It usually sails at 10:00, 11:25 and 15:00, but tides and wind change or cancel sailings, and some days have no 15:00: check the operator's schedule for your date first. No toilet on board. If the 15:00 runs, it can follow Yubu Island: take the 14:04 bus back from there.",
    cost: 3500, pairs: [], conflicts: ["iri-yubu-island"], sources: ["iriomote.com/cruise/", "iriomote.com/cruise/schedule/"] }),
];
