import { describe, expect, it, vi } from "vitest";
import { answeredRecorder, isFirstRoute } from "./proposal-answered";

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
