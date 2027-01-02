/** "Nothing is missing" is said only when everything was checked. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { copy } from "@/copy";
import type { Gap } from "@/lib/vault/gaps";

vi.mock("./actions", () => ({ dismissGap: vi.fn(), restoreGap: vi.fn() }));
const { GapList } = await import("./gap-cards");
const { bookingsBarLine } = await import("@/lib/vault/bookings-bar");

const t = copy.vault;
const gap: Gap = { key: "bed:x", severity: "blocking", title: "No bed on 3 December", detail: "y", date: "2026-12-03", bookingType: "accommodation", actions: [] };
const html = (gaps: Gap[], incomplete: boolean) => renderToStaticMarkup(createElement(GapList, { tripId: "t1", gaps, incomplete })).replaceAll("&#x27;", "'");

describe("the list of what is missing", () => {
  it("says nothing is missing when all was checked", () => {
    expect(html([], false)).toContain(t.nothingMissing.title);
    expect(html([], false)).not.toContain(t.notChecked.title);
  });
  it("says it couldn't check, with a way to try again, never that nothing is missing", () => {
    expect(html([], true)).not.toContain(t.nothingMissing.title);
    expect(html([], true)).toContain(t.notChecked.title);
    expect(html([], true)).toContain('href="/trips/t1/vault"');
  });
  it("keeps what it did find", () => {
    expect(html([gap], true)).toContain(gap.title);
    expect(html([gap], true)).toContain(t.notChecked.title);
  });
});

describe("the bookings bar on the plan", () => {
  const bar = copy.trip.bookingsBar;
  const report = { gaps: [] as Gap[], coveredNights: 2, totalNights: 2, incomplete: false };
  it("says every night has a bed only when all was checked", () => {
    expect(bookingsBarLine(report)).toBe(bar.allBeds(2, 2));
    expect(bookingsBarLine({ ...report, incomplete: true })).toBe(bar.notChecked);
    expect(bookingsBarLine({ ...report, gaps: [gap], incomplete: true })).toBe(gap.title);
    expect(bookingsBarLine({ ...report, coveredNights: 0, totalNights: 0 })).toBe(bar.noDates);
  });
  it("on a same-day trip says no bed is needed, never that the trip has no dates", () => {
    const day = { ...report, coveredNights: 0, totalNights: 0, sameDay: true };
    expect(bookingsBarLine(day)).toBe(bar.sameDay);
    expect(bar.sameDay).not.toMatch(/dates/i);
    expect(bookingsBarLine({ ...day, sameDay: false })).toBe(bar.noDates);
    expect(bookingsBarLine({ ...day, incomplete: true })).toBe(bar.notChecked);
    expect(bookingsBarLine({ ...day, gaps: [gap] })).toBe(gap.title);
  });
  it("with an arrival date and no leaving date, asks for the leaving date, never says the trip has no dates", () => {
    const open = { ...report, coveredNights: 0, totalNights: 0, arrivalOnly: true };
    expect(bookingsBarLine(open)).toBe(bar.arrivalOnly);
    expect(bar.arrivalOnly).not.toBe(bar.noDates);
    expect(bar.arrivalOnly).toMatch(/leaving date/);
    expect(bookingsBarLine({ ...open, arrivalOnly: false })).toBe(bar.noDates);
    expect(bookingsBarLine({ ...open, incomplete: true })).toBe(bar.notChecked);
    expect(bookingsBarLine({ ...open, gaps: [gap] })).toBe(gap.title);
  });
});
