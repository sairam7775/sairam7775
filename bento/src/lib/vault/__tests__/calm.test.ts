import { describe, expect, it } from "vitest";
import { bookingsCalm, plannedDays, SOON_DAYS } from "../calm";

const TODAY = "2027-01-01";
const dated = (start = "2027-04-10") => ({ startDate: start, endDate: "2027-04-20", today: TODAY });
const undated = { startDate: null, endDate: null, today: TODAY };

describe("plannedDays", () => {
  it("counts only days with at least one stop", () => {
    expect(plannedDays([])).toBe(0);
    expect(plannedDays([0, 0, 0])).toBe(0);
    expect(plannedDays([0, 3, 0, 1])).toBe(2);
  });
});

describe("bookingsCalm: Bookings stays a quiet side page until the days are planned", () => {
  it("is calm with dates, nothing booked and no planned day (a route just accepted)", () => {
    expect(bookingsCalm({ ...dated(), plannedDays: 0, bookings: 0 })).toBe(true);
  });

  it("is calm with no dates and nothing booked, whatever is known of the days", () => {
    expect(bookingsCalm({ ...undated, plannedDays: 0, bookings: 0 })).toBe(true);
    expect(bookingsCalm({ ...undated, plannedDays: null, bookings: 0 })).toBe(true);
  });

  it("shows the gaps once one day has a stop", () => {
    expect(bookingsCalm({ ...dated(), plannedDays: 1, bookings: 0 })).toBe(false);
  });

  it("stays calm after the first booking: calm waits on planned days, not on what is booked", () => {
    expect(bookingsCalm({ ...dated(), plannedDays: 0, bookings: 1 })).toBe(true);
    expect(bookingsCalm({ ...undated, plannedDays: 0, bookings: 2 })).toBe(true);
    expect(bookingsCalm({ ...dated(), plannedDays: 1, bookings: 1 })).toBe(false);
  });

  it("is never calm on a guess: days or bookings that couldn't be read show the page as before", () => {
    expect(bookingsCalm({ ...dated(), plannedDays: null, bookings: 0 })).toBe(false);
    expect(bookingsCalm({ ...dated(), plannedDays: 0, bookings: null })).toBe(false);
    expect(bookingsCalm({ ...dated(), plannedDays: 0, bookings: 0, incomplete: true })).toBe(false);
    expect(bookingsCalm({ ...undated, plannedDays: 0, bookings: 0, incomplete: true })).toBe(false);
  });

  it(`never hides a trip that starts within ${SOON_DAYS} days: its unbooked nights are urgent`, () => {
    expect(SOON_DAYS).toBe(14);
    expect(bookingsCalm({ ...dated("2027-01-15"), plannedDays: 0, bookings: 0 })).toBe(false); // 14 days
    expect(bookingsCalm({ ...dated("2027-01-16"), plannedDays: 0, bookings: 0 })).toBe(true); // 15 days
    expect(bookingsCalm({ ...dated(TODAY), plannedDays: 0, bookings: 0 })).toBe(false);
    expect(bookingsCalm({ ...dated("2026-12-28"), plannedDays: 0, bookings: 0 })).toBe(false); // already started
  });

  it(`with an arrival date and no leaving date, is calm only while the arrival is more than ${SOON_DAYS} days away`, () => {
    const arrival = (start: string) => ({ startDate: start, endDate: null, today: TODAY });
    expect(bookingsCalm({ ...arrival("2027-01-02"), plannedDays: 0, bookings: 0 })).toBe(false); // tomorrow
    expect(bookingsCalm({ ...arrival("2027-01-15"), plannedDays: 0, bookings: 0 })).toBe(false); // 14 days
    expect(bookingsCalm({ ...arrival(TODAY), plannedDays: 0, bookings: 1 })).toBe(false);
    expect(bookingsCalm({ ...arrival("2027-01-16"), plannedDays: 0, bookings: 0 })).toBe(true); // 15 days
    expect(bookingsCalm({ ...arrival("2027-04-10"), plannedDays: null, bookings: 2 })).toBe(true);
    // No dates at all stays calm, as before.
    expect(bookingsCalm({ ...undated, plannedDays: 0, bookings: 0 })).toBe(true);
  });
});
