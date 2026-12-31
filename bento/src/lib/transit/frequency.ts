/** How often a line runs, where a ride's note says so ("Every 15 minutes.",
 *  "two or three an hour"). Bento holds these as typical daytime gaps, not
 *  timetables. Only two things ever happen to a note:
 *
 *  - a bare figure it recognises is softened in place into an estimate
 *    ("Every 15 minutes." → "Usually about every 15 minutes."):
 *    `softenFrequency`, the same at any hour, so it may be stored. One that
 *    already hedges ("about", "or so", "typically") or is exact ("on the
 *    hour", "at :05 and :35", "only") is left alone;
 *  - when a ride's time of day needs it, one sentence naming that ride
 *    follows that ride's own words (`frequencyAt`), worked out on display
 *    from the stored words and the time, never stored. A ride outside the
 *    hours its own note gives is also a problem with the day
 *    (`rideHoursProblems`), said with the day's other warnings.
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
/** Before a figure: it already says it is approximate or exact. */
const HEDGED_BEFORE = /\b(?:typically|usually|generally|normally|roughly|around|about|approximately|only|exactly|at least|up to)\s+(?:each\s+)?$/i;
/** In a figure's sentence: an exact pattern, or a hedge after it. */
const EXACT_OR_HEDGED = /\bon the hour\b|\bat :\d\d|\bpast the hour\b|\bonly\b|\bor so\b/i;
/** In a ride's note: it runs at every hour. */
const ALL_DAY = /\b24 hours\b|\ball day\b|\ball night\b|\b(?:a)?round the clock\b/i;
/** In a figure's sentence: it is about another way, not this ride. */
const ALTERNATIVE = /\banother way\b|\binstead\b|\balso runs\b|\bor take\b/i;
/** In the sentence of a note's hours: they change, so nothing is decided. */
const SEASONAL = /\b(?:summer|winter|spring|autumn|fall|season|seasons|seasonal|weekdays?|weekends?|holidays?|January|February|March|April|May|June|July|August|September|October|November|December|varies|vary)\b/i;
const WORD_MIN: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, sixty: 60, ninety: 90 };

const minOf = (clock: string) => Number(clock.split(":")[0]) * 60 + Number(clock.split(":")[1]);
const clock = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The figure's own sentence in `text`, around index `at`. */
function sentenceAt(text: string, at: number, length: number): string {
  const dot = text.lastIndexOf(". ", at);
  const notes = text.lastIndexOf(" — ", at);
  const start = Math.max(dot < 0 ? 0 : dot + 2, notes < 0 ? 0 : notes + 3);
  const stop = text.slice(at + length).search(/\.(?=\s|,|$)/);
  return text.slice(start, stop < 0 ? text.length : at + length + stop);
}

/** `text` with each bare figure it recognises softened in place into an
 *  estimate. Nothing else changes; worded twice, it reads the same. */
export function softenFrequency(text: string): string {
  if (!QUICK.test(text)) return text;
  return text.replace(FIGURE, (whole: string, usually: string | undefined, about: string | undefined, amount: string | undefined, orSo: string | undefined, perHour: string | undefined, _hourly: string | undefined, at: number, all: string) => {
    if (usually || about || orSo || HEDGED_BEFORE.test(all.slice(0, at)) || EXACT_OR_HEDGED.test(sentenceAt(all, at, whole.length))) return whole;
    // "About" for a single figure: not a range, "few" or "two or three".
    const single = amount ? !/ to |^few/i.test(amount) : perHour ? /^(?:once|twice)$/i.test(perHour) : false;
    const startsSentence = at === 0 || /(?:[.!?;:] | — )$/.test(all.slice(0, at)) && /^[A-Z]/.test(whole);
    const said = copy.plan.transit.often(whole.charAt(0).toLowerCase() + whole.slice(1), single);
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

/** A short natural word for the ride, for the sentence after its words
 *  ("this bus", "this train"): a whole line label reads badly there. */
const rideWord = (head: string): string =>
  /\bbus\b|shuttle/i.test(head) ? "bus" : /ropeway|gondola/i.test(head) ? "ropeway" : /cable car/i.test(head) ? "cable car" : /ferry|boat|\bship\b|sailing/i.test(head) ? "boat" : "train";

/** The hours a note gives with a figure, each `[from, to]` (to null: no end
 *  given), "from 6:00 to 11:00 and from 15:00 to 20:00" as two. */
type Hours = [string, string | null][];

/** One ride of a hop that its time of day needs a sentence for. */
export interface RideHours {
  /** The line, as the ride's words name it. */
  line: string;
  /** Hours its own note gives, when the ride sets out outside them. */
  outside: Hours | null;
  /** The sentence that follows the ride's own words; none for a ride
   *  outside its note's own hours, which is said once, as a day problem. */
  say: string | null;
  /** Where the ride's own words end in the text. */
  end: number;
}

/** The door's own words around the rides ("Walk 5 min to Kyoto, … , walk
 *  10 min"), as patterns, so a ride's own words can be told from them. */
const DOOR = (() => {
  const [pre, tail] = copy.plan.transit.door(0, "\u0000", "\u0001", 0).split("\u0001");
  const [a, b] = pre.split("\u0000");
  return { pre: new RegExp(`^${esc(a).replace("0", "\\d+")}[^,]*?${esc(b)}`), tail: new RegExp(`${esc(tail).replace("0", "\\d+")}`, "g") };
})();

/** A note's hours in words: "from 9:00 to 17:15 and from …". */
const hoursSaid = (hours: Hours): string => {
  const [first, ...more] = hours.map(([f, t]) => copy.plan.transit.hoursRange(f, t));
  return copy.plan.transit.hoursWords(first, ...more);
};

const inside = (hours: Hours, at: number): boolean =>
  hours.some(([f, t]) => {
    const from = minOf(f);
    if (t == null) return at >= from;
    const to = minOf(t);
    // Both ends are inside (a ride at 17:15 on "to 17:15" runs). Hours past
    // midnight ("6:00 to 0:30") wrap.
    return to >= from ? at >= from && at <= to : at >= from || at <= to;
  });

/** Each ride of `text` (a ride's line, or a hop's whole words) that a ride
 *  setting out at `leavesMin` needs a sentence for. */
export function rideHours(text: string, leavesMin: number): RideHours[] {
  if (!QUICK.test(text)) return [];
  const out: RideHours[] = [];
  const join = copy.plan.transit.legJoin;
  // The rides, split where one ends and the next begins: a note's own
  // ", then " ("the ropeway, then the mini cable car") stays with its ride.
  const segments: { text: string; at: number }[] = [];
  let pos = 0;
  for (const part of text.split(join)) {
    const last = segments[segments.length - 1];
    if (last && !part.includes(" → ")) last.text += join + part;
    else segments.push({ text: part, at: pos });
    pos += part.length + join.length;
  }
  segments.forEach(({ text: segment, at: segStart }, k) => {
    // The ride's own words: without the walk to the first station or from the last.
    const ownStart = k === 0 ? (DOOR.pre.exec(segment)?.[0].length ?? 0) : 0;
    let ownEnd = segment.length;
    if (k === segments.length - 1) {
      const tails = [...segment.matchAll(DOOR.tail)];
      if (tails.length) ownEnd = tails[tails.length - 1].index!;
    }
    const own = segment.slice(ownStart, ownEnd);
    const arrow = own.indexOf(" → ");
    if (arrow < 0) return;
    const head = own.slice(0, arrow);
    const line = head.slice(0, Math.max(0, head.lastIndexOf(" · "))) || head;
    const notesAt = own.indexOf(" — ");
    if (notesAt < 0) return;
    FIGURE.lastIndex = 0;
    const m = FIGURE.exec(own.slice(notesAt));
    if (!m) return;
    const at = notesAt + m.index;
    const sentence = sentenceAt(own, at, m[0].length);
    // A figure for another way ("A direct bus, about once an hour, is another way"): not this ride's.
    if (ALTERNATIVE.test(sentence)) return;
    const ranges = [...sentence.matchAll(new RegExp(String.raw`(?:\bfrom )?(${CLOCK}) to (${CLOCK})`, "g"))].map((x): [string, string | null] => [x[1], x[2]]);
    const startOnly = ranges.length ? null : new RegExp(String.raw`\bfrom (${CLOCK})`).exec(sentence);
    const hours: Hours = ranges.length ? ranges : startOnly ? [[startOnly[1], null]] : [];
    // A ride that runs all day has no hour to say anything about.
    if (ALL_DAY.test(own.slice(notesAt))) return;
    // Hours that change with the season or the day: nothing is decided.
    if (hours.length && SEASONAL.test(sentence)) return;
    const end = segStart + ownStart + own.length;
    if (hours.length && !inside(hours, leavesMin)) {
      out.push({ line, outside: hours, say: null, end });
      return;
    }
    // A last run or closing the note names: never decided (a note can give
    // one per direction), only pointed at.
    const notes = own.slice(notesAt);
    const lasts = [...notes.matchAll(/\b(?:last|closes?|closing)\b[^.;]*/gi)].flatMap((x) => [...x[0].matchAll(new RegExp(CLOCK, "g"))].map((c) => minOf(c[0])));
    // The kind from the line and its stops ("Asahiyama Zoo bus stop").
    const about = own.slice(0, notesAt);
    const window = OFTEN_HOURS[kindOf(about, m[3])];
    // Boundaries (one rule, here and in `inside`): a ride at exactly the
    // first or the last time of its hours, or exactly at a last run the
    // note names, is inside; a minute either side is outside.
    const late = leavesMin > window.until && !hours.some(([, t]) => t != null);
    const early = leavesMin < window.from && !hours.length;
    const ride = rideWord(about);
    if (lasts.length && (late || leavesMin > Math.min(...lasts))) out.push({ line, outside: null, say: copy.plan.transit.oftenNoteLast(ride), end });
    else if (late || early) out.push({ line, outside: null, say: copy.plan.transit.oftenDaytime(ride, late), end });
  });
  return out;
}

/** A hop's stored words as shown for a ride setting out at `leavesMin`:
 *  softened, each ride that needs one followed by its sentence. */
export function frequencyAt(text: string, leavesMin: number | null): string {
  const soft = softenFrequency(text);
  if (leavesMin == null) return soft;
  let out = soft;
  for (const r of rideHours(soft, leavesMin).filter((x) => x.say).reverse()) {
    const before = out.slice(0, r.end);
    out = `${before}${/[.!?]$/.test(before) ? "" : "."} ${r.say}${out.slice(r.end)}`;
  }
  return out;
}

/** The rides of a hop outside the hours their own notes give: a problem
 *  with the day, for its warnings. */
export const rideHoursProblems = (text: string | null, leavesMin: number | null): { line: string; hours: string; at: string }[] =>
  text == null || leavesMin == null ? [] : rideHours(softenFrequency(text), leavesMin).flatMap((r) => (r.outside ? [{ line: r.line, hours: hoursSaid(r.outside), at: clock(leavesMin) }] : []));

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
  items.map((it, i) => (it.arriveDetail ? frequencyAt(it.arriveDetail, plannedLeaves(items, i)) : null));

/** When the ride to a planned stop sets out: as the stop before it ends. */
const plannedLeaves = (items: { startMin: number; endMin: number }[], i: number) => (i > 0 ? items[i - 1].endMin : items[i].startMin);

/** Bento Man's day warnings for rides outside their own notes' hours
 *  (`copy.plan.warnings.rideOutsideHours`), in a planned day's order. */
export const plannedRideHoursWarnings = (items: { name: string; startMin: number; endMin: number; arriveDetail: string | null }[]): string[] =>
  items.flatMap((it, i) => rideHoursProblems(it.arriveDetail, plannedLeaves(items, i)).map((p) => copy.plan.warnings.rideOutsideHours(it.name, p.line, p.hours, p.at)));
