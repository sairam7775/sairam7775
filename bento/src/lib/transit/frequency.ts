/** How often a line runs, where a ride's note says so ("Every 15 minutes.",
 *  "two or three an hour"). Bento holds these as typical daytime gaps, not
 *  timetables, so they are said as an estimate ("usually about every 15
 *  minutes by day"), and at an hour they aren't known to hold for (early
 *  morning, late evening, after a last departure the note names) not said
 *  at all: the figure gives way to one plain sentence to check the
 *  timetable. Real departure times ("at 9:00 and 15:00") are never touched.
 *
 *  Notes are free text in the database (`station_edges.note`), so this reads
 *  the seeds' shapes; `frequency.test.ts` runs every seed note through it. A
 *  new shape of figure in a note needs a case here. Worded twice, a text
 *  reads the same. */
import { copy } from "@/copy";

/** The hours a figure with none of its own is taken to hold for: Bento's
 *  earliest set-out for a timed ride (`travel-day.ts`) to the evening. An
 *  assumption, said in the words ("by day"). */
export const OFTEN_FROM_MIN = 7 * 60;
export const OFTEN_UNTIL_MIN = 21 * 60;

const NUM = String.raw`\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|thirty|forty|sixty|ninety`;
const CLOCK = String.raw`\d{1,2}:\d{2}`;
/** One figure: "(each) (usually) (about) every … (or so)", "… an hour" or
 *  "hourly", with the hours it gives right after it, if any. */
const CLAUSE = new RegExp(
  String.raw`\b(each )?(usually )?(about )?(?:every (few (?:minutes|hours)|(?:${NUM})(?: to (?:${NUM}))? (?:minutes|hours)|half (?:an )?hour|hour)(?: or so)?|(once|twice|(?:${NUM})(?: or (?:${NUM}))?) an hour|(hourly))( by day| in the day(?:time)?| from (${CLOCK})(?: to (${CLOCK}))?)?`,
  "gi",
);
/** Cheaply: could the text hold a figure at all? */
const QUICK = /every|an hour|hourly/i;
const SENTENCE_END = /\.(?=\s|,|$)/g;
const NOTES_START = " — ";
const UNKNOWN = [copy.plan.transit.oftenUnknown(true), copy.plan.transit.oftenUnknown(false)];

const minOf = (clock: string) => Number(clock.split(":")[0]) * 60 + Number(clock.split(":")[1]);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Where the sentence (or the leg's line) holding `at` starts and ends. */
function sentenceAround(text: string, at: number, end: number): [number, number] {
  const join = copy.plan.transit.legJoin;
  const start = Math.max(0, text.lastIndexOf(". ", at - 1) + 2, text.lastIndexOf(NOTES_START, at - 1) + NOTES_START.length, text.lastIndexOf(join, at - 1) + join.length);
  SENTENCE_END.lastIndex = end;
  const stops = [SENTENCE_END.exec(text)?.index, text.indexOf(NOTES_START, end), text.indexOf(join, end)].filter((i): i is number => i != null && i >= 0);
  return [start, stops.length ? Math.min(...stops) : text.length];
}

/** Where one leg's line starts and ends: the once-per-leg sentence goes in it once. */
function legAround(text: string, at: number): [number, number] {
  const join = copy.plan.transit.legJoin;
  const start = text.lastIndexOf(join, at - 1);
  const end = text.indexOf(join, at);
  return [start < 0 ? 0 : start + join.length, end < 0 ? text.length : end];
}

/** `text` (a ride's note, its line, or a hop's whole detail) with each
 *  figure for how often it runs said as a daytime estimate; with
 *  `leavesMin`, the time the ride sets out, one at an hour it isn't known
 *  for is taken out, and the leg says once to check the timetable. */
export function frequencyWords(text: string, leavesMin: number | null): string {
  // Most lines say nothing of how often they run: no work for them.
  if (!QUICK.test(text)) return text;
  let out = text;
  let pos = 0;
  for (;;) {
    CLAUSE.lastIndex = pos;
    const m = CLAUSE.exec(out);
    if (!m) return out;
    const [whole, each, , about, amount, perHour, hourly, when, from, to] = m;
    const at = m.index;
    const end = at + whole.length;
    const before = out.slice(0, at);
    const after = out.slice(end);
    const atStart = at === 0 || /(?:[.!?];? | — )$/.test(before) || before.endsWith(copy.plan.transit.legJoin);
    const [sStart, sEnd] = sentenceAround(out, at, end);
    // The rest of its sentence: hours given there ("Hourly from Shin-Aomori,
    // 10:00 to 17:00") and a last departure it names ("the last leaves the
    // airport at 19:05").
    const rest = out.slice(sStart, at) + out.slice(end, Math.max(end, sEnd));
    const range = new RegExp(String.raw`(${CLOCK}) to (${CLOCK})`).exec(rest);
    const lastAt = rest.search(/\blast\b/i);
    const lasts = lastAt < 0 ? [] : [...rest.slice(lastAt).matchAll(new RegExp(CLOCK, "g"))].map((x) => minOf(x[0]));
    const startMin = from ? minOf(from) : range ? minOf(range[1]) : OFTEN_FROM_MIN;
    const endMin = to ? minOf(to) : range ? minOf(range[2]) : Math.min(OFTEN_UNTIL_MIN, ...lasts);

    if (leavesMin == null || (leavesMin >= startMin && leavesMin <= endMin)) {
      const single = amount ? !/ to |^few/i.test(amount) : perHour ? /^(?:once|twice)$/i.test(perHour) : false;
      const core = amount ? `every ${amount.toLowerCase()}` : perHour ? `${perHour.toLowerCase()} an hour` : hourly.toLowerCase();
      const hours = from ? copy.plan.transit.oftenHours(from, to ?? null) : range || (when && !/day/i.test(when)) ? "" : copy.plan.transit.oftenByDay;
      const said = `${each ? "each " : ""}${copy.plan.transit.often(core, Boolean(about) || single, hours)}`;
      const shown = atStart ? cap(said) : said;
      out = before + shown + after;
      pos = at + shown.length;
      continue;
    }

    const [legStart, legEnd] = legAround(out, at);
    const unknown = UNKNOWN.some((u) => out.slice(legStart, legEnd).includes(u)) ? null : copy.plan.transit.oftenUnknown(leavesMin > endMin);
    if (atStart) {
      // A sentence of its own goes whole; otherwise what follows the figure
      // ("; the Special Rapid…", " from Shin-Aomori, 10:00 to 17:00") is
      // made a sentence of its own.
      if (after.startsWith(".")) {
        const restOf = after.slice(1);
        const next = restOf.replace(/^ /, "");
        out = unknown ? before + unknown + restOf : /^[A-Z¥0-9]/.test(next) || !before ? before + next : before.trimEnd() + next;
      } else {
        out = before + (unknown ? `${unknown} ` : "") + cap(after.replace(/^[;:,]?\s*/, ""));
      }
      pos = at;
      continue;
    }
    // Inside a sentence: the figure and what joined it go, and the sentence
    // to check follows the sentence it was in.
    const lead = /[,;]?\s*$/.exec(before)!;
    const kept = before.slice(0, lead.index);
    const trail = lead[0].includes(",") && after.startsWith(",") ? after.slice(1) : after;
    out = kept + trail;
    pos = kept.length;
    if (!unknown) continue;
    const [, legEndNow] = legAround(out, pos);
    SENTENCE_END.lastIndex = pos;
    const stop = SENTENCE_END.exec(out);
    const notesAt = out.indexOf(NOTES_START, pos);
    const bound = Math.min(legEndNow, notesAt < 0 ? out.length : notesAt);
    out = stop && stop.index < bound
      ? `${out.slice(0, stop.index + 1)} ${unknown}${out.slice(stop.index + 1)}`
      : `${out.slice(0, bound)}. ${unknown}${out.slice(bound)}`;
  }
}

/** A saved stop, with the way it was reached as saved. */
interface SavedStop {
  sortOrder: number;
  startMin: number | null;
  durationMin: number | null;
  arriveMinutes: number | null;
  arriveDetail: string | null;
}

/** A saved day's stops with each way there worded for when it sets out (the
 *  stop before it ends, or the stop's start less the ride), so a day saved
 *  before this wording, or re-timed since, reads as a day planned now. For
 *  showing only: the stored text is part of the day's base (`dayBase`), which
 *  the database compares before a write, so the state keeps it as stored.
 *  The day box (`buildTripView`) and the download and shared sheet
 *  (`planDocument`) both use it, so they agree. */
export function savedFrequencyWords<T extends SavedStop>(items: T[]): T[] {
  const ordered = [...items].sort((a, b) => a.sortOrder - b.sortOrder);
  return items.map((it) => {
    if (!it.arriveDetail) return it;
    const prev = ordered[ordered.indexOf(it) - 1];
    const leaves = prev?.startMin != null && prev.durationMin != null
      ? prev.startMin + prev.durationMin
      : it.startMin != null && it.arriveMinutes != null ? it.startMin - it.arriveMinutes : null;
    const arriveDetail = frequencyWords(it.arriveDetail, leaves);
    return arriveDetail === it.arriveDetail ? it : { ...it, arriveDetail };
  });
}
