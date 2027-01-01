/** Under a proposal just accepted: Bento Man's note, the next step after a
 *  first route (in the chat, where a phone's sheet covers the page), and on
 *  Bookings a way to see the change on the plan. */
import { createElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const track = vi.hoisted(() => vi.fn());
const askBentoMan = vi.hoisted(() => vi.fn());
const openTripEdit = vi.hoisted(() => vi.fn());
vi.mock("./actions", () => ({ acceptProposal: async () => {}, rejectProposal: async () => {} }));
vi.mock("@/lib/analytics/client", () => ({ track }));
vi.mock("./ask-event", async (real) => ({ ...(await real<typeof import("./ask-event")>()), askBentoMan }));
vi.mock("./edit-event", async (real) => ({ ...(await real<typeof import("./edit-event")>()), openTripEdit }));

const { AcceptedNote } = await import("./proposal-card");
const { copy } = await import("@/copy");
const inPlan = copy.proposal.inPlan.replace("'", "&#x27;");

function elements(node: ReactNode): ReactElement<Record<string, unknown>>[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!isValidElement(node)) return [];
  const el = node as ReactElement<Record<string, unknown>>;
  return [el, ...elements(el.props.children as ReactNode)];
}
const button = (next: "plan-days" | "add-dates") => elements(AcceptedNote({ planHref: null, next })).find((e) => e.type === "button")!;

beforeEach(() => { track.mockClear(); askBentoMan.mockClear(); openTripEdit.mockClear(); });

describe("AcceptedNote", () => {
  it("says it's in the plan, with a link to it when there is one", () => {
    const out = renderToStaticMarkup(createElement(AcceptedNote, { planHref: "/trips/t1?day=2027-04-10", next: null }));
    expect(out).toContain(inPlan);
    expect(out).toContain(`href="/trips/t1?day=2027-04-10"`);
    expect(out).toContain(copy.proposal.seeOnPlan);
  });

  it("on the plan itself, says it's there and links nowhere", () => {
    const out = renderToStaticMarkup(createElement(AcceptedNote, { planHref: null, next: null }));
    expect(out).toContain(inPlan);
    expect(out).not.toContain("href=");
    expect(out).not.toContain("<button");
  });

  it("after a first route with dates, offers Plan my days, which fills the box", () => {
    expect(renderToStaticMarkup(createElement(AcceptedNote, { planHref: null, next: "plan-days" }))).toContain(`>${copy.chat.examples.days}</button>`);
    (button("plan-days").props.onClick as () => void)();
    expect(askBentoMan).toHaveBeenCalledWith(copy.chat.examples.days);
    expect(track).toHaveBeenCalledWith("next_step_used", { step: "plan_days", where: "chat" });
  });

  it("after a first route with no dates, offers Add dates, which closes the chat and opens the dates", () => {
    expect(renderToStaticMarkup(createElement(AcceptedNote, { planHref: null, next: "add-dates" }))).toContain(`>${copy.trip.edit.addDates}</button>`);
    (button("add-dates").props.onClick as () => void)();
    expect(openTripEdit).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith("next_step_used", { step: "add_dates", where: "chat" });
  });
});
