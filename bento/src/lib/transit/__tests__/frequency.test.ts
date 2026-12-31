/** How often a line runs is a daytime estimate from a ride's note, never a
 *  timetable. A note is never cut or reordered: a figure it recognises is
 *  softened in place, and one sentence is added on display when the ride's
 *  hour needs it. Real departure times stay exact. */
import { describe, expect, it } from "vitest";
import { copy } from "@/copy";
import { followHop } from "@/lib/engine/timed-rides";
import type { TravelLeg } from "@/lib/engine/types";
import { describeLeg } from "../describe";
import { frequencyAt, OFTEN_HOURS, plannedArriveWords, plannedRideHoursWarnings, rideHours, rideHoursProblems, softenFrequency } from "../frequency";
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
const LATE = (line = RAPID) => copy.plan.transit.oftenDaytime(line, true);
const EARLY = (line = RAPID) => copy.plan.transit.oftenDaytime(line, false);
/** The sentences a ride's words need at `t`, in order. */
const caveatsOf = (text: string, t: string) => rideHours(softenFrequency(text), hm(t)).map((r) => r.say);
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
    expect(LATE()).toContain(RAPID);
  });

  it("goes by kind of ride: a city train runs later than a local train or a bus", () => {
    const at = (name: string, mode: RouteLeg["mode"], note: string, t: string) => caveatsOf(describeLeg(legOf([note], name, mode), "exact"), t);
    expect(at("Nishitetsu Tenjin Omuta Line", "rail", "Every few minutes.", "21:30")).toEqual([]);
    expect(at("Sonic", "rail", "Unreserved. Every half hour or so.", "21:30")).toEqual([LATE("Sonic")]);
    expect(at("Sonic", "rail", "Unreserved. Every half hour or so.", "20:30")).toEqual([]);
    expect(at("Naha Bus 2", "bus", "Every 25 to 55 minutes by day.", "19:30")).toEqual([LATE("Naha Bus 2")]);
    expect(at("Naha Bus 2", "bus", "Every 25 to 55 minutes by day.", "06:15")).toEqual([EARLY("Naha Bus 2")]);
    expect(at("JR Miyajima Ferry", "ferry", "Every 15 minutes.", "19:30")).toEqual([LATE("JR Miyajima Ferry")]);
    expect(OFTEN_HOURS.frequentRail.until).toBeGreaterThan(OFTEN_HOURS.rail.until);
    expect(OFTEN_HOURS.rail.until).toBeGreaterThan(OFTEN_HOURS.road.until);
  });

  it("says the note's own hours plainly, naming the ride, when it is outside them, and calls it a problem with the day", () => {
    const outside = (name: string, hours: string, at: string) => copy.plan.transit.oftenOutsideHours(name, hours, at);
    const ropeway = describeLeg(legOf(["¥500 one way, ¥700 return, every 15 minutes from 9:00 to 17:15. Closes for some days each winter."], "Senkoji ropeway"), "exact");
    expect(frequencyAt(ropeway, hm("12:00"))).toBe(ropeway);
    expect(frequencyAt(ropeway, hm("08:00"))).toBe(`${ropeway} ${outside("Senkoji ropeway", "from 9:00 to 17:15", "08:00")}`);
    expect(caveatsOf(ropeway, "17:30")).toEqual([outside("Senkoji ropeway", "from 9:00 to 17:15", "17:30")]);
    expect(rideHoursProblems(ropeway, hm("17:30"))).toEqual([{ line: "Senkoji ropeway", hours: "from 9:00 to 17:15", at: "17:30" }]);
    expect(rideHoursProblems(ropeway, hm("12:00"))).toEqual([]);
    // Only a start: before it, the fact; late, the ropeway's daytime hours.
    const hakodate = describeLeg(legOf(["A 3-minute ride every 15 minutes from 10:00; ¥1,800 return."], "Mount Hakodate Ropeway"), "exact");
    expect(caveatsOf(hakodate, "08:00")).toEqual([outside("Mount Hakodate Ropeway", "from 10:00", "08:00")]);
    expect(caveatsOf(hakodate, "12:00")).toEqual([]);
    expect(caveatsOf(hakodate, "19:30")).toEqual([LATE("Mount Hakodate Ropeway")]);
    expect(rideHoursProblems(hakodate, hm("19:30"))).toEqual([]);
    // Hours given elsewhere in the figure's sentence.
    const loop = describeLeg(legOf(["One way round the loop. Hourly from Shin-Aomori, 10:00 to 17:00, with extra runs on set days."], "Nebutan shuttle bus", "bus"), "exact");
    expect(caveatsOf(loop, "17:30")).toEqual([outside("Nebutan shuttle bus", "from 10:00 to 17:00", "17:30")]);
  });

  it("reads two ranges, hours past midnight, and decides nothing on seasonal hours", () => {
    const at = (note: string, t: string) => caveatsOf(describeLeg(legOf([note], "Test Line"), "exact"), t);
    const two = "Every 15 minutes from 6:00 to 11:00 and from 15:00 to 20:00.";
    expect(at(two, "16:00")).toEqual([]);
    expect(at(two, "13:00")).toEqual([copy.plan.transit.oftenOutsideHours("Test Line", "from 6:00 to 11:00 and from 15:00 to 20:00", "13:00")]);
    const pastMidnight = "Every 10 minutes from 6:00 to 0:30.";
    expect(at(pastMidnight, "12:00")).toEqual([]);
    expect(at(pastMidnight, "00:15")).toEqual([]);
    expect(at(pastMidnight, "02:00")).toEqual([copy.plan.transit.oftenOutsideHours("Test Line", "from 6:00 to 0:30", "02:00")]);
    for (const seasonal of ["Every 15 minutes from 9:00 to 17:00 in summer, to 16:00 in winter.", "Every 20 minutes from 8:00 to 18:00 on weekdays."]) {
      for (const t of ["07:00", "12:00", "19:30"]) expect(at(seasonal, t), `${seasonal} ${t}`).toEqual([]);
    }
  });

  it("never decides a last run or closing a note names: it points at it", () => {
    const point = (name: string) => copy.plan.transit.oftenNoteLast(name);
    const bus = describeLeg(legOf(["About every 30 minutes, non-stop; the last leaves the airport at 19:05 and the port at 18:10."], "Karry Kanko · Airport direct bus", "bus"), "exact");
    expect(caveatsOf(bus, "17:00")).toEqual([]);
    // From the earlier of the two, whichever way the ride goes.
    expect(caveatsOf(bus, "18:30")).toEqual([point("Karry Kanko · Airport direct bus")]);
    expect(frequencyAt(bus, hm("19:30"))).toBe(`${bus} ${point("Karry Kanko · Airport direct bus")}`);
    const summit = describeLeg(legOf(["About once an hour on weekdays, the last down from the summit before 17:00; more at weekends."], "Yashima summit shuttle", "bus"), "exact");
    expect(caveatsOf(summit, "19:30")).toEqual([point("Yashima summit shuttle")]);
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
    expect(frequencyAt(hop, hm("23:30"))).toBe(`Walk 5 min to Kyoto, ${line} ${LATE()}${copy.plan.transit.legJoin}${cable} ${copy.plan.transit.oftenOutsideHours("Test Cable Car", "from 9:00 to 17:00", "23:30")}, walk 3 min. ${copy.plan.warnings.busWaitGuessed("A", "B", 30)}`);
  });

  it("keeps a note's own \", then\" with its ride, and skips a figure for another way", () => {
    const moiwa = describeLeg(legOf(["The ropeway to the middle station, then the mini cable car, each every 15 minutes; ¥2,100 return."], "Mount Moiwa Ropeway and Mini Cable Car"), "exact");
    expect(caveatsOf(moiwa, "19:30")).toEqual([LATE("Mount Moiwa Ropeway and Mini Cable Car")]);
    expect(frequencyAt(moiwa, hm("19:30")).endsWith(`¥2,100 return. ${LATE("Mount Moiwa Ropeway and Mini Cable Car")}`)).toBe(true);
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
    ])).toEqual([copy.plan.warnings.rideOutsideHours("PEAK", "Senkoji ropeway", "from 9:00 to 17:15", "19:15")]);
  });
});

describe("every seed note, as a traveller reads it", () => {
  const TIMES = ["08:00", "12:00", "19:30", "21:30", "23:59"];
  const name = (id: string) => stations.find((s) => s.id === id)?.name ?? id;
  const lineOf = (e: Edge) => describeLeg({ ...legOf(e.note ? [e.note] : [], e.line, e.mode), from: station(e.from, name(e.from)), to: station(e.to, name(e.to)), fareJpy: 0 }, "exact");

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
        out.push(`  ${t}  ${softenFrequency(e.note)}${says.length ? ` ‖ ${says.join(" ‖ ")}` : ""}`);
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
