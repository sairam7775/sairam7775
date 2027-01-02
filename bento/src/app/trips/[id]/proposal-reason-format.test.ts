/** A city's reason on a route proposal is written by the model, so its
 *  light markdown is read as on the chat's replies: bold and emphasis only,
 *  on the one line, never a list or a link. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { Proposal } from "@/lib/bento-man/diff";

// Server actions: never run here, only referenced by the forms.
vi.mock("./actions", () => ({ acceptProposal: vi.fn(), rejectProposal: vi.fn() }));
const { ProposalCard } = await import("./proposal-card");

const routeWith = (reason: string): Proposal => ({
  summary: "route",
  route: { kind: "route", before: [], after: [{ cityId: "kyoto-city", name: "Kyoto", nights: 2, reason, budgetBand: null, arriveDate: null, departDate: null, tier: "deep" }], summary: "Kyoto", verdict: "fine", arithmetic: "1 city" },
  days: [],
});

const card = (reason: string) =>
  renderToStaticMarkup(createElement(ProposalCard, { tripId: "t1", messageId: "m1", proposal: routeWith(reason), status: "proposed", cityNames: { "kyoto-city": "Kyoto" }, cityTiers: { "kyoto-city": "deep" } }));

describe("a city's reason on the route card", () => {
  it("draws bold and emphasis, with no stars left", () => {
    const html = card("The **temples** and *quiet* lanes");
    expect(html).toContain("<strong>temples</strong>");
    expect(html).toContain("<em>quiet</em>");
    expect(html).not.toContain("**");
  });

  it("stays one line: no list, no link, HTML as text", () => {
    const html = card("* gardens [here](javascript:alert(1)) <b>x</b>");
    const reason = html.match(/<span class="basis-full text-\[0\.85rem\] text-ink-2">(.*?)<\/span>/)?.[1];
    expect(reason).toBe("* gardens here &lt;b&gt;x&lt;/b&gt;");
    expect(html).not.toContain("alert(1)");
  });
});
