import { describe, expect, it } from "vitest";
import { buildGraph } from "@/lib/transit/graph";
import { stations, edges } from "@/lib/transit/seed/kansai-sanyo";
import { planDay } from "../schedule";
import { travelFromGraph } from "../travel";
import { AFTER_LANDING_MIN, AFTER_RIDE_IN_MIN, bookedArrivalMin } from "../booked-arrival";
import { copy } from "@/copy";
import { kyoto, owner } from "../__fixtures__/kyoto";

const travel = travelFromGraph(buildGraph(stations, edges));
const WED = "2026-11-25";
// The usual start of a traveller who doesn't mind crowds: 09:00.
const later = { ...owner, crowdTolerance: 0.6 };
const day = (over: Partial<Parameters<typeof planDay>[0]> = {}) =>
  planDay({ date: WED, cityId: "kyoto-city", places: kyoto, traveller: later, travel, ...over });
const clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const first = (plan: ReturnType<typeof planDay>) => Math.min(...plan.items.map((i) => i.startMin));
const w = copy.plan.warnings;

describe("a day with a booked arrival", () => {
  it("never puts a stop before a 16:00 landing and the time to get into the city", () => {
    const lands = 16 * 60;
    const floor = lands + AFTER_LANDING_MIN;
    // A packed day still has a stop that evening, after the arrival.
    const packed = day({ arrival: { kind: "flight", atMin: lands }, traveller: { ...later, pace: "packed" } });
    expect(packed.items.length).toBeGreaterThan(0);
    for (const it of packed.items) expect(it.startMin).toBeGreaterThanOrEqual(floor);
    expect(packed.warnings).toContain(w.bookedArrival(clock(floor), clock(lands), "flight", copy.time.duration(AFTER_LANDING_MIN)));
    // A standard day has nothing left, and says so without naming a start.
    const standard = day({ arrival: { kind: "flight", atMin: lands } });
    expect(standard.items).toEqual([]);
    expect(standard.warnings).toContain(w.arrivalNoTime("16:00", "flight"));
    expect(standard.warnings.join(" ")).not.toMatch(/Nothing is planned before/);
    // Without the booking the same day starts at 09:00.
    expect(first(day())).toBe(9 * 60);
  });

  it("gives a 16:00 landing no more time than the same day reached by a ride arriving at 18:30", () => {
    const floor = 16 * 60 + AFTER_LANDING_MIN;
    for (const pace of ["relaxed", "standard", "packed"] as const) {
      const traveller = { ...later, pace };
      const flown = day({ arrival: { kind: "flight", atMin: 16 * 60 }, traveller });
      const byTrain = day({ traveller, move: { fromCityId: "osaka-city", trainMin: floor - 9 * 60 - 60, minutes: floor - 9 * 60 } });
      expect(flown.budgetMin).toBe(byTrain.budgetMin);
      expect(flown.activeMin).toBeLessThanOrEqual(byTrain.activeMin);
      expect(flown.dayEndMin).toBe(byTrain.dayEndMin);
    }
  });

  it("still plans a real afternoon after a 09:00 landing", () => {
    const plan = day({ arrival: { kind: "flight", atMin: 9 * 60 } });
    expect(plan.items.length).toBeGreaterThanOrEqual(3);
    expect(first(plan)).toBeGreaterThanOrEqual(9 * 60 + AFTER_LANDING_MIN);
    expect(plan.budgetMin).toBe(day().budgetMin - AFTER_LANDING_MIN);
  });

  it("allows less after a booked ride into the city than after a flight", () => {
    const lands = 12 * 60;
    const plan = day({ arrival: { kind: "ride", atMin: lands } });
    expect(AFTER_RIDE_IN_MIN).toBeLessThan(AFTER_LANDING_MIN);
    expect(plan.items.length).toBeGreaterThan(0);
    expect(first(plan)).toBeGreaterThanOrEqual(lands + AFTER_RIDE_IN_MIN);
    expect(plan.warnings).toContain(w.bookedArrival(clock(lands + AFTER_RIDE_IN_MIN), clock(lands), "ride", copy.time.duration(AFTER_RIDE_IN_MIN)));
  });

  it("keeps a start the traveller named, and says it is before they could be there", () => {
    const plan = day({ arrival: { kind: "flight", atMin: 16 * 60 }, dayStartMin: 18 * 60, startNamed: true, traveller: { ...later, pace: "packed" } });
    expect(plan.dayStartMin).toBe(18 * 60);
    expect(plan.items.length).toBeGreaterThan(0);
    expect(first(plan)).toBeGreaterThanOrEqual(18 * 60);
    for (const it of plan.items) expect(it.startMin).toBeGreaterThanOrEqual(18 * 60);
    expect(plan.warnings).toContain(w.beforeBookedArrival("18:00", clock(16 * 60 + AFTER_LANDING_MIN), "flight"));
    expect(plan.warnings.some((x) => x.startsWith(w.bookedArrival("", "", "flight", "").slice(0, 12)))).toBe(false);
    // A named start after the arrival is simply theirs.
    const late = day({ arrival: { kind: "flight", atMin: 10 * 60 }, dayStartMin: 13 * 60, startNamed: true });
    expect(late.dayStartMin).toBe(13 * 60);
    expect(late.warnings.filter((x) => /flight/.test(x))).toEqual([]);
  });

  it("lifts a start kept from the saved day to the arrival", () => {
    const plan = day({ arrival: { kind: "flight", atMin: 10 * 60 }, dayStartMin: 9 * 60 });
    expect(plan.dayStartMin).toBe(10 * 60 + AFTER_LANDING_MIN);
    expect(plan.items.length).toBeGreaterThan(0);
    expect(first(plan)).toBeGreaterThanOrEqual(10 * 60 + AFTER_LANDING_MIN);
  });

  it("does not guess a time it doesn't have: the usual start, and it asks", () => {
    const plan = day({ arrival: { kind: "flight", atMin: null } });
    expect(plan.dayStartMin).toBe(9 * 60);
    expect(first(plan)).toBe(9 * 60);
    expect(plan.warnings).toContain(w.arrivalTimeUnknown("09:00", "flight"));
  });

  it("says plainly when a landing leaves no time, and names no start it doesn't use", () => {
    const plan = day({ arrival: { kind: "flight", atMin: 21 * 60 } });
    expect(plan.items).toEqual([]);
    expect(plan.warnings).toContain(w.arrivalNoTime("21:00", "flight"));
    expect(plan.warnings.join(" ")).not.toMatch(/Nothing is planned before/);
    expect(plan.arrivalLine).toBe(w.arrivalNoTime("21:00", "flight"));
  });

  it("plans nothing on a day the landing leaves no time for, and says why", () => {
    const plan = day({ arrival: { kind: "flight", atMin: 23 * 60 } });
    expect(plan.items).toEqual([]);
    expect(plan.warnings).toContain(w.arrivalNoTime("23:00", "flight"));
  });

  it("changes nothing when the landing is before the usual start allows for", () => {
    const early = day({ arrival: { kind: "flight", atMin: 6 * 60 } });
    expect(early.items.map((i) => [i.placeId, i.startMin])).toEqual(day().items.map((i) => [i.placeId, i.startMin]));
    expect(early.warnings).toEqual(day().warnings);
  });

  it("calls a crowd unavoidable when the arrival is after the quiet window", () => {
    // Kiyomizu is quiet only before 08:00; landing at 07:00 they can't be there before 09:30.
    const pin = { locked: [{ placeId: "kyt-kiyomizu", startMin: 11 * 60 }], traveller: owner };
    const kiyomizu = (plan: ReturnType<typeof planDay>) => plan.items.find((i) => i.placeId === "kyt-kiyomizu")!.reason;
    expect(kiyomizu(day({ ...pin, arrival: { kind: "flight", atMin: 7 * 60 } }))).toContain(copy.plan.reasons.busiestHour);
    expect(kiyomizu(day(pin))).not.toContain(copy.plan.reasons.busiestHour);
  });

  it("adds a day trip's train there, and a train on from another landing city, and says each", () => {
    const move = { fromCityId: "osaka-city", trainMin: 30, minutes: 60, beforeMin: 30, dayTrip: true as const };
    expect(bookedArrivalMin({ kind: "flight", atMin: 10 * 60 }, move)).toBe(10 * 60 + AFTER_LANDING_MIN + 30);
    const onward = { fromName: "Tokyo", toName: "Kyoto", min: 134 };
    expect(bookedArrivalMin({ kind: "flight", atMin: 8 * 60, onward }, undefined)).toBe(8 * 60 + AFTER_LANDING_MIN + 134);
    // The line's parts add up to its time.
    const on = day({ arrival: { kind: "flight", atMin: 8 * 60, onward } });
    expect(on.dayStartMin).toBe(8 * 60 + 150 + 134);
    expect(on.warnings).toContain(w.bookedArrival(clock(8 * 60 + 150 + 134), "08:00", "flight", "2h 30m", { from: "Tokyo", to: "Kyoto", time: "2h 14m" }));
    const trip = day({ arrival: { kind: "flight", atMin: 10 * 60 }, move });
    expect(trip.warnings).toContain(w.bookedArrival("13:00", "10:00", "flight", "2h 30m", null, "30m"));
    expect(w.bookedArrival("13:00", "10:00", "flight", "2h 30m", null, "30m")).toContain("2h 30m to leave the airport and get into the city, then 30m to get to this day's city");
    expect(bookedArrivalMin({ kind: "flight", atMin: null }, move)).toBeNull();
    expect(bookedArrivalMin(undefined, undefined)).toBeNull();
  });
});
