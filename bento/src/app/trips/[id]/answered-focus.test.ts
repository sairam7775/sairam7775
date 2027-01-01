/** Accept or Reject takes its button away. When the pressed button had the
 *  focus, it moves to what the traveller reads next: the chat's next step
 *  after a first route, else the card's own answer ("It's in your plan.",
 *  "Rejected"). Heard once: a step that took the focus isn't said again in
 *  the live region. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import type { Proposal } from "@/lib/bento-man/diff";

vi.mock("./actions", () => ({ acceptProposal: async () => {}, rejectProposal: async () => {} }));
vi.mock("./after-route-actions", () => ({ answerBookingsAsk: vi.fn() }));
vi.mock("@/lib/analytics/client", () => ({ track: vi.fn() }));

const { AcceptedNote, ProposalCard, answeredFocusTarget } = await import("./proposal-card");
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

describe("the card's answer can take the focus", () => {
  const proposal: Proposal = { summary: "Kyoto, two nights", days: [] } as unknown as Proposal;
  const card = (status: "accepted" | "rejected") =>
    renderToStaticMarkup(createElement(ProposalCard, { tripId: "t1", messageId: "m1", proposal, status, cityNames: {} }));

  it("accepted: the note, focusable by script only and no live region (focus reads it once)", () => {
    const out = renderToStaticMarkup(createElement(AcceptedNote, { planHref: null }));
    expect(out).toMatch(/<p[^>]*data-answered=""[^>]*>[^<]*It&#x27;s in your plan/);
    expect(out).toMatch(/<p[^>]*tabindex="-1"/);
    expect(out).not.toContain('role="status"');
  });

  it("rejected: the card's status", () => {
    const out = card("rejected");
    expect(out).toMatch(new RegExp(`<span[^>]*data-answered=""[^>]*>${copy.proposal.status.rejected}</span>`));
    expect(out).toMatch(/<span[^>]*tabindex="-1"[^>]*>/);
  });

  it("moves there only when the pressed button's focus was lost", () => {
    const src = readFileSync(fileURLToPath(new URL("proposal-card.tsx", import.meta.url)), "utf8");
    expect(src).toMatch(/if \(answered && focusLost\(document\)\) answeredFocusTarget\(/);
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
