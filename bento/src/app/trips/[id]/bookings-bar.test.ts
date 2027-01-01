/** The plan's one line about bookings, calm until a day is planned. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BookingsBar } from "./bookings-bar";
import { copy } from "@/copy";
import { detectGaps } from "@/lib/vault/gaps";

const TRIP = "11111111-1111-4111-8111-111111111111";
const t = copy.trip.bookingsBar;
const city = { cityId: "kyoto", name: "Kyoto", nights: 3, sortOrder: 0, arriveDate: "2027-04-10", departDate: "2027-04-13" };
const report = detectGaps({ startDate: "2027-04-10", endDate: "2027-04-13", cities: [city], bookings: [], places: [], today: "2027-01-01", dismissed: new Set() });
const bar = (calm: boolean) => renderToStaticMarkup(createElement(BookingsBar, { tripId: TRIP, gaps: report, calm }));

describe("BookingsBar", () => {
  it("shows what's blocking once the days are planned, as before", () => {
    expect(report.blocking).toBeGreaterThan(0);
    const out = bar(false);
    expect(out).toContain(t.blocking(report.blocking));
    expect(out).toContain("bg-ume-soft");
    expect(out).toContain(`href="/trips/${TRIP}/vault"`);
  });

  it("before then, is a quiet way in: no blocking count, no red nights", () => {
    const out = bar(true);
    expect(out).toContain(t.label);
    expect(out).toContain(t.calm);
    expect(out).not.toContain(t.blocking(report.blocking));
    expect(out).not.toContain("bg-ume");
    expect(out).toContain(`href="/trips/${TRIP}/vault"`);
    expect(out).toContain(`data-tour="vault"`);
  });

  it("calm with something booked, counts it and never says nothing is recorded", () => {
    const out = renderToStaticMarkup(createElement(BookingsBar, { tripId: TRIP, gaps: report, calm: true, booked: 2 }));
    expect(out).toContain(t.calmBooked(2));
    expect(out).not.toMatch(/nothing recorded/i);
    expect(out).not.toContain("bg-ume");
  });

  it("keeps clear of the floating Ask Bento Man button on phones, calm or not", () => {
    // The button rests at the bottom right below the lg width; the bar's
    // words and link stay left of it (right padding), and the full width
    // comes back where there is no floating button.
    for (const calm of [true, false]) {
      expect(bar(calm)).toMatch(/class="[^"]*\bpr-\[10\.5rem\][^"]*\blg:pr-4\b/);
    }
  });
});
