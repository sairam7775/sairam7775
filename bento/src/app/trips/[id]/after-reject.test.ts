/** After Reject, one scripted line under the rejected card: what to say
 *  instead, in the page's words (never a model's, never stored), with a
 *  starter for a first route that only fills the box. Only while that card
 *  is the last thing in the chat. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { Proposal } from "@/lib/bento-man/diff";

vi.mock("./actions", () => ({ acceptProposal: async () => {}, rejectProposal: async () => {} }));
vi.mock("./after-route-actions", () => ({ answerBookingsAsk: vi.fn() }));
vi.mock("@/lib/analytics/client", () => ({ track: vi.fn() }));

const { afterReject, AfterRejectMessage, rejectedTail, rejectedNoteSaid, rejectedNoteKept } = await import("./after-reject");
const { laterSuccess, speak } = await import("./chat");
const { copy } = await import("@/copy");
const t = copy.chat.afterReject;

const city = { cityId: "kyoto-city", name: "Kyoto", nights: 2, reason: null, budgetBand: null, arriveDate: null, departDate: null, tier: "deep" };
const route = (before: unknown[]) => ({ summary: "Kyoto", route: { kind: "route", before, after: [city], summary: "Kyoto", verdict: "fine", arithmetic: "", legs: [] }, days: [] }) as unknown as Proposal;
const days = { summary: "Day 1", days: [{ date: "2027-03-03" }] } as unknown as Proposal;
const dates = { summary: "Dates", dates: { before: {}, after: {} }, days: [] } as unknown as Proposal;

describe("afterReject: what the line says", () => {
  it("a first route: other cities or nights, with one starter that fills the box", () => {
    expect(afterReject(route([]))).toEqual({ text: t.route, chip: t.chip });
  });

  it("a later route: the same words, no starter", () => {
    expect(afterReject(route([city]))).toEqual({ text: t.route, chip: null });
  });

  it("days: what to add, drop or swap; dates: which dates instead", () => {
    expect(afterReject(days)).toEqual({ text: t.days, chip: null });
    expect(afterReject(dates)).toEqual({ text: t.dates, chip: null });
  });
});

describe("rejectedTail: shown only while the rejected card is the last message", () => {
  const msg = (id: string, status: "proposed" | "accepted" | "rejected" | null, proposal: Proposal | null = route([])) => ({ id, role: "assistant" as const, content: "x", proposal, status });
  const none = new Map();
  it("the last message, rejected, while nothing is being sent", () => {
    expect(rejectedTail([msg("a", null, null), msg("b", "rejected")], none, false)?.id).toBe("b");
  });

  it("not once something follows it, while Bento Man answers, or for any other answer", () => {
    expect(rejectedTail([msg("b", "rejected"), { id: "u", role: "user" as const, content: "y", proposal: null, status: null }], none, false)).toBeNull();
    expect(rejectedTail([msg("b", "rejected")], none, true)).toBeNull();
    expect(rejectedTail([msg("b", "accepted")], none, false)).toBeNull();
    expect(rejectedTail([msg("b", "proposed")], none, false)).toBeNull();
    expect(rejectedTail([], none, false)).toBeNull();
  });

  it("follows the server's answer as soon as the page has it", () => {
    expect(rejectedTail([msg("b", "proposed")], new Map([["b", "rejected"]]), false)?.id).toBe("b");
  });
});

describe("rejectedNoteSaid: said once to a screen reader when it appears, not on arrival", () => {
  it("a newly rejected card while the page is open", () => {
    expect(rejectedNoteSaid(null, "b")).toBe(true);
  });
  it("not on the page's arrival, nor again, nor when it goes", () => {
    expect(rejectedNoteSaid(undefined, "b")).toBe(false);
    expect(rejectedNoteSaid("b", "b")).toBe(false);
    expect(rejectedNoteSaid("b", null)).toBe(false);
  });
  it("not again when the card goes and comes back (a send cut off before a word drops the unsent message)", () => {
    // Walk the card through b, gone, b again, then a later card c.
    let kept: string | null | undefined = undefined;
    const said: boolean[] = [];
    for (const next of [null, "b", null, "b", "c"]) {
      said.push(rejectedNoteSaid(kept, next));
      kept = rejectedNoteKept(kept, next);
    }
    expect(said).toEqual([false, true, false, false, true]);
  });
  it("remembers the last card said, and on arrival whatever was there", () => {
    expect(rejectedNoteKept(undefined, null)).toBeNull();
    expect(rejectedNoteKept(undefined, "b")).toBe("b");
    expect(rejectedNoteKept("b", null)).toBe("b");
    expect(rejectedNoteKept("b", "c")).toBe("c");
  });
});

describe("AfterRejectMessage", () => {
  it("his words in his bubble, and the starter as a button that only fills the box", () => {
    const onChip = vi.fn();
    const out = renderToStaticMarkup(createElement(AfterRejectMessage, { text: t.route, chip: t.chip, onChip }));
    expect(out).toContain(t.route.replace(/'/g, "&#x27;"));
    expect(out).toContain(`>${t.chip}</button>`);
    expect(out).toContain("data-after-reject");
    expect(out).not.toContain("<form");
  });

  it("no button without a starter", () => {
    expect(renderToStaticMarkup(createElement(AfterRejectMessage, { text: t.days, chip: null, onChip: vi.fn() }))).not.toContain("<button");
  });
});

describe("laterSuccess: a stale alert goes once something later works", () => {
  const s = (entries: [string, "proposed" | "accepted" | "rejected" | null][], step: "dates" | "bookings" | "places" | "uncovered" | null = null) => ({ statuses: new Map(entries), step });
  it("a proposal answered, or the chat's step moving on", () => {
    expect(laterSuccess(s([["a", "proposed"]]), s([["a", "accepted"]]))).toBe(true);
    expect(laterSuccess(s([["a", "proposed"]]), s([["a", "rejected"]]))).toBe(true);
    expect(laterSuccess(s([], "dates"), s([], "bookings"))).toBe(true);
    expect(laterSuccess(s([], null), s([], "dates"))).toBe(true);
  });

  it("not the step ending: a first message stored, then failing, refreshes the page with no step", () => {
    expect(laterSuccess(s([], "places"), s([], null))).toBe(false);
    expect(laterSuccess(s([["a", "accepted"]], "bookings"), s([["a", "accepted"]], null))).toBe(false);
  });

  it("not a page refreshed with nothing new (the failure itself refreshes it)", () => {
    expect(laterSuccess(s([["a", "proposed"]], "dates"), s([["a", "proposed"]], "dates"))).toBe(false);
    expect(laterSuccess(s([["a", "accepted"]]), s([["a", "accepted"], ["b", null]]))).toBe(false);
  });
});

describe("speak: a line for the live region, heard again when it repeats", () => {
  it("empties the region, then says the line a frame later, so the same words twice are still a change", () => {
    const said: string[] = [];
    const frames: (() => void)[] = [];
    speak((text) => said.push(text), "Fair enough.", (run) => { frames.push(run); return frames.length; });
    expect(said).toEqual([""]);
    frames.forEach((run) => run());
    expect(said).toEqual(["", "Fair enough."]);
  });
});
