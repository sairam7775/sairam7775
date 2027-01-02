import { describe, expect, it } from "vitest";
import { bookingWhen, planDocument, type DocBooking } from "../plan-document";
import { copy } from "@/copy";
import type { PlaceInput } from "@/lib/engine/types";

const item = (placeId: string, name: string, sortOrder: number, startMin: number | null, extra: Partial<{ arriveDetail: string; arriveMinutes: number; reason: string }> = {}) => ({
  placeId, name, sortOrder, startMin, durationMin: 60, locked: false, reason: extra.reason ?? null, reasonTerms: [],
  arriveMode: null, arriveMinutes: extra.arriveMinutes ?? null, arriveDetail: extra.arriveDetail ?? null,
});
const city = (cityId: string, name: string, nights: number, sortOrder: number) => ({ cityId, name, tier: "deep" as const, nights, sortOrder, budgetBand: null, reason: null, arriveDate: null, departDate: null });
const place = (id: string, more: Partial<PlaceInput>) => ({ id, nearestStation: null, stationWalkMin: null, opensAt: null, closesAt: null, crowdNote: null, localTip: null, ...more }) as PlaceInput;

const state = {
  prefs: { pace: "standard" as const },
  cities: [city("kyoto-city", "Kyoto", 2, 1), city("osaka-city", "Osaka", 1, 0)],
  days: [
    { date: "2026-11-21", cityId: "kyoto-city", items: [
      item("kyt-kodaiji", "Kodai-ji", 1, 600, { arriveDetail: "Walk", arriveMinutes: 12 }),
      item("kyt-kiyomizu", "Kiyomizu-dera", 0, 420, { arriveDetail: "From the hotel", reason: "quiet at opening" }),
    ] },
  ],
};
const dayList: [string, { cityName: string }][] = [["2026-11-20", { cityName: "Osaka" }], ["2026-11-21", { cityName: "Kyoto" }], ["2026-11-22", { cityName: "Kyoto" }]];
const bookings: DocBooking[] = [
  { id: "b1", type: "accommodation", title: "Hotel Kanra", startsAt: "2026-11-21T15:00:00Z", endsAt: "2026-11-23T10:00:00Z", plannedOn: "2026-11-21" },
  { id: "b2", type: "activity", title: "Tea ceremony", startsAt: "2026-11-21T09:00:00Z", endsAt: "2026-11-21T10:00:00Z", plannedOn: "2026-11-21" },
  { id: "b3", type: "restaurant", title: "Dinner, not in the plan", startsAt: "2026-11-20T19:00:00Z", endsAt: null, plannedOn: null },
  { id: "b4", type: "other", title: "Pass, no date", startsAt: null, endsAt: null, plannedOn: null },
  { id: "b5", type: "accommodation", title: "Check-out only", startsAt: null, endsAt: "2026-11-23T11:00:00Z", plannedOn: null },
];
const places = new Map([
  ["kyt-kiyomizu", place("kyt-kiyomizu", { nearestStation: "kiyomizu-gojo", stationWalkMin: 15, opensAt: "06:00", closesAt: "18:00", crowdNote: "Quiet before 08:00", localTip: "Take the back slope down" })],
  ["kyt-kodaiji", place("kyt-kodaiji", { name: "Kodai-ji", nearestStation: "no-such-station", stationWalkMin: 10 })],
]);
const stations = new Map([["kiyomizu-gojo", { name: "Kiyomizu-Gojo" }]]);

describe("bookingWhen", () => {
  const day = (d: string) => `<${d}>`;
  const row = (first: string | null, last: string | null, startTime: string | null, endTime: string | null) => ({ title: "x", type: "activity", first, last, startTime, endTime });
  it("gives the dates with whichever times are known", () => {
    expect(bookingWhen(row("2026-11-21", "2026-11-21", "09:00", "10:00"), day)).toBe(`<2026-11-21> 09:00–10:00`);
    expect(bookingWhen(row("2026-11-21", "2026-11-21", "09:00", null), day)).toBe(`<2026-11-21> 09:00`);
    expect(bookingWhen(row("2026-11-21", "2026-11-21", null, "17:00"), day)).toBe(`<2026-11-21>, ends 17:00`);
    expect(bookingWhen(row("2026-11-21", "2026-11-21", null, null), day)).toBe(`<2026-11-21>`);
    expect(bookingWhen(row("2026-11-21", "2026-11-23", "15:00", "10:00"), day)).toBe(copy.bookings.range("<2026-11-21> 15:00", "<2026-11-23> 10:00"));
    expect(bookingWhen(row("2026-11-21", "2026-11-23", null, null), day)).toBe(copy.bookings.range("<2026-11-21>", "<2026-11-23>"));
    expect(bookingWhen(row(null, null, null, null), day)).toBe(copy.print.noDate);
  });
});

describe("planDocument", () => {
  const doc = planDocument(state, dayList, bookings, places, stations);

  it("carries a day's journey that no start can make, on an empty day too, and nothing on other days", () => {
    const d = planDocument(state, dayList, [], places, stations, undefined, new Map([["2026-11-20", "No start that day"], ["2026-11-21", "Nor here"]])).days;
    expect(d[0]).toMatchObject({ entries: [], journey: "No start that day" });
    expect(d[1].journey).toBe("Nor here");
    expect(d[2]).not.toHaveProperty("journey");
    expect(doc.days[0]).not.toHaveProperty("journey");
  });

  it("has every day of the trip in order, planned or not", () => {
    expect(doc.days.map((d) => [d.number, d.date, d.city, d.entries.length])).toEqual([[1, "2026-11-20", "Osaka", 0], [2, "2026-11-21", "Kyoto", 4], [3, "2026-11-22", "Kyoto", 1]]);
    expect(doc.route).toEqual([{ city: "Osaka", nights: 1 }, { city: "Kyoto", nights: 2 }]);
  });

  it("merges a day's bookings and stops by the clock, stops in their own order", () => {
    expect(doc.days[1].entries.map((e) => `${e.time} ${e.kind === "stop" ? e.name : e.kind === "booking" ? e.title : "Lunch"}`)).toEqual([
      "07:00 Kiyomizu-dera", "09:00 Tea ceremony", "10:00 Kodai-ji", "15:00 Hotel Kanra",
    ]);
  });

  it("shows a stay on each day it covers, and only bookings in the plan", () => {
    const middle = doc.days[2].entries;
    expect(middle).toEqual([{ kind: "booking", time: null, end: null, title: "Hotel Kanra", type: "accommodation", part: "all-day" }]);
    expect(JSON.stringify(doc.days)).not.toContain("Dinner, not in the plan");
  });

  it("puts the day box's lunch break before the first stop after it, and flags a stop that runs into a booking", () => {
    const day = { date: "2026-11-22", cityId: "kyoto-city", items: [item("kyt-a", "Morning temple", 0, 540), item("kyt-b", "Afternoon garden", 1, 810, { arriveMinutes: 10, arriveDetail: "Walk" })] };
    day.items[0].durationMin = 120;
    const ticket: DocBooking = { id: "b9", type: "activity", title: "Kimono fitting", startsAt: "2026-11-22T13:45:00Z", endsAt: "2026-11-22T14:15:00Z", plannedOn: "2026-11-22" };
    const d = planDocument({ ...state, days: [day] }, dayList, [ticket], places, stations).days[2];
    expect(d.entries.map((e) => `${e.time} ${e.kind}`)).toEqual(["09:00 stop", "11:30 lunch", "13:30 stop", "13:45 booking"]);
    expect(d.entries[1]).toEqual({ kind: "lunch", time: "11:30", end: "12:30", durationMin: 60 });
    expect(d.entries[0]).toMatchObject({ clashesWith: [] });
    expect(d.entries[2]).toMatchObject({ name: "Afternoon garden", clashesWith: ["Kimono fitting"] });
  });

  it("names a stop from its place record, falling back to the stored name", () => {
    const named = planDocument(state, dayList, [], new Map([["kyt-kiyomizu", place("kyt-kiyomizu", { name: "Kiyomizu-dera Temple" })]]), stations);
    expect(named.days[1].entries.map((e) => (e.kind === "stop" ? e.name : null))).toEqual(["Kiyomizu-dera Temple", "Kodai-ji"]);
  });

  it("gives a stop its station by name, hours, notes and how to get there (not for the first stop)", () => {
    const [first, , second] = doc.days[1].entries;
    expect(first).toMatchObject({ kind: "stop", getThere: null, station: "Kiyomizu-Gojo", stationWalkMin: 15, hours: { opens: "06:00", closes: "18:00" }, crowdNote: "Quiet before 08:00", tip: "Take the back slope down", why: "quiet at opening", end: "08:00" });
    expect(second).toMatchObject({ kind: "stop", getThere: "Walk", getThereMin: 12, station: null, stationWalkMin: null });
  });

  it("keeps a same-day booking's end time", () => {
    expect(doc.days[1].entries[1]).toMatchObject({ kind: "booking", title: "Tea ceremony", time: "09:00", end: "10:00" });
  });

  it("lists every booking, dated ones first, with its times, and never a reference", () => {
    expect(doc.bookings.find((b) => b.title === "Hotel Kanra")).toMatchObject({ startTime: "15:00", endTime: "10:00" });
    expect(doc.bookings.find((b) => b.title === "Pass, no date")).toMatchObject({ startTime: null, endTime: null });
    expect(doc.bookings.find((b) => b.title === "Check-out only")).toMatchObject({ startTime: null, endTime: "11:00" });
    expect(doc.bookings.map((b) => [b.title, b.first, b.last])).toEqual([
      ["Dinner, not in the plan", "2026-11-20", "2026-11-20"],
      ["Hotel Kanra", "2026-11-21", "2026-11-23"],
      ["Tea ceremony", "2026-11-21", "2026-11-21"],
      ["Check-out only", "2026-11-23", "2026-11-23"],
      ["Pass, no date", null, null],
    ]);
    expect(JSON.stringify(doc)).not.toMatch(/reference/i);
  });
});

// The day box says what's off about each saved stop (`savedStopWarnings`);
// the download prints the same lines, so it never looks cleaner than the box.
describe("what's off about a stop, on the sheet", () => {
  const closed = copy.plan.leftOut.closed("Saturday");
  const warnings = new Map([["2026-11-21", new Map([["kyt-kodaiji", [closed]]])]]);

  it("gives each stop the lines worked out for its day and key", () => {
    const d = planDocument(state, dayList, [], places, stations, warnings).days[1];
    expect(d.entries.map((e) => (e.kind === "stop" ? [e.name, e.problems] : null))).toEqual([["Kiyomizu-dera", []], ["Kodai-ji", [closed]]]);
  });

  it("gives none without them", () => {
    const d = planDocument(state, dayList, [], places, stations).days[1];
    expect(d.entries.flatMap((e) => (e.kind === "stop" ? e.problems : []))).toEqual([]);
  });
});

describe("a stop's hours on a date with its own (0046)", () => {
  it("gives that date's hours, marked as that day's, and the regular hours on other days", () => {
    const tengu = place("kyt-kiyomizu", { name: "Kiyomizu-dera", opensAt: "06:00", closesAt: "18:00", datedHours: [{ date: "2026-11-21", opens: "06:00", closes: "15:00" }] });
    const one = planDocument(state, dayList, [], new Map([["kyt-kiyomizu", tengu]]), new Map());
    const stop = one.days.find((d) => d.date === "2026-11-21")!.entries.find((e) => e.kind === "stop" && e.name === "Kiyomizu-dera");
    expect(stop?.kind === "stop" && stop.hours).toEqual({ opens: "06:00", closes: "15:00", varies: false, thatDay: true });
    const plain = planDocument(state, dayList, [], new Map([["kyt-kiyomizu", { ...tengu, datedHours: [] }]]), new Map());
    const again = plain.days.find((d) => d.date === "2026-11-21")!.entries.find((e) => e.kind === "stop" && e.name === "Kiyomizu-dera");
    expect(again?.kind === "stop" && again.hours).toEqual({ opens: "06:00", closes: "18:00", varies: false, thatDay: false });
  });
});

describe("a stop's hours on a date the place is closed (Codex on #217)", () => {
  it("prints no hours on a closed date, dated hours or not: the closure wins", () => {
    // 21 Nov 2026 is a Saturday.
    const shut = place("kyt-kiyomizu", { name: "Kiyomizu-dera", opensAt: "06:00", closesAt: "18:00", closedWeekdays: [6], closedDates: [], datedHours: [{ date: "2026-11-21", opens: "06:00", closes: "15:00" }] });
    const doc = planDocument(state, dayList, [], new Map([["kyt-kiyomizu", shut]]), new Map());
    const stop = doc.days.find((d) => d.date === "2026-11-21")!.entries.find((e) => e.kind === "stop" && e.name === "Kiyomizu-dera");
    expect(stop?.kind === "stop" && stop.hours).toBeNull();
    for (const closed of [{ closedWeekdays: [], closedDates: ["2026-11-21"] }, { closedWeekdays: [], closedDates: [], closedYearly: ["11-21"] }]) {
      const d = planDocument(state, dayList, [], new Map([["kyt-kiyomizu", { ...shut, ...closed }]]), new Map());
      const s = d.days.find((x) => x.date === "2026-11-21")!.entries.find((e) => e.kind === "stop" && e.name === "Kiyomizu-dera");
      expect(s?.kind === "stop" && s.hours, JSON.stringify(closed)).toBeNull();
    }
  });
});
