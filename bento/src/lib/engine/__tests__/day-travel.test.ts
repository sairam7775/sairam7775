/** A date's travel around a plan in a given city: what comes before the
 *  sightseeing and what comes after, to the night's bed. */
import { describe, expect, it } from "vitest";
import { dayTravel, MOVE_ALLOWANCE_MIN, UNKNOWN_TRAIN_MIN } from "../travel-day";

// Osaka 23–24 Nov, Kyoto 25–26 Nov (25th: the move from Osaka), Hiroshima 27–29 Nov.
const trip = { startDate: "2026-11-23", endDate: "2026-11-29" };
const route = [{ cityId: "osaka-city", nights: 2 }, { cityId: "kyoto-city", nights: 2 }, { cityId: "hiroshima-city", nights: 2 }];
// Asymmetric on purpose: there and back are never confused.
const T: Record<string, number> = {
  "osaka-city>kyoto-city": 30, "kyoto-city>osaka-city": 40,
  "osaka-city>nara-city": 50, "nara-city>kyoto-city": 45,
  "kyoto-city>nara-city": 35, "nara-city>osaka-city": 55,
  "osaka-city>hiroshima-city": 90, "hiroshima-city>kyoto-city": 100,
};
const trains = (from: string, to: string): number | null => T[`${from}>${to}`] ?? null;
const at = (date: string, cityId: string, t = trains) => dayTravel({ ...trip, route, date, cityId, trainMinutes: t });

describe("dayTravel on a travel day (Osaka to Kyoto)", () => {
  it("the day in the arrival city: the move first", () => {
    expect(at("2026-11-25", "kyoto-city")).toMatchObject({ bed: "kyoto-city", origin: "osaka-city", beforeMin: MOVE_ALLOWANCE_MIN + 30, afterMin: 0, dayTrip: false });
  });

  it("the day where they slept: the move after the sightseeing", () => {
    expect(at("2026-11-25", "osaka-city")).toMatchObject({ beforeMin: 0, afterMin: MOVE_ALLOWANCE_MIN + 30 });
  });

  it("a city off the route: the move there, then the train on to the bed", () => {
    expect(at("2026-11-25", "nara-city")).toMatchObject({ beforeMin: MOVE_ALLOWANCE_MIN + 50, afterMin: 45, dayTrip: false });
  });

  it("another stay of the route: the same, never the plain move alone", () => {
    expect(at("2026-11-25", "hiroshima-city")).toMatchObject({ beforeMin: MOVE_ALLOWANCE_MIN + 90, afterMin: 100 });
  });

  it("no train on record for the move: the cautious guess, said as one", () => {
    const r = at("2026-11-25", "kyoto-city", () => null);
    expect(r).toMatchObject({ beforeMin: MOVE_ALLOWANCE_MIN + UNKNOWN_TRAIN_MIN, guessed: true });
  });
});

describe("dayTravel on a day without a move", () => {
  it("in the bed's city: nothing", () => {
    expect(at("2026-11-26", "kyoto-city")).toMatchObject({ bed: "kyoto-city", origin: null, beforeMin: 0, afterMin: 0, dayTrip: false });
  });

  it("anywhere else: a day trip, there and back", () => {
    expect(at("2026-11-26", "nara-city")).toMatchObject({ beforeMin: 35, afterMin: 45, dayTrip: true, thereMin: 35, backMin: 45 });
  });

  it("a day trip with no train on record counts nothing and says so", () => {
    expect(at("2026-11-26", "nara-city", () => null)).toMatchObject({ beforeMin: 0, afterMin: 0, dayTrip: true, thereMin: null, backMin: null });
  });

  it("a date off the route has no context", () => {
    expect(at("2026-12-30", "kyoto-city")).toBeNull();
  });
});
