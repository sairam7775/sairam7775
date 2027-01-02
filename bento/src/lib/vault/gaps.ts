/** §11 — gaps the traveller can understand.
 *
 *  Bookings are only ever what the traveller uploads, so the detector
 *  needs no external anything: it is pure logic over their own data.
 *
 *  The rule that makes this useful is the phrasing. Not
 *  "MISSING: accommodation_booking [day_4]" but "You have nowhere to
 *  sleep on the night of 26 November. Your Kyoto hotel runs through the
 *  25th and the next booking starts on the 27th." The sentence says what
 *  is wrong, where, and what it sits between.
 *
 *  It also distinguishes never needed a booking from not booked yet. A
 *  temple with no ticket is not a gap; a teamLab slot with no ticket is. */
import type { BookingKind } from "@/lib/types";
import { bookingHoldsPlace } from "./match";
import { copy } from "@/copy";

export type GapSeverity = "blocking" | "closing" | "worth_knowing";

export interface GapAction {
  /** What the button says. */
  label: string;
  kind: "add_booking" | "ask_bento_man";
  /** Pre-fills the booking form, or seeds the message to Bento Man. */
  hint?: string;
  /** For a ticket gap: the booking made from it is linked to this place. */
  placeId?: string;
  /** For a ticket gap: the booking title, so the form starts with it. */
  title?: string;
  /** For a move: its two cities, so the form starts with them chosen. */
  fromCityId?: string;
  toCityId?: string;
}

export interface Gap {
  /** Stable across re-runs, so a dismissal sticks to the same gap. */
  key: string;
  severity: GapSeverity;
  /** The headline. A full sentence, no jargon. */
  title: string;
  /** What it sits between, and why it matters. */
  detail: string;
  /** The date this is about, when there is one. */
  date: string | null;
  bookingType: BookingKind | null;
  actions: GapAction[];
  /** Days until a booking window closes, for "closing". */
  daysLeft?: number;
  /** For a booking that no longer matches the plan: the booking, and the
   *  date its stop is planned on now. */
  bookingId?: string;
  movedTo?: string;
  stopName?: string;
}

export interface BookingRow {
  id: string;
  type: BookingKind;
  title: string;
  /** "YYYY-MM-DD", the local date part. */
  startsOn: string | null;
  endsOn: string | null;
  cityId: string | null;
  toCityId: string | null;
  placeId: string | null;
}

export interface GapCity {
  cityId: string;
  name: string;
  nights: number;
  sortOrder: number;
  arriveDate: string | null;
  departDate: string | null;
}

export interface GapPlace {
  placeId: string;
  name: string;
  date: string;
  /** From the verified record. */
  bookingReq: "none" | "recommended" | "required";
  bookingLeadDays: number | null;
}

export interface GapInput {
  startDate: string | null;
  endDate: string | null;
  cities: GapCity[];
  bookings: BookingRow[];
  /** Planned stops, so a ticketed place with no ticket is visible. */
  places: GapPlace[];
  /** "YYYY-MM-DD" */
  today: string;
  dismissed: Set<string>;
  /** Dates whose journey to the next city is by air, as the travel card
   *  has it. Absent when that isn't known: every move reads as a train. */
  flyingDates?: ReadonlySet<string>;
}

export interface NightCoverage {
  /** The night of this date: you sleep here and wake the next morning. */
  date: string;
  cityId: string | null;
  cityName: string | null;
  covered: boolean;
  bookingTitle: string | null;
}

export interface GapReport {
  nights: NightCoverage[];
  gaps: Gap[];
  /** Gaps the traveller chose to live with. Kept so they can be undone. */
  dismissed: Gap[];
  blocking: number;
  coveredNights: number;
  totalNights: number;
  /** Dates set, arriving and leaving the same day: no nights, but not for
   *  want of dates. Pages say so instead of asking for dates. */
  sameDay: boolean;
  /** An arrival date but no leaving date yet: no nights, because they can't
   *  be counted. Pages ask for the leaving date, not for dates. */
  arrivalOnly: boolean;
  /** Something couldn't be read, so there may be more gaps than these: never
   *  say "nothing is missing" while it is true. */
  incomplete: boolean;
}

export const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

const daysBetween = (a: string, b: string) =>
  Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

const longDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString(copy.locale, { day: "numeric", month: "long", timeZone: "UTC" });

export const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString(copy.locale, { day: "numeric", month: "short", timeZone: "UTC" });

/** Every night of the trip. The last date is a departure day, not a night:
 *  you check out and leave, so it needs no bed. */
export function nightsOf(startDate: string | null, endDate: string | null): string[] {
  if (!startDate || !endDate) return [];
  const n = daysBetween(startDate, endDate);
  if (n <= 0) return [];
  return Array.from({ length: n }, (_, i) => addDays(startDate, i));
}

/** Where the traveller sleeps on a given night, from the accepted route. */
function cityOfNight(night: string, cities: GapCity[]): GapCity | null {
  for (const c of cities) {
    if (!c.arriveDate || !c.departDate || c.nights === 0) continue;
    if (night >= c.arriveDate && night < c.departDate) return c;
  }
  return null;
}

/** An accommodation booking covers the nights from its start up to, but
 *  not including, its end — a hotel booked 21st to 24th covers three
 *  nights and you leave on the 24th.
 *
 *  It covers the night only in the right city: a Kyoto hotel does not give
 *  an Osaka night a bed. When either side doesn't say where it is (a
 *  booking with no city, a night the route doesn't place) we can't tell
 *  them apart, so the booking is given the benefit of the doubt. */
function coversNight(b: BookingRow, night: string, cityId: string | null): boolean {
  if (b.type !== "accommodation" || !b.startsOn) return false;
  const end = b.endsOn ?? addDays(b.startsOn, 1);
  if (!(night >= b.startsOn && night < end)) return false;
  return !cityId || !b.cityId || b.cityId === cityId;
}

export function detectGaps(input: GapInput): GapReport {
  const { cities, bookings, places, today, dismissed } = input;
  const all: Gap[] = [];
  const nightList = nightsOf(input.startDate, input.endDate);

  // ---------------------------------------------------------- 1. a bed
  const nights: NightCoverage[] = nightList.map((date) => {
    const city = cityOfNight(date, cities);
    const booking = bookings.find((b) => coversNight(b, date, city?.cityId ?? null));
    return {
      date,
      cityId: city?.cityId ?? null,
      cityName: city?.name ?? null,
      covered: Boolean(booking),
      bookingTitle: booking?.title ?? null,
    };
  });

  // Consecutive uncovered nights are one gap, not five. Five separate
  // sentences saying the same thing is noise.
  let run: NightCoverage[] = [];
  const flushBed = () => {
    if (!run.length) return;
    const first = run[0];
    const last = run[run.length - 1];
    const where = first.cityName ? copy.plan.gaps.inCity(first.cityName) : "";
    const before = [...bookings]
      .filter((b) => b.type === "accommodation" && b.endsOn && b.endsOn <= first.date)
      .sort((a, b) => (a.endsOn! < b.endsOn! ? 1 : -1))[0];
    const after = [...bookings]
      .filter((b) => b.type === "accommodation" && b.startsOn && b.startsOn > last.date)
      .sort((a, b) => (a.startsOn! < b.startsOn! ? -1 : 1))[0];

    const between: string[] = [];
    if (before) between.push(copy.plan.gaps.runsThrough(before.title, shortDate(addDays(before.endsOn!, -1))));
    if (after) between.push(copy.plan.gaps.startsOn(after.title, shortDate(after.startsOn!)));

    const span = run.length === 1
      ? copy.plan.gaps.oneNight(longDate(first.date))
      : copy.plan.gaps.nights(run.length, longDate(first.date), longDate(last.date));

    all.push({
      key: `bed:${first.date}:${run.length}`,
      severity: "blocking",
      title: copy.plan.gaps.noBed(span, where),
      detail: between.length
        ? copy.plan.gaps.between(between.join(copy.plan.gaps.betweenJoin))
        : first.cityName
          ? copy.plan.gaps.noBedInCity(first.cityName, run.length)
          : copy.plan.gaps.noBedNoCity,
      date: first.date,
      bookingType: "accommodation",
      actions: [
        { label: copy.plan.gaps.addBooking, kind: "add_booking", hint: "accommodation" },
        { label: copy.plan.gaps.askBentoMan, kind: "ask_bento_man", hint: copy.plan.gaps.askWhereToStay(longDate(first.date)) },
      ],
    });
    run = [];
  };
  // One gap per city, though: a run that crosses from Kyoto into Osaka is
  // two hotels to book, and naming only the first city sent travellers to
  // book Kyoto for every night.
  for (const n of nights) {
    if (n.covered) flushBed();
    else {
      if (run.length && run[0].cityId !== n.cityId) flushBed();
      run.push(n);
    }
  }
  flushBed();

  // ------------------------------------------------- 2. a way to get there
  const staying = cities.filter((c) => c.nights > 0).sort((a, b) => a.sortOrder - b.sortOrder);
  // Flights inside Japan: a move's, or any between two cities (Bento's cities
  // are all in Japan). They say nothing about getting there and home (5).
  const withinJapan = new Set(bookings.filter((b) => b.cityId && b.toCityId && b.cityId !== b.toCityId).map((b) => b.id));
  for (let i = 0; i + 1 < staying.length; i++) {
    const from = staying[i];
    const to = staying[i + 1];
    const when = to.arriveDate;
    const covering = bookings.filter(
      (b) =>
        (b.type === "transport" || b.type === "flight") &&
        ((b.cityId === from.cityId && b.toCityId === to.cityId) ||
          (when != null && b.startsOn === when && (b.cityId === to.cityId || b.toCityId === to.cityId))),
    );
    for (const b of covering) withinJapan.add(b.id);
    if (covering.length) continue;
    const kind = when != null && input.flyingDates?.has(when) ? "flight" : "transport";
    all.push({
      key: `move:${from.cityId}:${to.cityId}`,
      severity: "worth_knowing",
      title: copy.plan.gaps.noMove(from.name, to.name, when ? shortDate(when) : null),
      detail: kind === "flight" ? copy.plan.gaps.noFlightDetail : copy.plan.gaps.noMoveDetail,
      date: when,
      bookingType: kind,
      actions: [
        { label: copy.plan.gaps.addBooking, kind: "add_booking", hint: kind, fromCityId: from.cityId, toCityId: to.cityId },
        { label: copy.plan.gaps.askBentoMan, kind: "ask_bento_man", hint: copy.plan.gaps.askHowToGet(from.name, to.name) },
      ],
    });
  }

  // ------------------------------------------- 3. tickets a place requires
  for (const p of places) {
    if (p.bookingReq === "none") continue;
    const held = bookings.some((b) => bookingHoldsPlace(b, { id: p.placeId, name: p.name }, p.date));
    if (held) continue;

    const lead = p.bookingLeadDays;
    const daysUntil = daysBetween(today, p.date);
    if (p.bookingReq === "required") {
      // Without the ticket the place is out of the day, so this blocks the
      // plan whether or not its release window is open. A window that is
      // closing — or gone — is more urgent, not less: it stays blocking and
      // says so in the detail. (It used to drop to "closing", sorting the
      // most urgent ticket below one months away.)
      const closing = lead != null && daysUntil <= lead;
      all.push({
        key: `ticket:${p.placeId}:${p.date}`,
        severity: "blocking",
        title: copy.plan.gaps.ticketNeeded(p.name),
        detail: copy.plan.gaps.ticketDetail(longDate(p.date), lead ?? null, closing ? (daysUntil <= 0 ? copy.plan.gaps.windowGone : copy.plan.gaps.windowClosing(daysUntil)) : null),
        date: p.date,
        bookingType: "activity",
        actions: [
          { label: copy.plan.gaps.addBooking, kind: "add_booking", hint: "activity", placeId: p.placeId, title: p.name },
          { label: copy.plan.gaps.askBentoMan, kind: "ask_bento_man", hint: copy.plan.gaps.askAboutTicket(p.name) },
        ],
        daysLeft: lead != null ? Math.max(0, daysUntil) : undefined,
      });
      continue;
    }

    // Recommended: only worth raising while there is still time to act.
    if (lead != null && daysUntil <= lead && daysUntil >= 0) {
      all.push({
        key: `ticket-soon:${p.placeId}:${p.date}`,
        severity: "closing",
        title: copy.plan.gaps.ticketSoon(p.name),
        detail: copy.plan.gaps.ticketSoonDetail(longDate(p.date), daysUntil === 0 ? copy.plan.gaps.today : copy.plan.gaps.daysAway(daysUntil), lead),
        date: p.date,
        bookingType: "activity",
        actions: [{ label: copy.plan.gaps.addBooking, kind: "add_booking", hint: "activity", placeId: p.placeId, title: p.name }],
        daysLeft: Math.max(0, daysUntil),
      });
    }
  }

  // ------------------------------- 4. a booking whose stop is on another day
  // A ticket for a stop that is now planned on another date (two days
  // swapped, a stop moved): the booking is a real reservation, so it never
  // moves with the plan. Worked out from the data each time, never stored,
  // so it goes once the stop is back on the booking's date. The same match
  // as everywhere (`bookingHoldsPlace`), asked on the booking's own date.
  for (const b of bookings) {
    if (!b.startsOn || b.type === "accommodation") continue;
    const when = b.startsOn;
    const holds = places.filter((p) => bookingHoldsPlace(b, { id: p.placeId, name: p.name }, when));
    // Each place on its own: one still on the booking's date doesn't excuse
    // another that left it.
    const stays = new Set(holds.filter((p) => p.date === when).map((p) => p.placeId));
    for (const p of holds) {
      if (stays.has(p.placeId)) continue;
      all.push({
        key: `booking-moved:${b.id}:${p.placeId}:${p.date}`,
        // Never blocking: a visit with no ticket on its new date already has
        // the blocking "needs a ticket" card (section 3), and one a new
        // ticket covers isn't blocked at all.
        severity: "worth_knowing",
        title: copy.plan.gaps.bookingMoved(b.title, longDate(when), p.name, longDate(p.date)),
        detail: copy.plan.gaps.bookingMovedDetail,
        date: when,
        bookingType: b.type,
        actions: [{ label: copy.plan.gaps.askBentoMan, kind: "ask_bento_man", hint: copy.plan.gaps.askBookingMoved(b.title, longDate(when), p.name, longDate(p.date)) }],
        bookingId: b.id,
        movedTo: p.date,
        stopName: p.name,
      });
    }
  }

  // --------------------------------------------------- 5. getting in and out
  // On the trip's first or last day (or the night either side), or landing on
  // the first, a flight is taken for the one in or home, whatever cities it
  // names: one ticket with a connection, or both ways saved as one booking.
  // Days from a to b: 0 or 1 is that day or the next.
  const near = (a: string | null, b: string | null) => a != null && b != null && [0, 1].includes(daysBetween(a, b));
  const atTheEnds = (b: BookingRow) => near(b.startsOn, input.startDate) || b.endsOn === input.startDate || near(input.endDate, b.startsOn);
  if (input.startDate && !bookings.some((b) => b.type === "flight" && (atTheEnds(b) || !withinJapan.has(b.id)))) {
    all.push({
      key: "flight:none",
      severity: "worth_knowing",
      title: copy.plan.gaps.noFlights,
      detail: copy.plan.gaps.noFlightsDetail,
      date: input.startDate,
      bookingType: "flight",
      actions: [{ label: copy.plan.gaps.addBooking, kind: "add_booking", hint: "flight" }],
    });
  }

  const order: Record<GapSeverity, number> = { blocking: 0, closing: 1, worth_knowing: 2 };
  const live = all.filter((g) => !dismissed.has(g.key)).sort((a, b) => order[a.severity] - order[b.severity] || (a.date ?? "").localeCompare(b.date ?? ""));
  const put = all.filter((g) => dismissed.has(g.key));

  return {
    nights,
    gaps: live,
    dismissed: put,
    blocking: live.filter((g) => g.severity === "blocking").length,
    coveredNights: nights.filter((n) => n.covered).length,
    totalNights: nights.length,
    sameDay: Boolean(input.startDate && input.startDate === input.endDate),
    arrivalOnly: Boolean(input.startDate && !input.endDate),
    incomplete: false,
  };
}

/** What the day box (and the Bookings list) says beside a booking whose
 *  stop is now planned on another date, by booking id: with `date`, only
 *  for the booking's date and the stop's new one. Dismissed gaps count
 *  too; the fact is still true. */
export function movedBookingNotes(gaps: Gap[], date?: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const g of gaps) {
    if (!g.bookingId || !g.movedTo || !g.stopName || !g.date) continue;
    if (date && g.date !== date && g.movedTo !== date) continue;
    out.set(g.bookingId, copy.bookings.notMatching(shortDate(g.date), g.stopName, shortDate(g.movedTo)));
  }
  return out;
}
