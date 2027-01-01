/** Accept or Reject takes its button away. When the pressed button had the
 *  focus, it moves to what the traveller reads next: the chat's next step
 *  after a first route, else the card's own answer ("It's in your plan.",
 *  "Rejected"). Heard once: a step that took the focus isn't said again in
 *  the live region. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { Proposal } from "@/lib/bento-man/diff";

vi.mock("./actions", () => ({ acceptProposal: async () => {}, rejectProposal: async () => {} }));
vi.mock("./after-route-actions", () => ({ answerBookingsAsk: vi.fn() }));
vi.mock("@/lib/analytics/client", () => ({ track: vi.fn() }));

const { AcceptedNote, ProposalCard, answeredFocusTarget, focusAfterAnswer } = await import("./proposal-card");
const { sayStepAloud } = await import("./after-route-message");
const { shownStatus } = await import("./chat");
const { copy } = await import("@/copy");

const el = (name: string, inside: string[] = []) => ({ name, contains: (o: { name: string } | null) => o?.name === name || inside.includes(o?.name ?? "") }) as unknown as HTMLElement;
const root = (map: Record<string, HTMLElement | null>) => ({ querySelector: (q: string) => map[q] ?? null }) as unknown as ParentNode;
const name = (e: HTMLElement | null) => (e as unknown as { name: string } | null)?.name ?? null;

describe("answeredFocusTarget", () => {
  it("is the chat's next step when it shows one", () => {
    const card = root({ "[data-answered]": el("note") });
    const chat = root({ "[data-after-route]": el("step") });
    expect(name(answeredFocusTarget(card, chat))).toBe("step");
  });

  it("is the card's own answer otherwise", () => {
    const card = root({ "[data-answered]": el("note") });
    expect(name(answeredFocusTarget(card, root({})))).toBe("note");
    expect(name(answeredFocusTarget(card, null))).toBe("note");
  });
});

describe("the card's answer can take the focus, named with what was answered", () => {
  const proposal: Proposal = { summary: "Kyoto, two nights", days: [] } as unknown as Proposal;
  const card = (status: "accepted" | "rejected") =>
    renderToStaticMarkup(createElement(ProposalCard, { tripId: "t1", messageId: "m1", proposal, status, cityNames: {} }));
  const target = (html: string) => html.match(/<[a-z]+[^>]*data-answered=""[^>]*>/)?.[0] ?? "";

  it("accepted: the note, focusable by script only, named with the proposal, no live region (focus reads it once)", () => {
    const out = renderToStaticMarkup(createElement(AcceptedNote, { planHref: null, label: copy.proposal.answered.accepted("Kyoto, two nights") }));
    const el = target(out);
    expect(el).toContain('tabindex="-1"');
    expect(el).toContain('role="group"');
    expect(el).toContain(`aria-label="${copy.proposal.answered.accepted("Kyoto, two nights").replace("'", "&#x27;")}"`);
    expect(out).not.toContain('role="status"');
  });

  it("rejected: the card's header, named in words, not the upper-case tag", () => {
    const el = target(card("rejected"));
    expect(el).toContain('tabindex="-1"');
    expect(el).toContain('role="group"');
    expect(el).toContain(`aria-label="${copy.proposal.answered.rejected("Kyoto, two nights")}"`);
    expect(copy.proposal.answered.rejected("Kyoto, two nights")).toBe("Rejected: Kyoto, two nights");
  });

  it("an accepted card says it's in the plan, named with the proposal", () => {
    expect(copy.proposal.answered.accepted("Kyoto, two nights")).toBe("It's in your plan: Kyoto, two nights");
  });
});

describe("focusAfterAnswer: where the focus goes once Accept or Reject has gone", () => {
  const focused: string[] = [];
  const el = (name: string) => ({ name, focus: () => focused.push(name) }) as unknown as HTMLElement;
  const body = el("body");
  const doc = (active: HTMLElement | null) => ({ activeElement: active, body }) as unknown as Document;
  const card = { querySelector: (q: string) => (q === "[data-answered]" ? el("note") : null), closest: () => ({ querySelector: (q: string) => (q === "[data-after-route]" ? el("step") : null) }) } as unknown as HTMLElement;
  const lone = { querySelector: (q: string) => (q === "[data-answered]" ? el("note") : null), closest: () => null } as unknown as HTMLElement;

  it("moves a lost focus to the chat's next step, or else to the card's answer", () => {
    focused.length = 0;
    focusAfterAnswer("proposed", "accepted", doc(body), card);
    focusAfterAnswer("proposed", "rejected", doc(null), lone);
    expect(focused).toEqual(["step", "note"]);
  });

  it("leaves focus the traveller put elsewhere, and does nothing unless the card was just answered", () => {
    focused.length = 0;
    focusAfterAnswer("proposed", "accepted", doc(el("link")), card);
    focusAfterAnswer("accepted", "accepted", doc(body), card);
    focusAfterAnswer("proposed", "proposed", doc(body), card);
    expect(focused).toEqual([]);
  });
});

describe("sayStepAloud: the step is said in the live region once", () => {
  it("not when the focus has moved onto it (focus reads it)", () => {
    const step = el("step", ["button"]);
    expect(sayStepAloud(step, el("step"))).toBe(false);
    expect(sayStepAloud(step, el("button"))).toBe(false);
  });

  it("when the focus is elsewhere, or there is no step on screen", () => {
    expect(sayStepAloud(el("step"), el("link"))).toBe(true);
    expect(sayStepAloud(null, el("link"))).toBe(true);
  });
});

describe("shownStatus: a card turns answered in the same render as the page's news", () => {
  const m = { id: "m1", status: "proposed" as const };
  it("takes the server's answer once it has one, while nothing is being sent", () => {
    expect(shownStatus(m, new Map([["m1", "accepted"]]), false)).toBe("accepted");
    expect(shownStatus(m, new Map(), false)).toBe("proposed");
  });

  it("keeps its own while Bento Man is answering (the server's list lags the turn)", () => {
    expect(shownStatus(m, new Map([["m1", "accepted"]]), true)).toBe("proposed");
  });
});
