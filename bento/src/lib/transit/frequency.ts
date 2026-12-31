/** How often a line runs, where a ride's note says so ("Every 15 minutes.",
 *  "two or three an hour"). Bento holds these as typical daytime gaps, not
 *  timetables. Only two things ever happen to a note:
 *
 *  - a figure it recognises is softened in place into an estimate ("Every
 *    15 minutes." → "Usually about every 15 minutes."): `softenFrequency`,
 *    the same at any hour, so it may be stored;
 *  - when the ride's time of day is outside the hours that figure holds for,
 *    ONE sentence is added after the leg's words: `frequencyCaveat`, worked
 *    out on display from the stored words and the ride's time, never stored.
 *
 *  Nothing in a note is ever taken out or moved: its hours, last departures,
 *  stops and seasons are facts Bento holds. A shape it doesn't recognise is
 *  left exactly as written (`frequency.test.ts` lists those seed notes).
 *  Real departure times (`DEPARTURES`, "at 9:00 and 15:00") are never
 *  touched. */
import { copy } from "@/copy";

/** The hours a figure with no hours of its own is taken to hold for, by
 *  kind of ride. ASSUMPTIONS, not data: city trains every quarter hour or
 *  more often run late; other trains thin out in the evening; buses, boats,
 *  ropeways and cable cars stop sooner. A note's own hours ("from 9:00 to
 *  17:15") always win. */
export const OFTEN_HOURS = {
  /** A train every 15 minutes or more often. */
  frequentRail: { from: 6 * 60, until: 23 * 60 },
  rail: { from: 6 * 60, until: 21 * 60 },
  /** Buses, boats, ropeways and cable cars. */
  road: { from: 6 * 60 + 30, until: 19 * 60 },
} as const;

const NUM = String.raw`\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|thirty|forty|sixty|ninety`;
const CLOCK = String.raw`\d{1,2}:\d{2}`;
/** A figure it recognises: "(about) every … (or so)", "… an hour", "hourly". */
const FIGURE = new RegExp(
  String.raw`\b(usually )?(about )?(?:every (few (?:minutes|hours)|(?:${NUM})(?: to (?:${NUM}))? (?:minutes|hours)|half (?:an )?hour|hour)( or so)?|(once|twice|(?:${NUM})(?: or (?:${NUM}))?) an hour|(hourly))\b`,
  "gi",
);
/** Cheaply: could the text hold a figure at all? */
const QUICK = /every|an hour|hourly/i;
const WORD_MIN: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, sixty: 60, ninety: 90 };

const minOf = (clock: string) => Number(clock.split(":")[0]) * 60 + Number(clock.split(":")[1]);
const clock = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

/** `text` with each figure it recognises softened in place into an estimate.
 *  Nothing else changes; worded twice, it reads the same. */
export function softenFrequency(text: string): string {
  if (!QUICK.test(text)) return text;
  return text.replace(FIGURE, (whole: string, usually: string | undefined, about: string | undefined, amount: string | undefined, orSo: string | undefined, perHour: string | undefined, _hourly: string | undefined, at: number, all: string) => {
    if (usually) return whole;
    // "About" for a single figure: not a range, "few", "or so" or "two or three".
    const single = amount ? !/ to |^few/i.test(amount) && !orSo : perHour ? /^(?:once|twice)$/i.test(perHour) : false;
    const startsSentence = at === 0 || /(?:[.!?;:] | — )$/.test(all.slice(0, at)) && /^[A-Z]/.test(whole);
    const said = copy.plan.transit.often(whole.charAt(0).toLowerCase() + whole.slice(1), !about && single);
    return startsSentence ? said.charAt(0).toUpperCase() + said.slice(1) : said;
  });
}

type Kind = keyof typeof OFTEN_HOURS;

/** The kind of ride a leg's words are about, from its line and stops. */
const kindOf = (head: string, amount: string | undefined): Kind => {
  if (/\bbus\b|ferry|boat|\bship\b|sailing|ropeway|cable car|gondola|shuttle/i.test(head)) return "road";
  const gaps = amount ? (amount.match(new RegExp(NUM, "gi")) ?? []).map((n) => WORD_MIN[n.toLowerCase()] ?? Number(n)) : [];
  const frequent = amount != null && /minutes/i.test(amount) && (/^few/i.test(amount) || (gaps.length > 0 && Math.max(...gaps) <= 15));
  return frequent ? "frequentRail" : "rail";
};

/** The one sentence a leg's words need for a ride setting out at
 *  `leavesMin`, or null: the note's own hours when the ride is outside them
 *  (a fact), or that the figure is the daytime pattern when the ride is
 *  outside the hours assumed for its kind (`OFTEN_HOURS`). Each leg of a
 *  hop's words (joined by `legJoin`) is read; the first that needs one
 *  speaks. */
export function frequencyCaveat(text: string, leavesMin: number): string | null {
  if (!QUICK.test(text)) return null;
  for (const leg of text.split(copy.plan.transit.legJoin)) {
    const notesAt = leg.indexOf(" — ");
    const head = notesAt < 0 ? leg : leg.slice(0, notesAt);
    FIGURE.lastIndex = 0;
    const m = FIGURE.exec(leg);
    if (!m) continue;
    // The figure's own sentence, for hours given with it.
    const dot = leg.lastIndexOf(". ", m.index);
    const sStart = Math.max(dot < 0 ? 0 : dot + 2, notesAt < 0 ? 0 : notesAt + 3);
    const stop = leg.slice(m.index).search(/\.(?=\s|,|$)/);
    const sentence = leg.slice(sStart, stop < 0 ? leg.length : m.index + stop);
    const own = new RegExp(String.raw`\bfrom (${CLOCK})(?: to (${CLOCK}))?|(${CLOCK}) to (${CLOCK})`).exec(sentence);
    const from = own ? minOf(own[1] ?? own[3]) : null;
    const to = own ? (own[2] ?? own[4] ? minOf(own[2] ?? own[4]) : null) : null;
    const hours = OFTEN_HOURS[kindOf(head, m[3])];
    if (from != null && (leavesMin < from || (to != null && leavesMin > to))) {
      return copy.plan.transit.oftenOutsideHours(own![1] ?? own![3], own![2] ?? own![4] ?? null, clock(leavesMin));
    }
    if (from == null && leavesMin < hours.from) return copy.plan.transit.oftenDaytime(false);
    if (to == null && leavesMin >= hours.until) return copy.plan.transit.oftenDaytime(true);
  }
  return null;
}

/** A hop's stored words as shown for a ride setting out at `leavesMin`:
 *  softened, with its one sentence added when the hour needs it. */
export function frequencyAt(text: string, leavesMin: number | null): string {
  const soft = softenFrequency(text);
  const caveat = leavesMin == null ? null : frequencyCaveat(soft, leavesMin);
  return caveat ? `${soft}. ${caveat}` : soft;
}

/** A saved stop, with the way it was reached as saved. */
interface SavedStop {
  sortOrder: number;
  startMin: number | null;
  durationMin: number | null;
  arriveMinutes: number | null;
  arriveDetail: string | null;
}

/** When the ride to a stop sets out: as the stop before it ends, else the
 *  stop's start less the ride; null when neither is known. */
export const leavesFor = (prev: { startMin: number | null; durationMin: number | null } | undefined, it: { startMin: number | null; arriveMinutes: number | null }): number | null =>
  prev?.startMin != null && prev.durationMin != null ? prev.startMin + prev.durationMin : it.startMin != null && it.arriveMinutes != null ? it.startMin - it.arriveMinutes : null;

/** A saved day's stops with each way there shown for when it sets out
 *  (`frequencyAt`). For showing only: the stored words are part of the
 *  day's base (`dayBase`), which the database compares before a write, so
 *  the state keeps them as stored. The day box (`buildTripView`) and the
 *  download and shared sheet (`planDocument`) both use it, so they agree,
 *  and a day re-timed reads as one planned at its new times. */
export function savedFrequencyWords<T extends SavedStop>(items: T[]): T[] {
  const ordered = [...items].sort((a, b) => a.sortOrder - b.sortOrder);
  return items.map((it) => {
    if (!it.arriveDetail) return it;
    const arriveDetail = frequencyAt(it.arriveDetail, leavesFor(ordered[ordered.indexOf(it) - 1], it));
    return arriveDetail === it.arriveDetail ? it : { ...it, arriveDetail };
  });
}

/** A planned day's stops in order (a proposal's), each way there shown for
 *  when it sets out: as the stop before it ends. For the proposal card and
 *  Bento Man's `plan_days` / `replan_day` results; the proposal itself keeps
 *  the words as made. */
export const plannedArriveWords = (items: { startMin: number; endMin: number; arriveDetail: string | null }[]): (string | null)[] =>
  items.map((it, i) => (it.arriveDetail ? frequencyAt(it.arriveDetail, i > 0 ? items[i - 1].endMin : it.startMin) : null));
