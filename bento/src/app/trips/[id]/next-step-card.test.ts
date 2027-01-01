/** The prompt at the top of a plan that has a route and no planned day. */
import { createElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const track = vi.hoisted(() => vi.fn());
const openTripEdit = vi.hoisted(() => vi.fn());
vi.mock("@/lib/analytics/client", () => ({ track }));
vi.mock("./edit-event", () => ({ openTripEdit, onOpenTripEdit: () => () => {} }));

const { NextStepCard } = await import("./next-step-card");
const { AskLink } = await import("./ask-link");
const { copy } = await import("@/copy");

const TRIP = "11111111-1111-4111-8111-111111111111";
const html = (step: "plan-days" | "add-dates") => renderToStaticMarkup(createElement(NextStepCard, { tripId: TRIP, step }));

/** Every element in a tree that isn't rendered yet, children first-level down. */
function elements(node: ReactNode): ReactElement<Record<string, unknown>>[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!isValidElement(node)) return [];
  const el = node as ReactElement<Record<string, unknown>>;
  return [el, ...elements(el.props.children as ReactNode)];
}
const tree = (step: "plan-days" | "add-dates") => elements(NextStepCard({ tripId: TRIP, step }));
const click = { metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, button: 0, preventDefault: vi.fn() };

beforeEach(() => { track.mockClear(); openTripEdit.mockClear(); click.preventDefault.mockClear(); });

describe("NextStepCard", () => {
  it("with dates, offers to plan the days: the button fills the chat box with 'Plan my days'", () => {
    const out = html("plan-days");
    expect(out).toContain(copy.trip.nextStep.planDays.title);
    expect(out).toContain(`>${copy.chat.examples.days}</a>`);
    // Without JavaScript the address fills the box too (the plan reads ?ask=plan-days).
    expect(out).toContain(`href="/trips/${TRIP}?ask=plan-days#bento-man"`);
    expect(out).not.toContain(copy.trip.edit.addDates);
    const ask = tree("plan-days").find((e) => e.type === AskLink)!;
    expect(ask.props.question).toBe(copy.chat.examples.days);
  });

  it("with no dates, its action is adding them, since days can't be planned without a start date", () => {
    const out = html("add-dates");
    expect(out).toContain(copy.trip.nextStep.addDates.title);
    expect(out).toContain(`href="#trip-edit"`);
    expect(out).toContain(`>${copy.trip.edit.addDates}</a>`);
    expect(out).not.toContain(copy.chat.examples.days);
  });

  it("counts its use by name only", () => {
    const ask = tree("plan-days").find((e) => e.type === AskLink)!;
    (ask.props.onAsk as () => void)();
    expect(track).toHaveBeenCalledWith("next_step_used", { step: "plan_days" });

    const add = tree("add-dates").find((e) => e.type === "a" && e.props.href === "#trip-edit")!;
    (add.props.onClick as (e: typeof click) => void)(click);
    expect(click.preventDefault).toHaveBeenCalled();
    expect(openTripEdit).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenLastCalledWith("next_step_used", { step: "add_dates" });
  });

  it("leaves a click that opens a new tab to the browser", () => {
    const add = tree("add-dates").find((e) => e.type === "a" && e.props.href === "#trip-edit")!;
    (add.props.onClick as (e: typeof click) => void)({ ...click, metaKey: true });
    expect(openTripEdit).not.toHaveBeenCalled();
  });
});
