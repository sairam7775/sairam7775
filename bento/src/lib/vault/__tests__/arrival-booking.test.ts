import { describe, expect, it } from "vitest";
import { arrivalBooking } from "../arrival-booking";
import type { TicketLike } from "../match";

const trip = { startDate: "2027-04-01", firstCityId: "tokyo" };
const b = (over: Partial<TicketLike>): TicketLike => ({ type: "flight", title: "Flight", startsOn: null, placeId: null, startsAt: null, endsAt: null, startTimeKnown: true, endTimeKnown: true, cityId: null, toCityId: null, ...over });
const overnight = b({ startsOn: "2027-03-31", startsAt: "2027-03-31T19:00:00+00:00", endsAt: "2027-04-01T16:00:00+00:00", toCityId: "tokyo" });

describe("arrivalBooking", () => {
  it("takes a flight from outside the trip's cities that lands on the first day, at its landing time", () => {
    expect(arrivalBooking([overnight], trip, "2027-04-01")).toEqual({ kind: "flight", atMin: 16 * 60 });
    // Wherever it lands: nobody sightsees before landing.
    expect(arrivalBooking([{ ...overnight, toCityId: null }], trip, "2027-04-01")).toEqual({ kind: "flight", atMin: 16 * 60 });
  });

  it("adds the train on from the city a flight lands in, when that isn't the first city", () => {
    const onward = (from: string) => ({ fromName: from === "kyoto-city" ? "Kyoto" : from, toName: "Tokyo", min: 134 });
    expect(arrivalBooking([{ ...overnight, toCityId: "kyoto-city" }], trip, "2027-04-01", onward)).toEqual({ kind: "flight", atMin: 16 * 60, onward: { fromName: "Kyoto", toName: "Tokyo", min: 134 } });
    // Landing in the first city, or nowhere named: no train on.
    expect(arrivalBooking([overnight], trip, "2027-04-01", onward)).toEqual({ kind: "flight", atMin: 16 * 60 });
    // The latest start wins, the train on counted: 16:00 in Kyoto beats 17:00 in Tokyo.
    const near = { ...overnight, endsAt: "2027-04-01T17:00:00+00:00" };
    expect(arrivalBooking([{ ...overnight, toCityId: "kyoto-city" }, near], trip, "2027-04-01", onward)?.onward?.toName).toBe("Tokyo");
  });

  it("asks for the landing time of a flight given only its departure the day before", () => {
    const left = b({ startsOn: "2027-03-31", startsAt: "2027-03-31T19:00:00+00:00" });
    expect(arrivalBooking([left], trip, "2027-04-01")).toEqual({ kind: "flight", atMin: null });
    // Two days before is not this arrival.
    expect(arrivalBooking([{ ...left, startsAt: "2027-03-30T19:00:00+00:00" }], trip, "2027-04-01")).toBeUndefined();
  });

  it("takes a booked ride into the first city that day", () => {
    const train = b({ type: "transport", startsOn: "2027-04-01", startsAt: "2027-04-01T13:00:00+00:00", endsAt: "2027-04-01T15:20:00+00:00", toCityId: "tokyo" });
    expect(arrivalBooking([train], trip, "2027-04-01")).toEqual({ kind: "ride", atMin: 15 * 60 + 20 });
  });

  it("is only for the trip's first day", () => {
    expect(arrivalBooking([overnight], trip, "2027-04-02")).toBeUndefined();
    // Landing on a later day isn't the first day's arrival.
    expect(arrivalBooking([{ ...overnight, endsAt: "2027-04-02T16:00:00+00:00" }], trip, "2027-04-02")).toBeUndefined();
    expect(arrivalBooking([{ ...overnight, endsAt: "2027-04-02T16:00:00+00:00" }], trip, "2027-04-01")).toBeUndefined();
    expect(arrivalBooking([overnight], { ...trip, startDate: null }, "2027-04-01")).toBeUndefined();
  });

  it("never takes a bed, a ticket, a ride without its city, or a flight out of a trip city", () => {
    expect(arrivalBooking([{ ...overnight, type: "accommodation" }], trip, "2027-04-01")).toBeUndefined();
    expect(arrivalBooking([{ ...overnight, type: "activity" }], trip, "2027-04-01")).toBeUndefined();
    // Never from its name.
    expect(arrivalBooking([b({ type: "transport", title: "Narita Express to Tokyo", endsAt: "2027-04-01T15:20:00+00:00" })], trip, "2027-04-01")).toBeUndefined();
    expect(arrivalBooking([{ ...overnight, cityId: "tokyo", toCityId: "sapporo" }], trip, "2027-04-01")).toBeUndefined();
    expect(arrivalBooking([b({ type: "transport", endsAt: "2027-04-01T15:20:00+00:00", cityId: "tokyo", toCityId: "tokyo" })], trip, "2027-04-01")).toBeUndefined();
  });

  it("gives no time when the booking has none, and doesn't guess one", () => {
    expect(arrivalBooking([{ ...overnight, endsAt: "2027-04-01T00:00:00+00:00", endTimeKnown: false }], trip, "2027-04-01")).toEqual({ kind: "flight", atMin: null });
    // Only a start: when it gets in is unknown.
    expect(arrivalBooking([b({ startsOn: "2027-04-01", startsAt: "2027-04-01T08:00:00+00:00" })], trip, "2027-04-01")).toEqual({ kind: "flight", atMin: null });
  });

  it("takes the one that lets them start latest, and a known time over an unknown one", () => {
    const train = b({ type: "transport", endsAt: "2027-04-01T17:00:00+00:00", toCityId: "tokyo" });
    // Flight 16:00 + its allowance is later than the train 17:00 + its own.
    expect(arrivalBooking([train, overnight], trip, "2027-04-01")).toEqual({ kind: "flight", atMin: 16 * 60 });
    const lateTrain = { ...train, endsAt: "2027-04-01T19:00:00+00:00" };
    expect(arrivalBooking([overnight, lateTrain], trip, "2027-04-01")).toEqual({ kind: "ride", atMin: 19 * 60 });
    const unknown = { ...overnight, endsAt: "2027-04-01T00:00:00+00:00", endTimeKnown: false };
    expect(arrivalBooking([unknown, train], trip, "2027-04-01")).toEqual({ kind: "ride", atMin: 17 * 60 });
  });
});
