import { describe, expect, it } from "vitest";
import { copy } from "@/copy";
import { bentoManTip } from "../bento-man-tip";
import { detectGaps, type Gap } from "../gaps";

const t = copy.vault.bentoMan;

const gap = (key: string, title: string, ask?: string): Gap => ({
  key, severity: "blocking", title, detail: "", date: null, bookingType: null,
  actions: [
    { label: "Add a booking", kind: "add_booking" },
    ...(ask ? [{ label: "Ask Bento Man", kind: "ask_bento_man" as const, hint: ask }] : []),
  ],
});

describe("bentoManTip", () => {
  it("leads with the first gap and offers to help when he can", () => {
    const tip = bentoManTip({ gaps: [gap("bed:1", "Nowhere to sleep on 12 April.", "Where should we stay on 12 April?")], dismissed: [], coveredNights: 5, totalNights: 5 }, { calm: false, hasRoute: true });
    expect(tip.tip).toBe(`Nowhere to sleep on 12 April. ${t.offer}`);
    expect(tip.asks).toEqual([{ key: "bed:1", question: "Where should we stay on 12 April?" }]);
  });

  it("gives at most three quick asks, skipping gaps he can't help with", () => {
    const gaps = [
      gap("flight:none", "No flight yet."),
      gap("a", "A", "qa"), gap("b", "B", "qb"), gap("c", "C", "qc"), gap("d", "D", "qd"),
    ];
    const tip = bentoManTip({ gaps, dismissed: [], coveredNights: 5, totalNights: 5 }, { calm: false, hasRoute: true });
    expect(tip.tip).toBe("No flight yet.");
    expect(tip.asks.map((a) => a.key)).toEqual(["a", "b", "c"]);
  });

  it("before any day is planned, says there's no rush instead of naming the first gap", () => {
    // A route just accepted: five nights with no bed, all blocking.
    const city = { cityId: "kyoto", name: "Kyoto", nights: 5, sortOrder: 0, arriveDate: "2026-11-20", departDate: "2026-11-25" };
    const report = detectGaps({ startDate: "2026-11-20", endDate: "2026-11-25", cities: [city], bookings: [], places: [], today: "2026-09-16", dismissed: new Set() });
    expect(report.blocking).toBeGreaterThan(0);
    expect(bentoManTip(report, { calm: true, hasRoute: true })).toEqual({ tip: t.calm, asks: [] });
    // Dates but no route: the route comes first, never "plan your days".
    expect(bentoManTip(report, { calm: true, hasRoute: false })).toEqual({ tip: t.calmNoRoute, asks: [] });
    // With no dates there are no nights: dates first.
    expect(bentoManTip({ gaps: [], dismissed: [], coveredNights: 0, totalNights: 0 }, { calm: true, hasRoute: true })).toEqual({ tip: t.calmNoDates, asks: [] });
  });

  it("on a route Bento can't plan days in, never offers to plan them first", () => {
    const city = { cityId: "kagoshima", name: "Kagoshima", nights: 3, sortOrder: 0, arriveDate: "2026-11-20", departDate: "2026-11-23" };
    const report = detectGaps({ startDate: "2026-11-20", endDate: "2026-11-23", cities: [city], bookings: [], places: [], today: "2026-09-16", dismissed: new Set() });
    expect(bentoManTip(report, { calm: true, hasRoute: true, plannable: false })).toEqual({ tip: t.calmNotCovered, asks: [] });
    expect(t.calmNotCovered).not.toMatch(/plan(?:ning)? your days|once your days|once you've booked/i);
  });

  it("with something booked, never says nothing is recorded, whatever else is known", () => {
    const report = { gaps: [], dismissed: [], coveredNights: 0, totalNights: 3 };
    for (const hasRoute of [true, false]) for (const plannable of [true, false]) {
      expect(bentoManTip(report, { calm: true, hasRoute, plannable, booked: true })).toEqual({ tip: t.calmBooked, asks: [] });
    }
    expect(bentoManTip({ ...report, totalNights: 0 }, { calm: true, hasRoute: true, booked: true })).toEqual({ tip: t.calmBooked, asks: [] });
    expect(t.calmBooked).not.toMatch(/nothing (?:recorded|booked)|once your days/i);
  });

  it("calm words stay true: nothing recorded yet, no claim that nothing needs booking", () => {
    for (const words of [t.calm, t.calmNoRoute, t.calmNoDates, t.calmNotCovered]) {
      expect(words).toMatch(/nothing recorded/i);
      expect(words).not.toMatch(/nothing needs booking|where you.ll sleep/i);
    }
    expect(t.calmNoRoute).not.toMatch(/plan your days/i);
  });

  it("says all is covered when nothing is missing", () => {
    expect(bentoManTip({ gaps: [], dismissed: [], coveredNights: 5, totalNights: 5 }, { calm: false, hasRoute: true })).toEqual({ tip: t.allSet, asks: [] });
  });

  it("never says all is covered when the traveller dismissed what was missing", () => {
    // A real report: two nights in Kyoto, no bed, the gap dismissed.
    const city = { cityId: "kyoto", name: "Kyoto", nights: 2, sortOrder: 0, arriveDate: "2026-11-20", departDate: "2026-11-22" };
    const all = detectGaps({ startDate: "2026-11-20", endDate: "2026-11-22", cities: [city], bookings: [], places: [], today: "2026-09-16", dismissed: new Set() });
    const report = detectGaps({ startDate: "2026-11-20", endDate: "2026-11-22", cities: [city], bookings: [], places: [], today: "2026-09-16", dismissed: new Set(all.gaps.map((g) => g.key)) });
    expect(report.gaps).toEqual([]);
    const tip = bentoManTip(report, { calm: false, hasRoute: true });
    expect(tip.tip).not.toBe(t.allSet);
    expect(tip.tip).toBe(t.setAside);
  });

  it("never says all is covered when something couldn't be checked", () => {
    expect(bentoManTip({ gaps: [], dismissed: [], coveredNights: 2, totalNights: 2, incomplete: true }, { calm: false, hasRoute: true }).tip).toBe(t.notChecked);
    expect(bentoManTip({ gaps: [], dismissed: [], coveredNights: 2, totalNights: 2 }, { calm: false, hasRoute: true }).tip).toBe(t.allSet);
  });

  it("asks for dates when there are no nights yet", () => {
    expect(bentoManTip({ gaps: [], dismissed: [], coveredNights: 0, totalNights: 0 }, { calm: false, hasRoute: true }).tip).toBe(t.noDates);
    expect(bentoManTip({ gaps: [], dismissed: [], coveredNights: 0, totalNights: 0, sameDay: false }, { calm: false, hasRoute: true }).tip).toBe(t.noDates);
    expect(bentoManTip({ gaps: [], dismissed: [], coveredNights: 0, totalNights: 0, sameDay: false }, { calm: true, hasRoute: true }).tip).toBe(t.calmNoDates);
  });

  it("with an arrival date and no leaving date, asks for the leaving date, never says the trip has no dates", () => {
    const open = { gaps: [], dismissed: [], coveredNights: 0, totalNights: 0, arrivalOnly: true };
    expect(bentoManTip(open, { calm: false, hasRoute: true }).tip).toBe(t.arrivalOnly);
    for (const opts of [{ hasRoute: true }, { hasRoute: false }, { hasRoute: true, plannable: false }]) {
      expect(bentoManTip(open, { calm: true, ...opts }).tip).toBe(t.calmArrivalOnly);
    }
    for (const words of [t.arrivalOnly, t.calmArrivalOnly]) {
      expect(words).toMatch(/leaving date/);
      expect(words).not.toMatch(/once the trip has dates|dates come first/i);
    }
    // Something booked, couldn't be checked, or a gap first: said as before.
    expect(bentoManTip(open, { calm: true, hasRoute: true, booked: true }).tip).toBe(t.calmBooked);
    expect(bentoManTip({ ...open, incomplete: true }, { calm: false, hasRoute: true }).tip).toBe(t.arrivalOnly);
    expect(bentoManTip({ ...open, arrivalOnly: false }, { calm: false, hasRoute: true }).tip).toBe(t.noDates);
  });

  it("on a same-day trip never asks for dates: no night needs a bed", () => {
    const day = { gaps: [], dismissed: [], coveredNights: 0, totalNights: 0, sameDay: true };
    expect(bentoManTip(day, { calm: false, hasRoute: true }).tip).toBe(t.sameDay);
    expect(t.sameDay).not.toMatch(/dates/i);
    // Something couldn't be checked, or was set aside: said as before.
    expect(bentoManTip({ ...day, incomplete: true }, { calm: false, hasRoute: true }).tip).toBe(t.notChecked);
    expect(bentoManTip({ ...day, dismissed: [{ key: "x" } as never] }, { calm: false, hasRoute: true }).tip).toBe(t.setAside);
  });

  it("calm on a same-day trip, never mentions nights or beds (the ribbon says there are none)", () => {
    const day = { gaps: [], dismissed: [], coveredNights: 0, totalNights: 0, sameDay: true };
    for (const opts of [{ hasRoute: true }, { hasRoute: false }, { hasRoute: true, plannable: false }]) {
      expect(bentoManTip(day, { calm: true, ...opts }).tip).toBe(t.calmSameDay);
    }
    expect(bentoManTip(day, { calm: true, hasRoute: true, booked: true }).tip).toBe(t.calmBookedSameDay);
    for (const words of [t.calmSameDay, t.calmBookedSameDay, t.sameDay.replace("no night needs a bed", "")]) expect(words).not.toMatch(/night|bed|dates/i);
    // Something booked: never "Nothing recorded".
    expect(t.calmBookedSameDay).not.toMatch(/nothing recorded/i);
    // Other trips keep their calm words.
    expect(bentoManTip({ ...day, sameDay: false, totalNights: 3 }, { calm: true, hasRoute: true }).tip).toBe(t.calm);
    expect(bentoManTip({ ...day, sameDay: false, totalNights: 3 }, { calm: true, hasRoute: true, booked: true }).tip).toBe(t.calmBooked);
  });
});
