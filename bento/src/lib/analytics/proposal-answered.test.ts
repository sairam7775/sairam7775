import { describe, expect, it, vi } from "vitest";
import { answeredRecorder, answerEvents, isFirstRoute } from "./proposal-answered";

const props = { answer: "accepted", proposal_id: "m1", route: true, dates: false, days: 3, verdict: "fine" } as const;

describe("proposal_answered is recorded once per answer", () => {
  it("drops the second report of the same answer, whichever part of the page sends it", () => {
    const send = vi.fn();
    const record = answeredRecorder(send);
    record(props); // the proposal card
    record(props); // the card drawn again
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith("proposal_answered", props);
  });

  it("still records a different proposal, or a different answer", () => {
    const send = vi.fn();
    const record = answeredRecorder(send);
    record(props);
    record({ ...props, proposal_id: "m2" });
    record({ ...props, answer: "rejected" });
    expect(send).toHaveBeenCalledTimes(3);
  });
});

describe("first_route_accepted is about a trip's first route only", () => {
  const route = (before: unknown[]) => ({ route: { kind: "route", before, after: [], summary: "", verdict: "fine", arithmetic: "" } }) as never;
  it("is a route proposed on a trip with no cities", () => {
    expect(isFirstRoute(route([]))).toBe(true);
  });
  it("is not a change to a route there already is, nor a proposal without one", () => {
    expect(isFirstRoute(route([{ cityId: "kyoto" }]))).toBe(false);
    expect(isFirstRoute({ route: undefined })).toBe(false);
  });
});

describe("answerEvents: what the card sends when it turns answered", () => {
  const first = { route: { kind: "route", before: [], after: [], summary: "", verdict: "fine", arithmetic: "" }, dates: undefined, days: [] } as never;
  const later = { route: { kind: "route", before: [{ cityId: "kyoto" }], after: [], summary: "", verdict: "fine", arithmetic: "" }, dates: undefined, days: [] } as never;
  const daysOnly = { route: undefined, dates: undefined, days: [{ date: "2027-04-10" }] } as never;
  const names = (e: [string, unknown][]) => e.map(([n]) => n);
  it("sends first_route_accepted only for an accepted first route, with the page", () => {
    expect(answerEvents("m1", "proposed", "accepted", first, false)).toContainEqual(["first_route_accepted", { page: "plan" }]);
    expect(answerEvents("m1", "proposed", "accepted", first, true)).toContainEqual(["first_route_accepted", { page: "bookings" }]);
  });
  it("never for another accept, a rejection, or a card drawn already answered", () => {
    expect(names(answerEvents("m1", "proposed", "accepted", later, false))).toEqual(["proposal_answered"]);
    expect(names(answerEvents("m1", "proposed", "accepted", daysOnly, false))).toEqual(["proposal_answered"]);
    expect(names(answerEvents("m1", "proposed", "rejected", first, false))).toEqual(["proposal_answered"]);
    expect(answerEvents("m1", "accepted", "accepted", first, false)).toEqual([]);
    expect(answerEvents("m1", "proposed", "proposed", first, false)).toEqual([]);
  });
});
