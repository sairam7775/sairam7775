import { describe, expect, it } from "vitest";
import { bookingsCalm, plannedDays } from "../calm";

describe("plannedDays", () => {
  it("counts only days with at least one stop", () => {
    expect(plannedDays([])).toBe(0);
    expect(plannedDays([0, 0, 0])).toBe(0);
    expect(plannedDays([0, 3, 0, 1])).toBe(2);
  });
});

describe("bookingsCalm: Bookings stays a quiet side page until the days are planned", () => {
  it("is calm with dates, nothing booked and no planned day (a route just accepted)", () => {
    expect(bookingsCalm({ hasDates: true, plannedDays: 0, bookings: 0 })).toBe(true);
  });

  it("is calm with no dates and nothing booked, whatever is known of the days", () => {
    expect(bookingsCalm({ hasDates: false, plannedDays: 0, bookings: 0 })).toBe(true);
    expect(bookingsCalm({ hasDates: false, plannedDays: null, bookings: 0 })).toBe(true);
  });

  it("shows the gaps once one day has a stop", () => {
    expect(bookingsCalm({ hasDates: true, plannedDays: 1, bookings: 0 })).toBe(false);
  });

  it("shows the gaps once anything is booked: 'Nothing booked yet' would be false", () => {
    expect(bookingsCalm({ hasDates: true, plannedDays: 0, bookings: 1 })).toBe(false);
    expect(bookingsCalm({ hasDates: false, plannedDays: 0, bookings: 2 })).toBe(false);
  });

  it("is never calm on a guess: days or bookings that couldn't be read show the page as before", () => {
    expect(bookingsCalm({ hasDates: true, plannedDays: null, bookings: 0 })).toBe(false);
    expect(bookingsCalm({ hasDates: true, plannedDays: 0, bookings: null })).toBe(false);
    expect(bookingsCalm({ hasDates: true, plannedDays: 0, bookings: 0, incomplete: true })).toBe(false);
    expect(bookingsCalm({ hasDates: false, plannedDays: 0, bookings: 0, incomplete: true })).toBe(false);
  });
});
