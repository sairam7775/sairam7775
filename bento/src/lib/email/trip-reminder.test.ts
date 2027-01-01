import { describe, expect, it } from "vitest";
import { copy } from "@/copy";
import type { PlaceInput } from "@/lib/engine/types";
import type { DocDay } from "@/lib/trips/plan-document";
import type { PassesView, PassRowOf } from "@/lib/trips/passes-view";
import type { Gap } from "@/lib/vault/gaps";
import { reminderEmail, reminderFacts, type ReminderFacts } from "./trip-reminder";

const SITE = "https://bentoman.app";
const STOP = `${SITE}/reminders/stop?t=token-abc`;
const TRIP = "11111111-1111-4111-8111-111111111111";
const r = copy.emails.reminders;

const day1: DocDay = {
  date: "2027-03-08",
  number: 1,
  city: "Kyoto",
  mainSights: false,
  entries: [
    { kind: "booking", time: "09:40", end: null, title: "JL 123 to Osaka", type: "flight", part: "ends" },
    { kind: "lunch", time: "12:00", end: "13:00", durationMin: 60 },
    { kind: "stop", time: "14:00", end: "15:30", name: "Kiyomizu-dera", durationMin: 90, getThere: "Keihan to Kiyomizu-Gojo", getThereMin: 12, station: null, stationWalkMin: null, hours: null, crowdNote: null, tip: null, why: null, unchecked: false, clashesWith: [], problems: [] },
    { kind: "booking", time: null, end: null, title: "Hotel Kyoto", type: "accommodation", part: "starts" },
  ],
};

const gap = (title: string, key = title, extra: Partial<Gap> = {}): Gap => ({ key, severity: "blocking", title, detail: "", date: null, bookingType: null, actions: [], ...extra });
const pass = (verdict: PassRowOf["verdict"], name: string, verdictLine: string): PassRowOf => ({
  kind: "pass", id: name, family: name, name, nameJa: "", days: 7, verdict, verdictLine, arithmetic: "", window: { from: "2027-03-08", to: "2027-03-14" },
  windowLabel: "8–14 Mar", notChecked: [], whereToCheck: null, stale: null, source: "", checkedOn: "2026-12-01", checkedLabel: "1 Dec 2026", eligibility: "",
});

const full: ReminderFacts = {
  tripId: TRIP,
  title: "Spring in Kansai",
  start: "2027-03-08",
  daysToGo: 7,
  day: day1,
  toBook: ["You have nowhere to sleep on the night of 9 March.", "Nijo Castle needs a ticket."],
  bookingsChecked: "all",
  setAside: 0,
  moved: [],
  passes: ["Kansai Area Pass: Pays for itself on 8–12 Mar"],
  closed: [{ date: "2027-03-08", name: "Kyoto Railway Museum", parts: null }, { date: "2027-03-10", name: "Nijo Castle", parts: ["Ninomaru Palace"] }],
  beforeYouFly: ["Check whether you need a visa"],
  whenYouLand: ["Get an IC card"],
};

const links = (html: string) => [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, "&"));

describe("the week-before reminder", () => {
  const email = reminderEmail(SITE, "week", full, STOP);

  it("names the trip and the days left, and links to it", () => {
    expect(email.subject).toBe(r.week.subject("Spring in Kansai", 7));
    expect(email.html).toContain(`href="${SITE}/trips/${TRIP}"`);
    expect(email.text).toContain(`${SITE}/trips/${TRIP}`);
  });

  it("lists what the plan still needs: bookings, passes that pay, closures, the arrival steps not ticked", () => {
    for (const line of [r.sections.toBook, ...full.toBook, r.sections.passes, full.passes[0], r.sections.closed, r.sections.beforeYouFly, "Check whether you need a visa"]) {
      expect(email.text).toContain(line);
    }
    expect(email.text).toContain(r.closedOn("Kyoto Railway Museum", "Mon 8 Mar"));
    expect(email.text).toContain(r.partsShut(["Ninomaru Palace"], "Nijo Castle", "Wed 10 Mar"));
    // Landing steps belong to the day before.
    expect(email.text).not.toContain(r.sections.whenYouLand);
  });

  it("shows the first day as planned, with its bookings and without the lunch break", () => {
    expect(email.text).toContain(r.sections.day("Mon 8 Mar", "Kyoto"));
    expect(email.text).toContain("09:40");
    expect(email.text).toContain("JL 123 to Osaka");
    expect(email.text).toContain(r.bookingNote(copy.bookings.kinds.flight, copy.bookings.ends));
    expect(email.text).toContain("14:00");
    expect(email.text).toContain("Kiyomizu-dera");
    expect(email.text).toContain(copy.print.getThere("Keihan to Kiyomizu-Gojo"));
    expect(email.text).toContain(r.bookingNote(copy.bookings.kinds.accommodation, copy.bookings.checkIn));
    expect(email.text).not.toContain(copy.day.lunch);
  });

  it("has the stop link, which turns off reminders only, in the email and its plain text", () => {
    expect(email.html).toContain(`href="${STOP.replace(/&/g, "&amp;")}"`);
    expect(email.html).toContain(r.stop);
    expect(email.text).toContain(`${r.stop}: ${STOP}`);
  });

  it("promotes nothing: every link is Bento's own, the trip, privacy, the stop link or writing to Bento", () => {
    for (const href of links(email.html)) {
      expect(href === `mailto:${copy.legal.contact}` || href.startsWith(`${SITE}/`)).toBe(true);
    }
    expect(links(email.html).sort()).toEqual([`${SITE}/privacy`, `${SITE}/trips/${TRIP}`, STOP, `mailto:${copy.legal.contact}`].sort());
  });

  it("leaves out a part with nothing in it, and never says nothing is missing", () => {
    const bare = reminderEmail(SITE, "week", { ...full, toBook: [], passes: [], closed: [], beforeYouFly: [] }, STOP);
    for (const heading of [r.sections.toBook, r.sections.passes, r.sections.closed, r.sections.beforeYouFly]) expect(bare.text).not.toContain(heading);
    expect(bare.text).toContain("Kiyomizu-dera");
    expect(bare.text).not.toMatch(/nothing (is )?missing|all set|all booked/i);
  });

  it("cuts a long list short and points to the trip page for the rest", () => {
    const many = reminderEmail(SITE, "week", { ...full, toBook: Array.from({ length: 8 }, (_, i) => `Gap number ${i + 1}.`) }, STOP);
    expect(many.text).toContain("Gap number 5.");
    expect(many.text).not.toContain("Gap number 6.");
    expect(many.text).toContain(r.more(3));
  });

  it("escapes what the traveller wrote", () => {
    const sneaky = reminderEmail(SITE, "week", { ...full, title: "<b>Trip</b>", toBook: ["<img src=x> bed"] }, STOP);
    expect(sneaky.html).not.toContain("<b>Trip</b>");
    expect(sneaky.html).not.toContain("<img src=x>");
    expect(sneaky.html).toContain("&lt;b&gt;Trip&lt;/b&gt;");
  });

  it("calls a trip with no title by a plain name", () => {
    expect(reminderEmail(SITE, "week", { ...full, title: null }, STOP).subject).toBe(r.week.subject(r.untitled, 7));
  });

  it("stays well under the size Gmail cuts off, and leaves no markup in the plain text", () => {
    expect(Buffer.byteLength(email.html)).toBeLessThan(60_000);
    expect(email.text).not.toMatch(/<[a-z/]|&amp;|&#39;/i);
  });
});

describe("truthful whatever was read (the four render cases)", () => {
  const empty = { ...full, toBook: [], moved: [], passes: [], closed: [], beforeYouFly: [], whenYouLand: [] };

  it("A: bookings couldn't be read: says so and points to the trip page, never 'all booked'", () => {
    const a = reminderEmail(SITE, "week", { ...empty, bookingsChecked: "no", beforeYouFly: ["Check whether you need a visa"] }, STOP);
    expect(a.text).toContain(r.bookingsUnchecked);
    expect(a.text).not.toContain(r.bookingsCovered);
    expect(a.text).not.toContain(r.sections.toBook);
  });

  it("B: everything read and booked, nothing to sort out: says it covers them, and no 'here's what to sort out'", () => {
    const b = reminderEmail(SITE, "week", { ...empty, bookingsChecked: "all" }, STOP);
    expect(b.text).toContain(r.bookingsCovered);
    expect(b.text).not.toContain(r.week.todo);
    expect(b.text).not.toContain(r.bookingsUnchecked);
    // Read only in part: what it found, and that there may be more.
    const partly = reminderEmail(SITE, "week", { ...empty, bookingsChecked: "partly", toBook: ["Nijo Castle needs a ticket."] }, STOP);
    expect(partly.text).toContain(r.bookingsPartly);
    expect(partly.text).not.toContain(r.bookingsCovered);
    expect(reminderEmail(SITE, "week", { ...empty, bookingsChecked: "partly" }, STOP).text).not.toContain(r.bookingsCovered);
  });

  it("never calls what the traveller set aside 'covered': says nothing is left on their list instead", () => {
    const b = reminderEmail(SITE, "week", { ...empty, bookingsChecked: "all", setAside: 1 }, STOP);
    expect(b.text).not.toContain(r.bookingsCovered);
    expect(b.text).toContain(r.bookingsNothingLeft);
  });

  it("F: the day before with nothing else to say still gives day one, and promises only what it has", () => {
    const f = reminderEmail(SITE, "eve", empty, STOP);
    expect(f.text).toContain(r.eve.dayIntro);
    expect(f.text).toContain("Kiyomizu-dera");
    expect(f.text).not.toContain(r.sections.whenYouLand);
  });

  it("D: day one has no plan: neither email promises one; both say so and link to the trip", () => {
    for (const kind of ["week", "eve"] as const) {
      const d = reminderEmail(SITE, kind, { ...empty, day: null }, STOP);
      expect(d.text).not.toContain(r.eve.dayIntro);
      expect(d.text).toContain(r.noDayPlan("Mon 8 Mar"));
      expect(d.text).toContain(`${SITE}/trips/${TRIP}`);
    }
  });

  it("puts a booking whose stop moved under its own heading, never under 'still to book'", () => {
    const m = reminderEmail(SITE, "week", { ...empty, moved: ["Museum ticket is booked for Tue 9 Mar, but Kyoto Museum is now on Wed 10 Mar."] }, STOP);
    expect(m.text).toContain(r.sections.moved);
    expect(m.text).not.toContain(r.sections.toBook);
  });

  it("keeps a title's line breaks out of the subject", () => {
    expect(reminderEmail(SITE, "eve", { ...full, title: "Spring\r\nin   Kansai\n" }, STOP).subject).toBe(r.eve.subject("Spring in Kansai"));
  });

  it("marks every plain-text list line the same way", () => {
    const lines = reminderEmail(SITE, "week", full, STOP).text.split("\n").filter((l) => /^\S/.test(l) && /^(- |\d\d:\d\d)/.test(l));
    expect(lines.length).toBeGreaterThan(5);
    for (const l of lines) expect(l.startsWith("- ")).toBe(true);
  });
});

describe("the day-before reminder", () => {
  const email = reminderEmail(SITE, "eve", full, STOP);

  it("is about tomorrow: the first day, the landing steps, and closures on that day only", () => {
    expect(email.subject).toBe(r.eve.subject("Spring in Kansai"));
    expect(email.text).toContain(r.sections.day("Mon 8 Mar", "Kyoto"));
    expect(email.text).toContain(r.sections.whenYouLand);
    expect(email.text).toContain("Get an IC card");
    expect(email.text).toContain(r.closedOn("Kyoto Railway Museum", "Mon 8 Mar"));
    expect(email.text).not.toContain("Nijo Castle");
    for (const heading of [r.sections.toBook, r.sections.passes, r.sections.beforeYouFly]) expect(email.text).not.toContain(heading);
  });

  it("offers the plan to save for offline use", () => {
    expect(email.html).toContain(`href="${SITE}/trips/${TRIP}/print"`);
    expect(email.text).toContain(`${SITE}/trips/${TRIP}/print`);
    expect(email.html).toContain(`href="${STOP.replace(/&/g, "&amp;")}"`);
  });
});

describe("reminderFacts: what the reminder says, from what the trip page already works out", () => {
  const place = (id: string, name: string, extra: Partial<PlaceInput> = {}) => ({ id, name, closedWeekdays: [], closedDates: [], closedYearly: [], partClosures: [], ...extra }) as unknown as PlaceInput;
  const passes: PassesView = { notChecked: null, rows: [pass("pays", "Kansai Area Pass", "Pays for itself on 8–12 Mar"), pass("check", "JR Pass", "Check it"), pass("does-not-pay", "Other Pass", "Doesn't pay")] };
  const input = {
    trip: { id: TRIP, title: "Spring in Kansai", startDate: "2027-03-08", endDate: "2027-03-12" },
    firstCity: "Kyoto",
    days: [
      { date: "2027-03-08", items: [{ placeId: "museum" }, { placeId: "open" }] },
      { date: "2027-03-10", items: [{ placeId: "nijo" }, { placeId: "custom:My cafe" }] },
    ],
    doc: { days: [day1] },
    travelRead: true,
    gaps: {
      incomplete: false,
      dismissed: [],
      gaps: [
        gap("You have nowhere to sleep on the night of 9 March.", "bed:2027-03-09:1"),
        gap("Nijo Castle needs a ticket.", "ticket:nijo:2027-03-10"),
        gap("teamLab is worth booking soon.", "ticket-soon:teamlab:2027-03-11", { severity: "closing" }),
        gap("Nothing booked for Kyoto to Sapporo on the 11th.", "move:kyoto-city:sapporo", { severity: "worth_knowing", bookingType: "flight" }),
        gap("Nothing booked for Kyoto to Osaka on the 12th.", "move:kyoto-city:osaka-city", { severity: "worth_knowing", bookingType: "transport" }),
        gap("No flights recorded.", "flight:none", { severity: "worth_knowing", bookingType: "flight" }),
        gap("Museum ticket is booked for Tue 9 Mar, but Kyoto Museum is now on Wed 10 Mar.", "booking-moved:b1:museum:2027-03-10", { severity: "worth_knowing", bookingType: "activity" }),
      ],
    },
    passes,
    // 8 March 2027 is a Monday (1).
    places: new Map([
      ["2027-03-08", new Map([["museum", place("museum", "Kyoto Railway Museum", { closedWeekdays: [1] })], ["open", place("open", "Fushimi Inari")]])],
      ["2027-03-10", new Map([["nijo", place("nijo", "Nijo Castle", { partClosures: [{ part: "Ninomaru Palace", dates: ["2027-03-10"] }] })]])],
    ]),
    dismissed: ["arrival:visa"],
    today: "2027-03-01",
  };

  it("takes the open gaps, the passes that pay, the stops shut on their day and the arrival steps not ticked", () => {
    const f = reminderFacts(input);
    expect(f).toMatchObject({ tripId: TRIP, title: "Spring in Kansai", start: "2027-03-08", daysToGo: 7, day: day1 });
    // Only what has to be booked: beds, tickets, and a move the plan flies.
    // A train between cities and "no flights recorded" are worth knowing, not to book.
    expect(f.toBook).toEqual([
      "You have nowhere to sleep on the night of 9 March.",
      "Nijo Castle needs a ticket.",
      "teamLab is worth booking soon.",
      "Nothing booked for Kyoto to Sapporo on the 11th.",
    ]);
    expect(f.bookingsChecked).toBe("all");
    // A booking whose stop moved is said under its own heading.
    expect(f.moved).toEqual(["Museum ticket is booked for Tue 9 Mar, but Kyoto Museum is now on Wed 10 Mar."]);
    expect(f.passes).toEqual(["Kansai Area Pass: Pays for itself on 8–12 Mar"]);
    expect(f.closed).toEqual([{ date: "2027-03-08", name: "Kyoto Railway Museum", parts: null }, { date: "2027-03-10", name: "Nijo Castle", parts: ["Ninomaru Palace"] }]);
    expect(f.beforeYouFly).not.toContain(copy.trips.arrival.steps.visa.title);
    expect(f.beforeYouFly.length).toBe(3);
    expect(f.whenYouLand).toContain(copy.trips.arrival.hotelIn("Kyoto"));
  });

  it("says nothing it couldn't work out: a failed read leaves its part out", () => {
    const f = reminderFacts({ ...input, gaps: null, passes: null, places: null });
    expect(f.toBook).toEqual([]);
    expect(f.bookingsChecked).toBe("no");
    expect(reminderFacts({ ...input, gaps: { ...input.gaps, incomplete: true } }).bookingsChecked).toBe("partly");
    expect(f.passes).toEqual([]);
    expect(f.closed).toEqual([]);
  });

  it("calls the check partial when the travel days couldn't be read: it can't know which moves fly", () => {
    expect(reminderFacts({ ...input, travelRead: false }).bookingsChecked).toBe("partly");
    expect(reminderFacts({ ...input, travelRead: true }).bookingsChecked).toBe("all");
  });

  it("counts what the traveller set aside from the list of things to book, and nothing else", () => {
    const f = reminderFacts({
      ...input,
      gaps: {
        incomplete: false,
        gaps: [],
        dismissed: [gap("You have nowhere to sleep on the night of 9 March.", "bed:2027-03-09:1"), gap("No flights recorded.", "flight:none", { severity: "worth_knowing", bookingType: "flight" })],
      },
    });
    expect(f.setAside).toBe(1);
    expect(reminderFacts({ ...input, gaps: { ...input.gaps, dismissed: [] } }).setAside).toBe(0);
  });

  it("leaves the arrival steps out once the traveller hid the list", () => {
    const f = reminderFacts({ ...input, dismissed: ["arrival:hidden"] });
    expect(f.beforeYouFly).toEqual([]);
    expect(f.whenYouLand).toEqual([]);
  });

  it("has no first day when nothing is planned on the start date", () => {
    expect(reminderFacts({ ...input, doc: { days: [{ ...day1, date: "2027-03-09" }] } }).day).toBeNull();
    expect(reminderFacts({ ...input, doc: { days: [{ ...day1, entries: [] }] } }).day).toBeNull();
  });
});
