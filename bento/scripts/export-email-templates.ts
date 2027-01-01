/** Writes the two emails Supabase sends to supabase/templates/, ready to
 *  paste into Authentication → Emails. With a folder as its argument it also
 *  writes the welcome and the two trip reminders there, to look at (the
 *  reminders for a made-up trip: nothing is read or sent).
 *
 *    npx tsx scripts/export-email-templates.ts [preview folder] */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { confirmTemplate, resetTemplate, welcomeEmail } from "../src/lib/email/emails";
import { reminderEmail, type ReminderFacts } from "../src/lib/email/trip-reminder";
import { copy } from "../src/copy";

mkdirSync("supabase/templates", { recursive: true });
writeFileSync("supabase/templates/confirm-sign-up.html", confirmTemplate());
writeFileSync("supabase/templates/reset-password.html", resetTemplate());

const preview = process.argv[2];
if (preview) {
  const welcome = welcomeEmail("https://bentoman.app");
  mkdirSync(preview, { recursive: true });
  writeFileSync(join(preview, "welcome.html"), welcome.html);
  writeFileSync(join(preview, "welcome.txt"), welcome.text);
}

/** A made-up trip, in the shapes the trip page works out, for the previews. */
const SAMPLE: ReminderFacts = {
  tripId: "00000000-0000-4000-8000-000000000000",
  title: "Spring in Kansai",
  start: "2027-03-08",
  daysToGo: 7,
  day: {
    date: "2027-03-08", number: 1, city: "Kyoto", mainSights: false,
    entries: [
      { kind: "booking", time: "09:40", end: null, title: "JL 123 Tokyo to Osaka", type: "flight", part: "ends" },
      { kind: "stop", time: "13:30", end: "15:00", name: "Kiyomizu-dera", durationMin: 90, getThere: "Keihan Main Line to Kiyomizu-Gojo, then walk", getThereMin: 35, station: null, stationWalkMin: null, hours: null, crowdNote: null, tip: null, why: null, unchecked: false, clashesWith: [], problems: [] },
      { kind: "stop", time: "15:20", end: "16:20", name: "Sannenzaka and Ninenzaka", durationMin: 60, getThere: "Walk · about 8 min", getThereMin: 8, station: null, stationWalkMin: null, hours: null, crowdNote: null, tip: null, why: null, unchecked: false, clashesWith: [], problems: [] },
      { kind: "booking", time: null, end: null, title: "Hotel near Kyoto Station", type: "accommodation", part: "starts" },
    ],
  },
  toBook: [
    "You have nowhere to sleep on the night of 10 March. Your Kyoto hotel runs through the 9th and the next booking starts on the 11th.",
    "Nijo Castle's Ninomaru Palace needs a ticket on 10 March, and there isn't one yet.",
  ],
  bookingsChecked: "all",
  setAside: 0,
  moved: [],
  passes: ["Kansai Area Pass (3 days): Pays for itself on 9–11 Mar"],
  closed: [{ date: "2027-03-10", name: "Kyoto Railway Museum", parts: null }],
  beforeYouFly: (["visa", "forms", "data"] as const).map((s) => copy.trips.arrival.steps[s].title),
  whenYouLand: [copy.trips.arrival.steps.ic.title, copy.trips.arrival.steps.cash.title, copy.trips.arrival.hotelIn("Kyoto")],
};

if (preview) {
  const stop = "https://bentoman.app/reminders/stop?t=preview";
  // The usual two, then the cases where less could be said: the bookings
  // couldn't be checked, everything is booked, day one has no plan.
  const cases: [string, "week" | "eve", ReminderFacts][] = [
    ["week", "week", SAMPLE],
    ["eve", "eve", { ...SAMPLE, daysToGo: 1 }],
    ["week-unchecked", "week", { ...SAMPLE, bookingsChecked: "no", toBook: [] }],
    ["week-all-booked", "week", { ...SAMPLE, toBook: [], passes: [], closed: [], beforeYouFly: [] }],
    ["eve-no-plan", "eve", { ...SAMPLE, daysToGo: 1, day: null }],
  ];
  for (const [file, kind, facts] of cases) {
    const email = reminderEmail("https://bentoman.app", kind, facts, stop);
    writeFileSync(join(preview, `trip-reminder-${file}.html`), email.html);
    writeFileSync(join(preview, `trip-reminder-${file}.txt`), `Subject: ${email.subject}\n\n${email.text}`);
  }
}
