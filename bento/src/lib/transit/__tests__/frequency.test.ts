/** How often a line runs is a daytime estimate from a ride's note, never a
 *  timetable: said as one, and not at all at an hour it isn't known for.
 *  Real departure times stay exact. */
import { describe, expect, it } from "vitest";
import { copy } from "@/copy";
import { followHop } from "@/lib/engine/timed-rides";
import type { TravelLeg } from "@/lib/engine/types";
import { describeLeg } from "../describe";
import { frequencyWords } from "../frequency";
import { edges } from "../seed";
import type { RouteLeg, Station } from "../types";

const hm = (t: string) => Number(t.split(":")[0]) * 60 + Number(t.split(":")[1]);
const station = (id: string, name: string): Station => ({ id, name, lines: [] });
const leg = (notes: string[]): RouteLeg => ({
  mode: "rail", line: "JR Kyoto Line · Special Rapid", operator: "jr-west", from: station("kyoto", "Kyoto"), to: station("osaka", "Osaka"),
  stops: 3, minutes: 29, fareJpy: 580, fareExact: true, fareRun: null, unpriced: false, rides: [], notes,
});
const SPECIAL_RAPID = "IC card, no reservation. Every 15 minutes.";
const LATE = copy.plan.transit.oftenUnknown(true);
const EARLY = copy.plan.transit.oftenUnknown(false);

/** Any figure for how often a ride runs, as the seeds write them. */
const FIGURE = /\bevery (?:few|\d|one|two|three|four|five|six|ten|fifteen|twenty|thirty|half)\b|\bhourly\b|\b(?:once|twice|one|two|three|four|five|six|\d+) an hour\b/gi;

describe("a ride's line, with no time of day", () => {
  it("says how often it runs as a daytime estimate, not a timetable", () => {
    const line = describeLeg(leg([SPECIAL_RAPID]), "exact");
    expect(line).toContain("IC card, no reservation. Usually about every 15 minutes by day.");
    expect(line).not.toMatch(/\. Every 15 minutes/);
  });

  it("words each of the seeds' shapes as an estimate", () => {
    expect([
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
    ].map((n) => frequencyWords(n, null))).toEqual([
      "Usually about every 15 minutes by day.",
      "Usually every few minutes by day.",
      "Usually every 10 to 15 minutes by day.",
      "Usually about every half hour by day.",
      "Usually about every 10 minutes by day; the Special Rapid stops less and is a few minutes quicker.",
      "¥500 one way, ¥700 return, usually about every 15 minutes from 9:00 to 17:15.",
      "A 3-minute ride usually about every 15 minutes from 10:00; ¥1,800 return.",
      "From stop 18, usually every 30 to 60 minutes by day.",
      "Usually every 25 to 55 minutes by day. Pay ¥280 as you board.",
      "Usually every 30 to 90 minutes by day; the last direct bus back passes at about 19:28.",
      "A direct bus, usually about once an hour by day, is another way.",
      "From bay 4, usually two or three an hour by day; fewer from 31 December to 3 January.",
      "Usually hourly from Shin-Aomori, 10:00 to 17:00, with extra runs on set days.",
    ]);
  });

  it("reads the same when worded twice", () => {
    for (const e of edges) {
      if (!e.note) continue;
      const once = frequencyWords(e.note, null);
      expect(frequencyWords(once, null), e.note).toBe(once);
      for (const t of [hm("08:00"), hm("23:59"), hm("05:30")]) expect(frequencyWords(frequencyWords(e.note, t), t), e.note).toBe(frequencyWords(e.note, t));
    }
  });
});

describe("a ride's line at a time of day", () => {
  it("keeps the daytime estimate by day", () => {
    expect(frequencyWords(SPECIAL_RAPID, hm("08:00"))).toBe("IC card, no reservation. Usually about every 15 minutes by day.");
  });

  it("offers no figure late in the evening or early in the morning, and says to check", () => {
    expect(frequencyWords(SPECIAL_RAPID, hm("23:59"))).toBe(`IC card, no reservation. ${LATE}`);
    expect(frequencyWords(SPECIAL_RAPID, hm("05:30"))).toBe(`IC card, no reservation. ${EARLY}`);
  });

  it("goes by the hours the note gives, and by a last departure it names", () => {
    const ropeway = "¥500 one way, ¥700 return, every 15 minutes from 9:00 to 17:15. Closes for some days each winter.";
    expect(frequencyWords(ropeway, hm("16:00"))).toBe("¥500 one way, ¥700 return, usually about every 15 minutes from 9:00 to 17:15. Closes for some days each winter.");
    expect(frequencyWords(ropeway, hm("17:30"))).toBe(`¥500 one way, ¥700 return. ${LATE} Closes for some days each winter.`);
    expect(frequencyWords(ropeway, hm("08:30"))).toBe(`¥500 one way, ¥700 return. ${EARLY} Closes for some days each winter.`);
    const loop = "One way round the loop; ¥300 a ride. Hourly from Shin-Aomori, 10:00 to 17:00, with extra runs on set days.";
    expect(frequencyWords(loop, hm("12:00"))).toBe("One way round the loop; ¥300 a ride. Usually hourly from Shin-Aomori, 10:00 to 17:00, with extra runs on set days.");
    expect(frequencyWords(loop, hm("18:00"))).toBe(`One way round the loop; ¥300 a ride. ${LATE} From Shin-Aomori, 10:00 to 17:00, with extra runs on set days.`);
    const airportBus = "About every 30 minutes, non-stop; the last leaves the airport at 19:05 and the port at 18:10.";
    expect(frequencyWords(airportBus, hm("17:00"))).toBe("Usually about every 30 minutes by day, non-stop; the last leaves the airport at 19:05 and the port at 18:10.");
    expect(frequencyWords(airportBus, hm("18:30"))).toBe(`${LATE} Non-stop; the last leaves the airport at 19:05 and the port at 18:10.`);
  });

  it("takes the figure out of the sentence it was in, whatever its shape", () => {
    expect([
      "A 3-minute ride every 15 minutes from 10:00; ¥1,800 return. Stops in high wind.",
      "From the stop toward Shikina; every 15 to 65 minutes by day. Pay ¥280 as you board.",
      "A direct bus, about once an hour, is another way.",
      "The ropeway, then the mini cable car, each every 15 minutes; ¥2,100 return. A free shuttle bus runs from Ropeway-iriguchi every 15 minutes. Stops in high wind.",
      "About every two to three hours: check the connection with the express at Takikawa, and the last train back.",
    ].map((n) => frequencyWords(n, hm("22:30")))).toEqual([
      `A 3-minute ride; ¥1,800 return. ${LATE} Stops in high wind.`,
      `From the stop toward Shikina. ${LATE} Pay ¥280 as you board.`,
      `A direct bus is another way. ${LATE}`,
      `The ropeway, then the mini cable car; ¥2,100 return. ${LATE} A free shuttle bus runs from Ropeway-iriguchi. Stops in high wind.`,
      `${LATE} Check the connection with the express at Takikawa, and the last train back.`,
    ]);
  });

  it("keeps real departure times exact, at any hour", () => {
    const boat = "Two a day in winter, at 9:00 and 15:00, from the north quay. Be aboard 10 minutes before.";
    const bus = "Four a day. Winter timetable: from Ohara Port at 7:38, 10:00, 13:35 and 15:46.";
    for (const t of [null, hm("08:00"), hm("23:59")]) expect([frequencyWords(boat, t), frequencyWords(bus, t)]).toEqual([boat, bus]);
  });

  it("leaves no figure in any seed note at midnight, and none unlabelled by day", () => {
    for (const e of edges) {
      if (!e.note) continue;
      expect(frequencyWords(e.note, hm("23:59")).match(FIGURE), e.note).toBeNull();
      const byDay = frequencyWords(e.note, hm("10:00"));
      for (const m of byDay.matchAll(FIGURE)) expect(byDay.slice(0, m.index).toLowerCase(), e.note).toMatch(/usually (?:about )?(?:\w+ or )?$/);
    }
  });
});

describe("a hop inside a day", () => {
  const hop: TravelLeg = {
    mode: "rail", minutes: 49, fareJpy: 580, fareKind: "exact",
    detail: `Walk 5 min to Kyoto, ${describeLeg(leg([SPECIAL_RAPID]), "exact")}, walk 10 min`,
    lines: [describeLeg(leg([SPECIAL_RAPID]), "exact")],
  };

  it("reads differently at 08:00 and at 23:59, since the frequency doesn't hold at both", () => {
    const morning = followHop(hm("08:00"), hop, "2027-01-20").leg;
    const night = followHop(hm("23:59"), hop, "2027-01-20").leg;
    expect(morning.detail).not.toBe(night.detail);
    expect(morning.detail).toContain("Usually about every 15 minutes by day.");
    expect(night.detail).toContain(LATE);
    expect(night.detail).not.toMatch(FIGURE);
    expect(night.lines.join(" ")).toContain(LATE);
    expect(night.lines.join(" ")).not.toMatch(FIGURE);
  });
});
