/** Under a proposal just accepted: Bento Man's note, and on Bookings a way
 *  to see the change on the plan. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("./actions", () => ({ acceptProposal: async () => {}, rejectProposal: async () => {} }));

const { AcceptedNote } = await import("./proposal-card");
const { copy } = await import("@/copy");

describe("AcceptedNote", () => {
  it("says it's in the plan, with a link to it when there is one", () => {
    const out = renderToStaticMarkup(createElement(AcceptedNote, { planHref: "/trips/t1?day=2027-04-10" }));
    expect(out).toContain(copy.proposal.inPlan.replace("'", "&#x27;"));
    expect(out).toContain(`href="/trips/t1?day=2027-04-10"`);
    expect(out).toContain(copy.proposal.seeOnPlan);
  });

  it("on the plan itself, says it's there and links nowhere", () => {
    const out = renderToStaticMarkup(createElement(AcceptedNote, { planHref: null }));
    expect(out).toContain(copy.proposal.inPlan.replace("'", "&#x27;"));
    expect(out).not.toContain("href=");
  });
});
