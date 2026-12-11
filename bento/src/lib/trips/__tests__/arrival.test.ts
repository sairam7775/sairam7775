/** The arrival checklist: when it shows, what is on it, what is ticked. */
import { describe, expect, it } from "vitest";
import { ARRIVAL_HIDDEN, ARRIVAL_STEPS, arrivalKey, arrivalList, isArrivalStep } from "../arrival";

const list = (over: Partial<Parameters<typeof arrivalList>[0]> = {}) =>
  arrivalList({ start: "2027-04-10", end: "2027-04-20", today: "2027-03-20", firstCity: "Kyoto", dismissed: new Set(), ...over });

describe("when it shows", () => {
  it("from any time before the trip to the day after arriving", () => {
    expect(list({ today: "2026-01-01" })).not.toBeNull();
    expect(list({ today: "2027-04-10" })).not.toBeNull();
    expect(list({ today: "2027-04-11" })).not.toBeNull();
    expect(list({ today: "2027-04-12" })).toBeNull();
  });
  it("not for a trip with no dates", () => {
    expect(list({ start: null })).toBeNull();
    expect(list({ start: "2027-4-1" })).toBeNull();
  });
  it("not after a one-day trip is over", () => {
    expect(list({ end: "2027-04-10", today: "2027-04-11" })).toBeNull();
  });
  it("opens by itself in the last 30 days, and only while something is left", () => {
    expect(list({ today: "2027-03-10" })!.open).toBe(false); // 31 days before
    expect(list({ today: "2027-03-11" })!.open).toBe(true);
    expect(list({ today: "2027-04-11" })!.open).toBe(true);
    expect(list({ dismissed: new Set(ARRIVAL_STEPS.map(arrivalKey)) })!.open).toBe(false);
  });
});

describe("what is on it", () => {
  it("has two groups holding every step once", () => {
    const l = list()!;
    expect(l.groups.map((g) => g.id)).toEqual(["before", "landing"]);
    expect(l.groups.flatMap((g) => g.steps.map((s) => s.id))).toEqual([...ARRIVAL_STEPS]);
    for (const s of l.groups.flatMap((g) => g.steps)) {
      expect(s.title.trim()).not.toBe("");
      expect(s.detail.trim()).not.toBe("");
    }
  });
  it("names the first city on the way to the hotel, when there is one", () => {
    const hotel = (firstCity: string | null) => list({ firstCity })!.groups.flatMap((g) => g.steps).find((s) => s.id === "hotel")!.title;
    expect(hotel("Kyoto")).toContain("Kyoto");
    expect(hotel(null)).not.toContain("null");
    expect(hotel(null)).not.toBe(hotel("Kyoto"));
  });
  it("links only to official sites, over https", () => {
    const hosts = list()!.groups.flatMap((g) => g.steps).filter((s) => s.link).map((s) => new URL(s.link!.href));
    expect(hosts.every((u) => u.protocol === "https:")).toBe(true);
    expect(hosts.map((u) => u.hostname).sort()).toEqual(["services.digital.go.jp", "www.japan.travel", "www.japan.travel", "www.mhlw.go.jp"]);
  });
  // A year goes stale in a list nobody re-reads.
  it("names no year", () => {
    for (const s of list()!.groups.flatMap((g) => g.steps)) expect(`${s.title} ${s.detail}`).not.toMatch(/\b20\d\d\b/);
  });
});

describe("ticks", () => {
  it("counts what is done", () => {
    const l = list({ dismissed: new Set(["arrival:ic", "busy:obon:2027", "arrival:nonsense"]) })!;
    expect([l.done, l.total]).toEqual([1, 8]);
    expect(l.groups.flatMap((g) => g.steps).filter((s) => s.done).map((s) => s.id)).toEqual(["ic"]);
  });
  it("is hidden as a whole by its own key, which no step shares", () => {
    expect(list()!.hidden).toBe(false);
    expect(list({ dismissed: new Set([ARRIVAL_HIDDEN]) })!.hidden).toBe(true);
    expect(ARRIVAL_STEPS.map(arrivalKey)).not.toContain(ARRIVAL_HIDDEN);
  });
  it("knows its own steps only", () => {
    expect(isArrivalStep("ic")).toBe(true);
    expect(isArrivalStep("hidden")).toBe(false);
    expect(isArrivalStep("toString")).toBe(false);
  });
});
