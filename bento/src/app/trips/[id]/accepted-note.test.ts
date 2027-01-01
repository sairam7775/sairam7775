/** Under a proposal just accepted: Bento Man's note, and on Bookings a way
 *  to see the change on the plan. After a first route the chat's own next
 *  message (after-route-message.tsx) carries the next step. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const track = vi.hoisted(() => vi.fn());
vi.mock("./actions", () => ({ acceptProposal: async () => {}, rejectProposal: async () => {} }));
vi.mock("@/lib/analytics/client", () => ({ track }));

const { AcceptedNote } = await import("./proposal-card");
const { copy } = await import("@/copy");
const inPlan = copy.proposal.inPlan.replace("'", "&#x27;");


beforeEach(() => { track.mockClear(); });

describe("AcceptedNote", () => {
  it("says it's in the plan, with a link to it when there is one", () => {
    const out = renderToStaticMarkup(createElement(AcceptedNote, { planHref: "/trips/t1?day=2027-04-10" }));
    expect(out).toContain(inPlan);
    expect(out).toContain(`href="/trips/t1?day=2027-04-10"`);
    expect(out).toContain(copy.proposal.seeOnPlan);
  });

  it("on the plan itself, says it's there and links nowhere", () => {
    const out = renderToStaticMarkup(createElement(AcceptedNote, { planHref: null }));
    expect(out).toContain(inPlan);
    expect(out).not.toContain("href=");
    expect(out).not.toContain("<button");
  });

  it("offers no button of its own after a first route: the chat's next message carries the step", () => {
    const out = renderToStaticMarkup(createElement(AcceptedNote, { planHref: null }));
    expect(out).not.toContain("<button");
    expect(out).not.toContain(copy.chat.examples.days);
    expect(out).not.toContain(copy.trip.edit.addDates);
  });
});
