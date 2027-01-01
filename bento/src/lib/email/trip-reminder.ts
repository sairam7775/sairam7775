/** Trip reminders: about a week before a trip starts ("week") and the day
 *  before ("eve"), for travellers who switched them on (0062). Pure: what the
 *  trip page already works out in (`reminderFacts`), the email out
 *  (`reminderEmail`), in the one design (./emails.ts).
 *
 *  Only what Bento already says on the trip page: the gap cards' sentences,
 *  the passes card's "pays" verdicts, the stops the day box says are shut on
 *  their day, the arrival list's steps not ticked, and the first day as the
 *  download prints it. No new claims, and a part Bento couldn't work out is
 *  left out, never reported as "nothing missing". A service message about
 *  the traveller's own trip: nothing promotional, no links but Bento's own. */
import { copy } from "@/copy";
import { fullyClosedOn } from "@/lib/engine/hours";
import { partsShutOn } from "@/lib/engine/closures";
import type { PlaceInput } from "@/lib/engine/types";
import { isCustomStop } from "@/lib/bento-man/custom-stop";
import { arrivalList } from "@/lib/trips/arrival";
import type { DocDay, DocEntry, PlanDocument } from "@/lib/trips/plan-document";
import type { PassesView } from "@/lib/trips/passes-view";
import type { Gap, GapReport } from "@/lib/vault/gaps";
import { emailHtml, emailText, type Email, type EmailSection } from "./emails";

export type ReminderKind = "week" | "eve";
export const REMINDER_KINDS: readonly ReminderKind[] = ["week", "eve"];

export interface ReminderFacts {
  tripId: string;
  title: string | null;
  /** "YYYY-MM-DD", the first day in Japan. */
  start: string;
  /** Days from today in Japan to the start. */
  daysToGo: number;
  /** The first day as the download prints it; null when nothing is planned on it. */
  day: DocDay | null;
  /** The gap cards' headlines for what has to be booked (a bed, a ticket,
   *  a flight the plan takes between cities), dismissed ones left out. */
  toBook: string[];
  /** How much of the plan the booking check could read: all of it, part
   *  (`incomplete`), or none (the check failed). Only "all" with nothing
   *  to book may be called covered. */
  bookingsChecked: "all" | "partly" | "no";
  /** Things to book the traveller set aside ("Not a problem"): with any,
   *  nothing is called covered. */
  setAside: number;
  /** Bookings whose stop is now planned on another date, in the gap card's words. */
  moved: string[];
  /** "Kansai Area Pass: Pays for itself on 8–12 Mar", passes that pay only. */
  passes: string[];
  /** Planned stops shut on their date: all day (`parts` null) or in part. */
  closed: { date: string; name: string; parts: string[] | null }[];
  /** The arrival list's steps not ticked, by group; empty once it is hidden. */
  beforeYouFly: string[];
  whenYouLand: string[];
}

/** A list longer than this is cut short, with "and N more". */
const LIST_MAX = 5;

const fmt = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString(copy.locale, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/** A gap that is something to book: blocking (a bed, a required ticket) or
 *  closing (a recommended ticket's window), and a move between cities the
 *  plan flies (its card says a flight has to be booked). A train between
 *  cities, "no flights recorded" and a booking whose stop moved are worth
 *  knowing, as the trip page has them, not things to book. */
const toBook = (g: Gap) =>
  !g.key.startsWith("booking-moved:") && (g.severity === "blocking" || g.severity === "closing" || (g.key.startsWith("move:") && g.bookingType === "flight"));

/** What the reminder says, from what the trip page reads and works out
 *  (lib/email/send-reminders.ts reads them as the download does). A null
 *  input is one that couldn't be read: its part is left out. */
export function reminderFacts(input: {
  trip: { id: string; title: string | null; startDate: string; endDate: string | null };
  /** The first city they sleep in, for the arrival list's hotel step. */
  firstCity: string | null;
  days: { date: string; items: { placeId: string }[] }[];
  doc: Pick<PlanDocument, "days">;
  gaps: Pick<GapReport, "gaps" | "incomplete" | "dismissed"> | null;
  /** False when the travel days couldn't be read: the check then can't
   *  tell which moves fly, so it is partial. */
  travelRead: boolean;
  passes: PassesView | null;
  /** Each planned day's places, by date then id (`tripStopWarningPlaces`). */
  places: Map<string, Map<string, PlaceInput>> | null;
  dismissed: Iterable<string>;
  /** Today in Japan, "YYYY-MM-DD". */
  today: string;
}): ReminderFacts {
  const { trip } = input;
  const first = input.doc.days.find((d) => d.date === trip.startDate);
  const closed: ReminderFacts["closed"] = [];
  for (const day of [...input.days].sort((a, b) => a.date.localeCompare(b.date))) {
    const places = input.places?.get(day.date);
    if (!places) continue;
    for (const it of day.items) {
      const p = isCustomStop(it.placeId) ? undefined : places.get(it.placeId);
      if (!p) continue;
      if (fullyClosedOn(p, day.date)) closed.push({ date: day.date, name: p.name, parts: null });
      else {
        const parts = partsShutOn(p, day.date);
        if (parts.length) closed.push({ date: day.date, name: p.name, parts });
      }
    }
  }
  const arrival = arrivalList({ start: trip.startDate, end: trip.endDate, today: input.today, firstCity: input.firstCity, dismissed: new Set(input.dismissed) });
  const open = (group: string) => (arrival && !arrival.hidden ? arrival.groups.find((g) => g.id === group)?.steps.filter((s) => !s.done).map((s) => s.title) ?? [] : []);
  return {
    tripId: trip.id,
    title: trip.title,
    start: trip.startDate,
    daysToGo: daysBetween(input.today, trip.startDate),
    day: first && first.entries.length ? first : null,
    toBook: (input.gaps?.gaps ?? []).filter(toBook).map((g) => g.title),
    bookingsChecked: !input.gaps ? "no" : input.gaps.incomplete || !input.travelRead ? "partly" : "all",
    setAside: (input.gaps?.dismissed ?? []).filter(toBook).length,
    moved: (input.gaps?.gaps ?? []).filter((g) => g.key.startsWith("booking-moved:")).map((g) => g.title),
    passes: (input.passes?.rows ?? []).flatMap((row) => (row.kind === "pass" && row.verdict === "pays" ? [`${row.name}: ${row.verdictLine}`] : [])),
    closed,
    beforeYouFly: open("before"),
    whenYouLand: open("landing"),
  };
}

const r = copy.emails.reminders;
const bk = copy.bookings;

function list(heading: string, lines: string[]): EmailSection[] {
  if (!lines.length) return [];
  const shown = lines.slice(0, LIST_MAX).map((text) => ({ text }));
  const rest = lines.length - LIST_MAX;
  return [{ heading, items: rest > 0 ? [...shown, { text: r.more(rest) }] : shown }];
}

function entry(e: DocEntry): EmailSection["items"][number] | null {
  if (e.kind === "lunch") return null;
  if (e.kind === "booking") {
    const stay = e.type === "accommodation";
    const part = e.part === "ends" ? (stay ? bk.checkOut : bk.ends) : e.part === "all-day" ? (stay ? bk.staying : bk.allDay) : stay ? bk.checkIn : null;
    const kind = (bk.kinds as Record<string, string>)[e.type] ?? bk.kinds.other;
    return { lead: e.time ?? undefined, text: e.title, note: r.bookingNote(kind, part) };
  }
  return { lead: e.time ?? undefined, text: e.name, note: e.getThere ? copy.print.getThere(e.getThere) : undefined };
}

function dayPlan(day: DocDay | null): EmailSection[] {
  if (!day) return [];
  const items = day.entries.map(entry).filter((i) => i != null);
  return items.length ? [{ heading: r.sections.day(fmt(day.date), day.city), items }] : [];
}

const closedLine = (c: ReminderFacts["closed"][number]) => (c.parts ? r.partsShut(c.parts, c.name, fmt(c.date)) : r.closedOn(c.name, fmt(c.date)));

/** The bookings line: what Bento could check, said as it is. */
function bookingsLine(f: ReminderFacts): string | null {
  if (f.bookingsChecked === "no") return r.bookingsUnchecked;
  if (f.bookingsChecked === "partly") return r.bookingsPartly;
  if (f.toBook.length) return null;
  return f.setAside ? r.bookingsNothingLeft : r.bookingsCovered;
}

/** The reminder, in the one design, with its plain text. `stopHref`: the
 *  signed stop link (./reminder-link.ts), in the footer of every reminder.
 *  Each line says only what was read: a part that couldn't be read says so,
 *  and day one without a plan is said to have none. */
export function reminderEmail(site: string, kind: ReminderKind, f: ReminderFacts, stopHref: string): { subject: string; html: string; text: string } {
  const name = f.title?.replace(/\s+/g, " ").trim() || r.untitled;
  const trip = `${site}/trips/${f.tripId}`;
  const noPlan = f.day ? [] : [r.noDayPlan(fmt(f.start))];
  let email: Email;
  if (kind === "week") {
    const todo = [
      ...list(r.sections.toBook, f.toBook),
      ...list(r.sections.moved, f.moved),
      ...list(r.sections.passes, f.passes),
      ...list(r.sections.closed, f.closed.map(closedLine)),
      ...list(r.sections.beforeYouFly, f.beforeYouFly),
    ];
    const booked = bookingsLine(f);
    email = {
      subject: r.week.subject(name, f.daysToGo),
      preview: r.week.preview,
      title: r.week.title(f.daysToGo),
      body: [r.week.body(name, fmt(f.start)), ...(booked ? [booked] : []), ...(todo.length ? [r.week.todo] : [])],
      sections: [...todo, ...dayPlan(f.day)],
      button: { label: r.button, href: trip },
      notes: [...noPlan, r.asSaved],
      why: r.why,
      stop: { label: r.stop, href: stopHref },
    };
  } else {
    email = {
      subject: r.eve.subject(name),
      preview: r.eve.preview,
      title: r.eve.title,
      body: [r.eve.body(name, fmt(f.start)), ...(f.day ? [r.eve.dayIntro] : noPlan)],
      sections: [
        ...dayPlan(f.day),
        ...list(r.sections.closed, f.closed.filter((c) => c.date === f.start).map(closedLine)),
        ...list(r.sections.whenYouLand, f.whenYouLand),
      ],
      button: { label: r.button, href: trip },
      notes: [r.asSaved],
      aside: { ...r.offline, href: `${trip}/print` },
      why: r.why,
      stop: { label: r.stop, href: stopHref },
    };
  }
  return { subject: email.subject, html: emailHtml(site, email), text: emailText(site, email) };
}
