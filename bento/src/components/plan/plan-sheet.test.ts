/** The sheet (download and shared link) prints what's off about a stop in
 *  the day box's words and look: each line as the box shows it, first
 *  letter raised, and a free-text stop's unchecked line. A clean day shows
 *  neither. Rendered to static HTML, as the main-sights tests do. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { copy } from "@/copy";
import type { TripMeta } from "@/lib/bento-man/store";
import type { PlanDocument, DocEntry } from "@/lib/trips/plan-document";
import { PlanSheet } from "./plan-sheet";

const trip: TripMeta = { id: "t1", title: "Kyoto", startDate: "2026-11-23", endDate: "2026-11-24", partySize: 1, status: "planning" };
const stop = (name: string, more: Partial<Extract<DocEntry, { kind: "stop" }>> = {}): DocEntry => ({
  kind: "stop", time: "10:00", end: "11:00", name, durationMin: 60, getThere: null, getThereMin: null, station: null, stationWalkMin: null,
  hours: null, crowdNote: null, tip: null, why: null, unchecked: false, clashesWith: [], problems: [], ...more,
});
const sheet = (entries: DocEntry[], journey?: string) => {
  const doc: PlanDocument = { route: [{ city: "Kyoto", nights: 1 }], days: [{ date: "2026-11-23", number: 1, city: "Kyoto", mainSights: false, entries, ...(journey ? { journey } : {}) }], bookings: [] };
  return renderToStaticMarkup(createElement(PlanSheet, { trip, doc, today: "2026-11-20", link: { label: "Plan:", url: "https://example.test/x" } }));
};
const raised = (s: string) => s.replace(/^./, (c) => c.toUpperCase());
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");

describe("what's off about a stop, printed", () => {
  const closed = copy.plan.leftOut.closed("Monday");
  const late = copy.plan.warnings.closesDuring("Tofuku-ji", "16:30", "17:00");

  it("prints each line the box shows, and the free-text stop's unchecked line", () => {
    const html = sheet([stop("Kyoto National Museum", { problems: [closed] }), stop("Tofuku-ji", { problems: [late] }), stop("Ramen Ichiran", { unchecked: true })]);
    expect(html).toContain(esc(raised(closed)));
    expect(html).toContain(esc(raised(late)));
    expect(html).toContain(esc(copy.day.unchecked));
  });

  it("prints neither for a clean day", () => {
    const html = sheet([stop("Kiyomizu-dera")]);
    expect(html).not.toContain("text-ume");
    expect(html).not.toContain(esc(copy.day.unchecked));
  });
});

describe("a stop's hours on a date with its own (0046)", () => {
  it("prints that day's hours as that day's, the regular ones as before", () => {
    const html = sheet([stop("Tenguyama", { hours: { opens: "09:00", closes: "15:50", varies: false, thatDay: true } }), stop("Kiyomizu-dera", { hours: { opens: "06:00", closes: "18:00", varies: false, thatDay: false } })]);
    expect(html).toContain(esc(copy.print.hoursThatDay("09:00", "15:50")));
    expect(html).toContain(esc(copy.print.hours("06:00", "18:00")));
    expect(copy.print.hoursThatDay("09:00", "15:50")).toMatch(/this day/);
  });
});

describe("a day's journey that no start can make", () => {
  const line = copy.plan.warnings.missedRideAllDay("New Chitose Airport", "Naha Airport", "11:30", "09:00");
  it("prints it under the day, on an empty day too", () => {
    expect(sheet([], line)).toContain(esc(line));
    expect(sheet([], line)).toContain(esc(copy.print.nothingPlanned));
    expect(sheet([stop("Kiyomizu-dera")], line)).toContain(esc(line));
    expect(sheet([stop("Kiyomizu-dera")])).not.toContain("No start that day");
  });
});
