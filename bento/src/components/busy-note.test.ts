/** The busy-season note under a form's dates, rendered to static HTML. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { busyInMonth, busySeasons } from "@/lib/trips/busy-seasons";
import { BusyNote } from "./busy-note";
import { DateRangeInputs } from "./form-controls";

const dates = (defaultStart: string | null, defaultEnd: string | null) =>
  renderToStaticMarkup(createElement(DateRangeInputs, { startLabel: "Arrive", endLabel: "Leave", defaultStart, defaultEnd, labelClass: "", inputClass: "" }));

describe("BusyNote", () => {
  it("is announced, and hidden while it has nothing to say", () => {
    const empty = renderToStaticMarkup(createElement(BusyNote, { seasons: [] }));
    expect(empty).toMatch(/aria-live="polite"/);
    expect(empty).toMatch(/hidden=""/);
    expect(renderToStaticMarkup(createElement(BusyNote, { seasons: busySeasons("2027-08-10", "2027-08-12") }))).not.toMatch(/hidden=""/);
  });

  it("suggests other dates when only the month is known", () => {
    const html = renderToStaticMarkup(createElement(BusyNote, { seasons: busyInMonth("2027-04"), rough: true }));
    expect(html).toContain("Golden Week is about 24 Apr to 6 May.");
    expect(html).toContain("pick dates outside it");
    expect(html).not.toContain("Your trip");
  });
});

describe("DateRangeInputs", () => {
  it("warns about a busy season", () => {
    expect(dates("2027-04-20", "2027-04-28")).toContain("Your trip overlaps Golden Week (about 24 Apr to 6 May).");
  });
  it("warns on the arrival alone", () => {
    expect(dates("2027-08-10", null)).toContain("Obon");
  });
  it("says nothing otherwise", () => {
    const html = dates("2027-06-01", "2027-06-10");
    expect(html).not.toContain("Your trip overlaps");
  });
});
