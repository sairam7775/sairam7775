/** A day planned under cover, for rain the traveller mentioned, shows on
 *  the proposal card how much of each stop is under cover, in one small
 *  word each; any other proposal shows nothing extra. Rendered to static
 *  HTML, as the main-sights card test does. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { copy } from "@/copy";
import type { DayDiff, DiffItem, Proposal } from "@/lib/bento-man/diff";

// Server actions: never run here, only referenced by the forms.
vi.mock("./actions", () => ({ acceptProposal: vi.fn(), rejectProposal: vi.fn() }));
const { ProposalCard } = await import("./proposal-card");

const t = copy.proposal.shelter;
const stop = (placeId: string, name: string, shelter?: DiffItem["shelter"]): DiffItem => ({
  placeId, name, startMin: 540, endMin: 600, change: "added", locked: false, reason: "", reasonTerms: [], arriveDetail: null, arriveMode: null, arriveMinutes: null, durationMin: 60, costJpy: 0, nameJa: null,
  ...(shelter ? { shelter } : {}),
});
const day = (after: DiffItem[]): DayDiff => ({
  kind: "day", date: "2026-11-24", cityId: "kyoto-city", summary: "", after, removed: [], considered: [], warnings: [], activeMin: 60, slackMin: 0, budgetMin: 480, costJpy: 0, fareKind: "exact",
});
const card = (proposal: Proposal) =>
  renderToStaticMarkup(createElement(ProposalCard, { tripId: "t1", messageId: "m1", proposal, status: "proposed", cityNames: { "kyoto-city": "Kyoto" } }));

describe("the shelter cue", () => {
  it("names each stop's shelter on a day planned under cover", () => {
    const html = card({ summary: "", days: [day([stop("a", "A museum", "indoor"), stop("b", "A temple", "partly"), stop("c", "A garden", "outdoor")])] });
    // Each word in its own stop's row.
    const row = (name: string) => html.slice(html.indexOf(name), html.indexOf("</li>", html.indexOf(name)));
    expect(row("A museum")).toContain(`>${t.indoor}<`);
    expect(row("A temple")).toContain(`>${t.partly}<`);
    expect(row("A garden")).toContain(`>${t.outdoor}<`);
  });

  it("shows nothing on any other proposal", () => {
    const html = card({ summary: "", days: [day([stop("a", "A museum"), stop("c", "A garden")])] });
    for (const w of Object.values(t)) expect(html).not.toContain(w);
  });

  it("claims no weather: the words describe the place, never the day's rain", () => {
    for (const w of Object.values(t)) expect(w).not.toMatch(/rain|dry|wet|weather|forecast/i);
  });
});
