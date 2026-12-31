/** How often a line runs is a daytime estimate from a ride's note, never a
 *  timetable. A note is never cut or reordered: a figure it recognises is
 *  softened in place, and one sentence is added on display when the ride's
 *  hour needs it. Real departure times stay exact. */
import { describe, expect, it } from "vitest";
import { copy } from "@/copy";
import { followHop } from "@/lib/engine/timed-rides";
import type { TravelLeg } from "@/lib/engine/types";
import { describeLeg } from "../describe";
import { busLinesAt, frequencyAt, OFTEN_HOURS, plannedArriveWords, plannedRideHoursWarnings, rideHours, rideHoursProblems, softenFrequency } from "../frequency";
import { edges, stations } from "../seed";
import type { Edge, RouteLeg, Station } from "../types";

const hm = (t: string) => Number(t.split(":")[0]) * 60 + Number(t.split(":")[1]);
const station = (id: string, name: string): Station => ({ id, name, lines: [] });
const legOf = (notes: string[], line = "JR Kyoto Line · Special Rapid", mode: RouteLeg["mode"] = "rail"): RouteLeg => ({
  mode, line, operator: "jr-west", from: station("kyoto", "Kyoto"), to: station("osaka", "Osaka"),
  stops: 3, minutes: 29, fareJpy: 580, fareExact: true, fareRun: null, unpriced: false, rides: [], notes,
});
const SPECIAL_RAPID = "IC card, no reservation. Every 15 minutes.";
const RAPID = "JR Kyoto Line · Special Rapid";
const LATE = (ride = "train") => copy.plan.transit.oftenDaytime(ride, true);
const EARLY = (ride = "train") => copy.plan.transit.oftenDaytime(ride, false);
/** The sentences a ride's words need at `t`, in order. */
const caveatsOf = (text: string, t: string) => rideHours(softenFrequency(text), hm(t)).flatMap((r) => (r.say ? [r.say] : []));
/** The words of a note, every one of them in order: what softening may not lose. */
const wordsOf = (s: string) => s.replace(/\busually\b|\babout\b/gi, " ").match(/[\p{L}\p{N}:¥,]+/gu)!.map((w) => w.toLowerCase());

/** Any figure for how often a ride runs, as the seeds write them. */
const FIGURE = /\bevery (?:few|\d+|one|two|three|four|five|six|ten|fifteen|twenty|thirty|half)\b|\bhourly\b|\b(?:once|twice|one|two|three|four|five|six|\d+) an hour\b/gi;
/** Words that hint at a figure: notes with these that aren't recognised are listed for a human. */
const HINT = /\bapart\b|\ban hour\b|\bhourly\b|\bevery (?:few|\d+|one|two|three|four|five|six|ten|fifteen|twenty|thirty|half)\b/i;

describe("softening a note", () => {
  it("softens each of the seeds' shapes in place, and loses no word of the note", () => {
    const notes = [
      "Every 15 minutes.",
      "Every few minutes.",
      "Every 10 to 15 minutes.",
      "Every half hour or so.",
      "Every 10 minutes or so; the Special Rapid stops less and is a few minutes quicker.",
      "¥500 one way, ¥700 return, every 15 minutes from 9:00 to 17:15.",
      "A 3-minute ride every 15 minutes from 10:00; ¥1,800 return.",
      "From stop 18, every 30 to 60 minutes.",
      "Every 25 to 55 minutes by day. Pay ¥280 as you board.",
      "Every 30 to 90 minutes in the day; the last direct bus back passes at about 19:28.",
      "A direct bus, about once an hour, is another way.",
      "From bay 4, two or three an hour; fewer from 31 December to 3 January.",
      "Hourly from Shin-Aomori, 10:00 to 17:00, with extra runs on set days.",
      "About once an hour on weekdays, the last down from the summit before 17:00; more at weekends and in school holidays.",
      "About every 30 minutes, non-stop; the last leaves the airport at 19:05 and the port at 18:10.",
      "The ropeway to the middle station, then the mini cable car, each every 15 minutes; ¥2,100 return.",
      // Shapes no seed has yet: nothing in them may go.
      "Every 15 minutes until 23:00.",
      "Every 20 minutes in summer, hourly in winter.",
    ];
    const soft = notes.map(softenFrequency);
    expect(soft).toEqual([
      "Usually about every 15 minutes.",
      "Usually every few minutes.",
      "Usually every 10 to 15 minutes.",
      // Already hedged: left as written.
      "Every half hour or so.",
      "Every 10 minutes or so; the Special Rapid stops less and is a few minutes quicker.",
      "¥500 one way, ¥700 return, usually about every 15 minutes from 9:00 to 17:15.",
      "A 3-minute ride usually about every 15 minutes from 10:00; ¥1,800 return.",
      "From stop 18, usually every 30 to 60 minutes.",
      "Usually every 25 to 55 minutes by day. Pay ¥280 as you board.",
      "Usually every 30 to 90 minutes in the day; the last direct bus back passes at about 19:28.",
      "A direct bus, about once an hour, is another way.",
      "From bay 4, usually two or three an hour; fewer from 31 December to 3 January.",
      "Usually hourly from Shin-Aomori, 10:00 to 17:00, with extra runs on set days.",
      "About once an hour on weekdays, the last down from the summit before 17:00; more at weekends and in school holidays.",
      "About every 30 minutes, non-stop; the last leaves the airport at 19:05 and the port at 18:10.",
      "The ropeway to the middle station, then the mini cable car, each usually about every 15 minutes; ¥2,100 return.",
      "Usually about every 15 minutes until 23:00.",
      "Usually about every 20 minutes in summer, usually hourly in winter.",
    ]);
    soft.forEach((s, i) => expect(wordsOf(s), notes[i]).toEqual(wordsOf(notes[i])));
  });

  it("never softens a figure that already hedges or is exact", () => {
    for (const n of [
      "Typically every 15 minutes.",
      "Usually about every hour on the hour.",
      "Every hour on the hour.",
      "Every 30 minutes, at :05 and :35.",
      "Only every two hours.",
      "Around every 20 minutes.",
      "About every 30 minutes.",
    ]) expect(softenFrequency(n), n).toBe(n);
  });

  it("leaves a shape it doesn't recognise exactly as written", () => {
    for (const n of [
      "Unreserved. Only some Hikari stop at Odawara, about two hours apart, so choose your train first. Nozomi don't stop.",
      "Buses are one to two and a half hours apart: 6:40, 8:40 and 10:20 in the morning.",
      "About ten a day. Seats can be reserved for a little more.",
    ]) {
      expect(softenFrequency(n)).toBe(n);
      for (const t of [hm("08:00"), hm("23:59")]) expect(frequencyAt(n, t)).toBe(n);
    }
  });

  it("reads the same when softened twice, and loses no word of any seed note", () => {
    for (const e of edges) {
      if (!e.note) continue;
      const once = softenFrequency(e.note);
      expect(softenFrequency(once), e.note).toBe(once);
      expect(wordsOf(once), e.note).toEqual(wordsOf(e.note));
      // Every figure is said as approximate: softened here, or hedged by the note itself.
      for (const m of once.matchAll(FIGURE)) expect(`${once.slice(0, m.index).toLowerCase()}|${once.slice(m.index)}`, e.note).toMatch(/(?:usually|about|around|typically|only) (?:about )?(?:each )?(?:\w+ or )?\|| or so\b/);
    }
  });

  it("shows a route line softened, with no time of day and nothing added", () => {
    const line = describeLeg(legOf([SPECIAL_RAPID]), "exact");
    expect(line).toMatch(/— IC card, no reservation\. Usually about every 15 minutes\.$/);
  });
});

describe("the sentence for the hour", () => {
  const line = describeLeg(legOf([SPECIAL_RAPID]), "exact");

  it("adds nothing by day, and the daytime caveat late or early, naming the ride and keeping the figure", () => {
    expect(frequencyAt(line, hm("08:00"))).toBe(line);
    expect(frequencyAt(line, hm("22:30"))).toBe(line);
    expect(frequencyAt(line, hm("23:30"))).toBe(`${line} ${LATE()}`);
    expect(frequencyAt(line, hm("05:30"))).toBe(`${line} ${EARLY()}`);
    expect(LATE()).toMatch(/may run less often/);
    // A short natural word for the ride, never the whole line label.
    expect(LATE()).toContain("this train");
    expect(LATE()).not.toContain(RAPID);
  });

  it("goes by kind of ride: a city train runs later than a local train or a bus", () => {
    const at = (name: string, mode: RouteLeg["mode"], note: string, t: string) => caveatsOf(describeLeg(legOf([note], name, mode), "exact"), t);
    expect(at("Nishitetsu Tenjin Omuta Line", "rail", "Every few minutes.", "21:30")).toEqual([]);
    expect(at("Sonic", "rail", "Unreserved. Every half hour or so.", "21:30")).toEqual([LATE("train")]);
    expect(at("Sonic", "rail", "Unreserved. Every half hour or so.", "20:30")).toEqual([]);
    expect(at("Naha Bus 2", "bus", "Every 25 to 55 minutes by day.", "19:30")).toEqual([LATE("bus")]);
    expect(at("Naha Bus 2", "bus", "Every 25 to 55 minutes by day.", "06:15")).toEqual([EARLY("bus")]);
    expect(at("JR Miyajima Ferry", "ferry", "Every 15 minutes.", "19:30")).toEqual([LATE("boat")]);
    expect(OFTEN_HOURS.frequentRail.until).toBeGreaterThan(OFTEN_HOURS.rail.until);
    expect(OFTEN_HOURS.rail.until).toBeGreaterThan(OFTEN_HOURS.road.until);
  });

  it("raises a ride outside its note's own hours once, as a problem with the day, not in the way-there line", () => {
    const problem = (line: string, hours: string, at: string, early = false) => [{ line, hours, at, early }];
    const ropeway = describeLeg(legOf(["¥500 one way, ¥700 return, every 15 minutes from 9:00 to 17:15. Closes for some days each winter."], "Senkoji ropeway"), "exact");
    for (const t of ["08:00", "12:00", "17:30"]) expect(frequencyAt(ropeway, hm(t)), t).toBe(ropeway);
    expect(rideHoursProblems(ropeway, hm("17:30"))).toEqual(problem("Senkoji ropeway", "from 09:00 to 17:15", "17:30"));
    expect(rideHoursProblems(ropeway, hm("12:00"))).toEqual([]);
    // Only a start: before it, the problem; late, the ropeway's daytime pattern.
    const hakodate = describeLeg(legOf(["A 3-minute ride every 15 minutes from 10:00; ¥1,800 return."], "Mount Hakodate Ropeway"), "exact");
    expect(rideHoursProblems(hakodate, hm("08:00"))).toEqual(problem("Mount Hakodate Ropeway", "from 10:00", "08:00", true));
    expect(caveatsOf(hakodate, "08:00")).toEqual([]);
    expect(caveatsOf(hakodate, "12:00")).toEqual([]);
    expect(caveatsOf(hakodate, "19:30")).toEqual([LATE("ropeway")]);
    expect(rideHoursProblems(hakodate, hm("19:30"))).toEqual([]);
    // Hours given elsewhere in the figure's sentence.
    const loop = describeLeg({ ...legOf(["One way round the loop. Hourly from Shin-Aomori, 10:00 to 17:00, with extra runs on set days."], "Nebutan shuttle bus", "bus"), from: station("nebutan-shin-aomori", "Shin-Aomori East Exit (Nebutan bus)") }, "exact");
    expect(rideHoursProblems(loop, hm("17:30"))).toEqual(problem("Nebutan shuttle bus", "from 10:00 to 17:00", "17:30"));
    expect(caveatsOf(loop, "17:30")).toEqual([]);
  });

  it("counts a ride at exactly the opening or the closing time as inside, for a note's hours and for each kind's daytime hours", () => {
    const ropeway = describeLeg(legOf(["Every 15 minutes from 9:00 to 17:15."], "Senkoji ropeway"), "exact");
    expect(["08:59", "09:00", "17:15", "17:16"].map((t) => rideHoursProblems(ropeway, hm(t)).length)).toEqual([1, 0, 0, 1]);
    const startOnly = describeLeg(legOf(["Every 15 minutes from 10:00."], "Mount Hakodate Ropeway"), "exact");
    expect(["09:59", "10:00"].map((t) => rideHoursProblems(startOnly, hm(t)).length)).toEqual([1, 0]);
    const kinds: [string, RouteLeg["mode"], string, string, string][] = [
      // [line, mode, note, first inside, last inside]
      ["Nishitetsu Tenjin Omuta Line", "rail", "Every few minutes.", "06:00", "23:00"],
      ["Sonic", "rail", "Unreserved. Every 30 minutes.", "06:00", "21:00"],
      ["Naha Bus 2", "bus", "Every 25 to 55 minutes.", "06:30", "19:00"],
    ];
    for (const [name, mode, note, first, last] of kinds) {
      const leg = describeLeg(legOf([note], name, mode), "exact");
      const said = (t: number) => rideHours(softenFrequency(leg), t).length;
      expect([said(hm(first) - 1), said(hm(first)), said(hm(last)), said(hm(last) + 1)], name).toEqual([1, 0, 0, 1]);
    }
    expect([OFTEN_HOURS.frequentRail, OFTEN_HOURS.rail, OFTEN_HOURS.road].map((h) => [h.from, h.until])).toEqual([[hm("06:00"), hm("23:00")], [hm("06:00"), hm("21:00")], [hm("06:30"), hm("19:00")]]);
    // A last run the note names: at exactly that time, nothing yet.
    const bus = describeLeg(legOf(["Every 30 minutes; the last leaves at 18:10."], "Test Bus", "bus"), "exact");
    expect(["18:10", "18:11"].map((t) => caveatsOf(bus, t).length)).toEqual([0, 1]);
  });

  it("calls the ride by a short word from its line and stops, a bus before a ropeway it goes to", () => {
    const word = (line: string, to: string, note: string) => caveatsOf(describeLeg({ ...legOf([note], line, "bus"), to: station("x", to) }, "exact"), "23:30");
    expect(word("Chuo Bus · Tenguyama Ropeway Line (9)", "Tenguyama Ropeway", "Every 20 minutes.")).toEqual([LATE("bus")]);
    expect(word("Asahikawa Denkikido · Asahiyama Zoo Line (41, 47)", "Asahiyama Zoo bus stop", "Every 30 minutes.")).toEqual([LATE("bus")]);
    expect(word("Mount Moiwa Ropeway and Mini Cable Car", "Moiwa summit", "Every 15 minutes.")).toEqual([LATE("ropeway")]);
    expect(word("JR Miyajima Ferry", "Miyajima", "Every 15 minutes.")).toEqual([LATE("boat")]);
  });

  it("goes by when each ride is boarded: the leave time plus the walks and rides before it", () => {
    const hop = "Walk 25 min to Onomichi, Walk · Onomichi → Senkoji ropeway (foot) · 15 min, then Senkoji ropeway · Senkoji ropeway (foot) → Senkoji ropeway (top) · nonstop · 3 min · ¥500 — ¥500 one way, ¥700 return, every 15 minutes from 9:00 to 17:15., walk 2 min";
    // Setting out at 16:40, it is boarded at 17:20: past closing.
    expect(rideHoursProblems(hop, hm("16:40"))).toEqual([{ line: "Senkoji ropeway", hours: "from 09:00 to 17:15", at: "17:20", early: false }]);
    expect(rideHoursProblems(hop, hm("16:30"))).toEqual([]);
    // Setting out at 08:30, it is boarded at 09:10: open by then.
    expect(rideHoursProblems(hop, hm("08:30"))).toEqual([]);
    expect(rideHoursProblems(hop, hm("08:00"))).toEqual([{ line: "Senkoji ropeway", hours: "from 09:00 to 17:15", at: "08:40", early: true }]);
  });

  it("reads a range given for one stop (\"Hourly from Shin-Aomori, 10:00 to 17:00\") as that stop's departures only", () => {
    const note = "One way round the loop; ¥300 a ride. Hourly from Shin-Aomori, 10:00 to 17:00, with extra runs on set days.";
    const from = (name: string) => describeLeg({ ...legOf([note], "Nebutan shuttle bus", "bus"), from: station("x", name), to: station("y", "Next stop") }, "exact");
    expect(rideHoursProblems(from("Shin-Aomori East Exit (Nebutan bus)"), hm("17:30"))).toEqual([{ line: "Nebutan shuttle bus", hours: "from 10:00 to 17:00", at: "17:30", early: false }]);
    // Elsewhere on the loop, the 17:00 from Shin-Aomori is still on its way: nothing is decided.
    expect(rideHoursProblems(from("Aomori Museum of Art"), hm("17:11"))).toEqual([]);
    expect(caveatsOf(from("Aomori Museum of Art"), "17:11")).toEqual([]);
    // Late, the stop's own window can't decide, so the bus's daytime hours speak, calmly.
    expect(caveatsOf(from("Aomori Museum of Art"), "19:30")).toEqual([LATE("bus")]);
    expect(caveatsOf(from("Aomori Museum of Art"), "23:59")).toEqual([LATE("bus")]);
    expect(rideHoursProblems(from("Aomori Museum of Art"), hm("23:59"))).toEqual([]);
  });

  it("counts a ride time given in hours and minutes (\"1h 05m\") before the next ride", () => {
    const hop = "Walk 5 min to Haneda, Flight · Haneda → Shonai · 1h 05m flight, plus about 1h 20m at the airports, then Test Ropeway · Foot → Top · nonstop · 3 min · ¥500 — Every 15 minutes from 9:00 to 17:15., walk 2 min";
    // 16:00 + 5 + 65 = 17:10, inside; 16:10 + 70 = 17:20, outside.
    expect(rideHoursProblems(hop, hm("16:00"))).toEqual([]);
    expect(rideHoursProblems(hop, hm("16:10"))).toEqual([{ line: "Test Ropeway", hours: "from 09:00 to 17:15", at: "17:20", early: false }]);
  });

  it("never tells someone within 15 minutes of opening to go later: it gives the opening time", () => {
    const ropeway = describeLeg(legOf(["Every 15 minutes from 9:00 to 17:15."], "Senkoji ropeway"), "exact");
    expect(rideHoursProblems(ropeway, hm("08:45"))).toEqual([{ line: "Senkoji ropeway", hours: "from 09:00 to 17:15", at: "08:45", early: true, opensSoon: "09:00", again: false }]);
    expect(rideHoursProblems(ropeway, hm("08:44"))).toEqual([{ line: "Senkoji ropeway", hours: "from 09:00 to 17:15", at: "08:44", early: true }]);
    const soon = copy.plan.fit.rideOpensSoon("Senkoji ropeway", "09:00", "08:45", false);
    expect(soon).toContain("starts at 09:00");
    expect(soon).not.toMatch(/go later/);
    expect(copy.plan.warnings.rideOpensSoon("PEAK", "Senkoji ropeway", "09:00", "08:45", false)).not.toMatch(/go later/i);
    // After a midday gap it resumes, not starts.
    const gap = describeLeg(legOf(["Every 15 minutes from 6:00 to 11:00 and from 15:00 to 20:00."], "Test Line"), "exact");
    expect(rideHoursProblems(gap, hm("14:50"))).toEqual([{ line: "Test Line", hours: "from 06:00 to 11:00 and from 15:00 to 20:00", at: "14:50", early: true, opensSoon: "15:00", again: true }]);
    expect(copy.plan.fit.rideOpensSoon("Test Line", "15:00", "14:50", true)).toMatch(/runs again from 15:00/);
    expect(copy.plan.warnings.rideOpensSoon("Stop", "Test Line", "15:00", "14:50", true)).toMatch(/runs again from 15:00/);
  });

  it("keeps a later ride's caveat when the bus before it is shown with no figure: its allowed wait still counts", () => {
    const hop = `Walk 5 min to Alpha, Test Bus · Alpha → Beta · 9 stops · 10 min, then Test Ropeway · Beta → Top · nonstop · 3 min · ¥500 — Every 15 minutes., walk 2 min. ${copy.plan.warnings.busWaitGuessed("Alpha", "Beta", 30)}`;
    // 18:20: bus boarded 18:55 (in hours), ropeway 19:05 (past 19:00).
    expect(frequencyAt(hop, hm("18:20"))).toContain(LATE("ropeway"));
    // 18:40, later: bus boarded 19:15 (no figure), ropeway 19:25: the caveat stays.
    const later = frequencyAt(hop, hm("18:40"));
    expect(later).toContain(copy.plan.warnings.busTimesLate("Alpha", "Beta", true));
    expect(later).toContain(LATE("ropeway"));
  });

  it("adds a bus's allowed wait to that bus only, not to another whose stop's name starts the same", () => {
    const hop = `Walk 5 min to Alpha, Test Bus · Alpha → Beta · 9 stops · 10 min, then Other Bus · Alpha → Beta East · 3 stops · 10 min, then Test Ropeway · Beta East → Top · nonstop · 3 min · ¥500 — Every 15 minutes., walk 2 min. ${copy.plan.warnings.busWaitGuessed("Alpha", "Beta", 30)}`;
    // 18:00 + 5 + 30 (the first bus's wait) + 10 + 10: the ropeway is boarded at 18:55, inside its hours.
    expect(frequencyAt(hop, hm("18:00"))).not.toContain(LATE("ropeway"));
    // 18:10: boarded at 19:05, past them.
    expect(frequencyAt(hop, hm("18:10"))).toContain(LATE("ropeway"));
  });

  it("counts a bus boarded after midnight on an evening hop as late, not early", () => {
    const hop = `Walk 5 min to Alpha, Test Bus · Alpha → Beta · 9 stops · 10 min, walk 2 min. ${copy.plan.warnings.busWaitGuessed("Alpha", "Beta", 30)}`;
    // 23:50 + 5 + 30 = 00:25 the next day.
    expect(busLinesAt(hop, hm("23:50"))).toEqual([copy.plan.warnings.busTimesLate("Alpha", "Beta", true)]);
  });

  it("words the no-bus-times line by one clock: the bus's own boarding, with the waits allowed before it", () => {
    const guess = (min: number) => copy.plan.warnings.busWaitGuessed("Alpha", "Beta", min);
    const late = copy.plan.warnings.busTimesLate("Alpha", "Beta", true);
    // The bus is the second ride: boarded after the walk and the 20-minute train, then its own 30-minute allowance.
    const hop = `Walk 5 min to Kyoto, Test Line · Kyoto → Alpha · 3 stops · 20 min, then Test Bus · Alpha → Beta · 9 stops · 10 min, walk 2 min. ${guess(30)}`;
    // 18:05 + 5 + 20 + 30 = 19:00: inside the bus hours (the end counts).
    expect(busLinesAt(hop, hm("18:05"))).toEqual([guess(30)]);
    expect(busLinesAt(hop, hm("18:06"))).toEqual([late]);
    expect(frequencyAt(hop, hm("18:06")).endsWith(late)).toBe(true);
    // Not the hop's set-out time: at 18:30 the bus itself is boarded at 19:25.
    expect(busLinesAt(hop, hm("18:30"))).toEqual([late]);
    // Early: before 06:30.
    expect(busLinesAt(hop, hm("05:30"))).toEqual([copy.plan.warnings.busTimesLate("Alpha", "Beta", false)]);
  });

  it("tells someone early to go later, and someone late to go sooner", () => {
    expect(copy.plan.fit.rideOutsideHours("Senkoji ropeway", "from 09:00 to 17:15", "08:00", true)).toMatch(/go later/);
    expect(copy.plan.fit.rideOutsideHours("Senkoji ropeway", "from 09:00 to 17:15", "08:00", true)).not.toMatch(/sooner/);
    expect(copy.plan.fit.rideOutsideHours("Senkoji ropeway", "from 09:00 to 17:15", "19:00", false)).toMatch(/go sooner/);
    expect(copy.plan.warnings.rideOutsideHours("PEAK", "Senkoji ropeway", "from 09:00 to 17:15", "08:00", true)).toMatch(/go later/i);
    expect(copy.plan.warnings.rideOutsideHours("PEAK", "Senkoji ropeway", "from 09:00 to 17:15", "19:00", false)).toMatch(/go sooner/i);
  });

  it("says nothing for the hour on a ride that runs all day", () => {
    for (const note of ["Every 10 minutes, 24 hours a day.", "Every 15 minutes all day.", "Every 20 minutes around the clock."]) {
      const leg = describeLeg(legOf([note], "Test Bus", "bus"), "exact");
      for (const t of ["03:00", "12:00", "23:30"]) expect(caveatsOf(leg, t), `${note} ${t}`).toEqual([]);
    }
  });

  it("reads two ranges, hours past midnight, and decides nothing on seasonal hours", () => {
    const problems = (note: string, t: string) => rideHoursProblems(describeLeg(legOf([note], "Test Line"), "exact"), hm(t));
    const two = "Every 15 minutes from 6:00 to 11:00 and from 15:00 to 20:00.";
    expect(problems(two, "16:00")).toEqual([]);
    expect(problems(two, "13:00")).toEqual([{ line: "Test Line", hours: "from 06:00 to 11:00 and from 15:00 to 20:00", at: "13:00", early: true }]);
    const pastMidnight = "Every 10 minutes from 6:00 to 0:30.";
    expect(problems(pastMidnight, "12:00")).toEqual([]);
    expect(problems(pastMidnight, "00:15")).toEqual([]);
    expect(problems(pastMidnight, "02:00")).toEqual([{ line: "Test Line", hours: "from 06:00 to 00:30", at: "02:00", early: true }]);
    for (const seasonal of ["Every 15 minutes from 9:00 to 17:00 in summer, to 16:00 in winter.", "Every 20 minutes from 8:00 to 18:00 on weekdays."]) {
      for (const t of ["07:00", "12:00", "19:30"]) {
        expect(problems(seasonal, t), `${seasonal} ${t}`).toEqual([]);
        expect(caveatsOf(describeLeg(legOf([seasonal], "Test Line"), "exact"), t), `${seasonal} ${t}`).toEqual([]);
      }
    }
  });

  it("never decides a last run or closing a note names: it points at it", () => {
    const point = (ride: string) => copy.plan.transit.oftenNoteLast(ride);
    const bus = describeLeg(legOf(["About every 30 minutes, non-stop; the last leaves the airport at 19:05 and the port at 18:10."], "Karry Kanko · Airport direct bus", "bus"), "exact");
    expect(caveatsOf(bus, "17:00")).toEqual([]);
    // From the earlier of the two, whichever way the ride goes.
    expect(caveatsOf(bus, "18:30")).toEqual([point("bus")]);
    expect(frequencyAt(bus, hm("19:30"))).toBe(`${bus} ${point("bus")}`);
    const summit = describeLeg(legOf(["About once an hour on weekdays, the last down from the summit before 17:00; more at weekends."], "Yashima summit shuttle", "bus"), "exact");
    expect(caveatsOf(summit, "19:30")).toEqual([point("bus")]);
    expect(caveatsOf(summit, "12:00")).toEqual([]);
    expect(rideHoursProblems(summit, hm("19:30"))).toEqual([]);
  });

  it("keeps real departure times exact, and adds nothing to a ride with no figure", () => {
    const boat = "Two a day in winter, at 9:00 and 15:00, from the north quay. Be aboard 10 minutes before.";
    for (const t of [null, hm("08:00"), hm("23:59")]) expect(frequencyAt(boat, t)).toBe(boat);
  });

  it("gives every ride of a hop that needs one its own sentence, right after that ride's words", () => {
    const cable = describeLeg(legOf(["Every 20 minutes from 9:00 to 17:00."], "Test Cable Car", "rail"), "exact");
    const hop = `Walk 5 min to Kyoto, ${[line, cable].join(copy.plan.transit.legJoin)}, walk 3 min. ${copy.plan.warnings.busWaitGuessed("A", "B", 30)}`;
    const ropeway = describeLeg(legOf(["Every 20 minutes; the last leaves at 21:00."], "Test Ropeway"), "exact");
    const j = copy.plan.transit.legJoin;
    const three = `Walk 5 min to Kyoto, ${[line, cable, ropeway].join(j)}, walk 3 min. ${copy.plan.warnings.busWaitGuessed("A", "B", 30)}`;
    // The cable car outside its own hours is a day problem, not a sentence here.
    // The saved no-bus-times line is worded for the hour too (no figure late).
    expect(frequencyAt(three, hm("23:30"))).toBe(`Walk 5 min to Kyoto, ${line} ${LATE()}${j}${cable}${j}${ropeway} ${copy.plan.transit.oftenNoteLast("ropeway")}, walk 3 min. ${copy.plan.warnings.busTimesLate("A", "B", true)}`);
    // It boards after the walk and the 29-minute train: 00:04, after that evening's close.
    expect(rideHoursProblems(hop, hm("23:30"))).toEqual([{ line: "Test Cable Car", hours: "from 09:00 to 17:00", at: "00:04", early: false }]);
  });

  it("keeps a note's own \", then\" with its ride, and skips a figure for another way", () => {
    const moiwa = describeLeg(legOf(["The ropeway to the middle station, then the mini cable car, each every 15 minutes; ¥2,100 return."], "Mount Moiwa Ropeway and Mini Cable Car"), "exact");
    expect(caveatsOf(moiwa, "19:30")).toEqual([LATE("ropeway")]);
    expect(frequencyAt(moiwa, hm("19:30")).endsWith(`¥2,100 return. ${LATE("ropeway")}`)).toBe(true);
    const arima = describeLeg(legOf(["A direct bus, about once an hour, is another way."], "Shintetsu Arima Line"), "exact");
    expect(caveatsOf(arima, "23:30")).toEqual([]);
  });

  it("reads each ride of a hop by its own kind", () => {
    const bus = describeLeg(legOf(["Pay ¥280 as you board."], "Naha Bus 2", "bus"), "exact");
    const hop = [bus, line].join(copy.plan.transit.legJoin);
    // The city train holds its figure at 21:30; the bus before it has none.
    expect(caveatsOf(hop, "21:30")).toEqual([]);
    expect(caveatsOf(hop, "23:30")).toEqual([LATE()]);
  });

  it("is never stored: a hop inside a day keeps its words as made, whatever the hour", () => {
    const hop: TravelLeg = { mode: "rail", minutes: 49, fareJpy: 580, fareKind: "exact", detail: `Walk 5 min to Kyoto, ${line}, walk 10 min`, lines: [line] };
    expect(followHop(hm("08:00"), hop, "2027-01-20").leg).toBe(hop);
    expect(followHop(hm("23:59"), hop, "2027-01-20").leg).toBe(hop);
  });

  it("reads a planned day's hops at the hour each sets out, with a warning for a ride outside its own hours", () => {
    const detail = `Walk 5 min to Kyoto, ${line}, walk 10 min`;
    const words = plannedArriveWords([
      { startMin: hm("09:00"), endMin: hm("10:00"), arriveDetail: null },
      { startMin: hm("10:50"), endMin: hm("12:00"), arriveDetail: detail },
      { startMin: hm("21:00"), endMin: hm("23:20"), arriveDetail: null },
      { startMin: hm("23:59"), endMin: hm("23:59"), arriveDetail: detail },
    ]);
    expect(words).toEqual([null, detail, null, `Walk 5 min to Kyoto, ${line} ${LATE()}, walk 10 min`]);
    const ropeway = `Walk 1 min to Foot, ${describeLeg(legOf(["Every 15 minutes from 9:00 to 17:15."], "Senkoji ropeway"), "exact")}, walk 2 min`;
    expect(plannedRideHoursWarnings([
      { name: "Jodo-ji", startMin: hm("18:30"), endMin: hm("19:15"), arriveDetail: null },
      { name: "PEAK", startMin: hm("20:00"), endMin: hm("20:20"), arriveDetail: ropeway },
    ])).toEqual([copy.plan.warnings.rideOutsideHours("PEAK", "Senkoji ropeway", "from 09:00 to 17:15", "19:16", false)]);
    // A line resuming after a midday gap, reached just before: "runs again from".
    const gap = `Walk 1 min to Foot, ${describeLeg(legOf(["Every 15 minutes from 6:00 to 11:00 and from 15:00 to 20:00."], "Test Line"), "exact")}, walk 2 min`;
    expect(plannedRideHoursWarnings([
      { name: "Lunch spot", startMin: hm("13:00"), endMin: hm("14:49"), arriveDetail: null },
      { name: "Museum", startMin: hm("15:40"), endMin: hm("16:40"), arriveDetail: gap },
    ])).toEqual([copy.plan.warnings.rideOpensSoon("Museum", "Test Line", "15:00", "14:50", true)]);
  });
});

describe("every seed note, as a traveller reads it", () => {
  const TIMES = ["08:00", "12:00", "19:30", "21:30", "23:59"];
  const name = (id: string) => stations.find((s) => s.id === id)?.name ?? id;
  const lineOf = (e: Edge) => describeLeg({ ...legOf(e.note ? [e.note] : [], e.line, e.mode), from: station(e.from, name(e.from)), to: station(e.to, name(e.to)), fareJpy: 0 }, "exact");

  it("raises a place's own departure window only on rides boarded there, for every seed note that gives one", () => {
    const PLACE = /\b(?:from|leaves|at) ([A-Z][^,;.:]*?),? (?:from )?\d{1,2}:\d{2}/;
    const qualified = edges.filter((e) => e.note && e.note.match(FIGURE) && PLACE.test(e.note));
    expect(qualified.length).toBeGreaterThan(0);
    for (const e of qualified) {
      const place = PLACE.exec(e.note!)![1].toLowerCase();
      const boardsThere = name(e.from).toLowerCase().includes(place);
      // 17:30 is outside "10:00 to 17:00", the one such note so far.
      expect(rideHoursProblems(lineOf(e), hm("17:30")).length > 0, `${e.from} > ${e.to}`).toBe(boardsThere);
    }
    expect(qualified.filter((e) => name(e.from).toLowerCase().includes(PLACE.exec(e.note!)![1].toLowerCase())).length).toBeGreaterThan(0);
  });

  it("matches the reviewed rendering (frequency-notes.txt): read every line after a change", async () => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const e of edges) {
      if (!e.note || !e.note.match(FIGURE)) continue;
      const line = lineOf(e);
      const key = `${e.line}|${e.note}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(`${e.from} > ${e.to}\n  NOTE   ${e.note}`);
      for (const t of TIMES) {
        const says = caveatsOf(line, t);
        const problems = rideHoursProblems(line, hm(t)).map((p) => `PROBLEM ${p.opensSoon ? copy.plan.fit.rideOpensSoon(p.line, p.opensSoon, p.at, p.again === true) : copy.plan.fit.rideOutsideHours(p.line, p.hours, p.at, p.early)}`);
        const added = [...says, ...problems];
        out.push(`  ${t}  ${softenFrequency(e.note)}${added.length ? ` ‖ ${added.join(" ‖ ")}` : ""}`);
      }
    }
    const hedged = new Set<string>();
    const unknown = new Set<string>();
    for (const e of edges) {
      if (!e.note || softenFrequency(e.note) !== e.note) continue;
      if (e.note.match(FIGURE)) hedged.add(e.note);
      else if (HINT.test(e.note)) unknown.add(e.note);
    }
    out.push("", "Already hedged or exact, not softened (read for the hour above, unless about another way):", ...[...hedged].map((n) => `  ${n}`));
    out.push("", "Not recognised, left exactly as written and never read for the hour:", ...[...unknown].map((n) => `  ${n}`));
    await expect(out.join("\n") + "\n").toMatchFileSnapshot("./__snapshots__/frequency-notes.txt");
  });
});
