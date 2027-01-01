/** The prompt at the top of a plan that has a route and no planned day. */
import { createElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const track = vi.hoisted(() => vi.fn());
const openBentoMan = vi.hoisted(() => vi.fn());
vi.mock("@/lib/analytics/client", () => ({ track }));
vi.mock("./ask-event", async (real) => ({ ...(await real<typeof import("./ask-event")>()), openBentoMan }));

const { NextStepCard } = await import("./next-step-card");
const { AskLink } = await import("./ask-link");
const { copy } = await import("@/copy");

const TRIP = "11111111-1111-4111-8111-111111111111";
type Step = Parameters<typeof NextStepCard>[0]["step"];
const html = (step: Step, cities: string[] = ["Kyoto"]) => renderToStaticMarkup(createElement(NextStepCard, { tripId: TRIP, step, cities }));

function elements(node: ReactNode): ReactElement<Record<string, unknown>>[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!isValidElement(node)) return [];
  const el = node as ReactElement<Record<string, unknown>>;
  return [el, ...elements(el.props.children as ReactNode)];
}
const tree = (step: Step) => elements(NextStepCard({ tripId: TRIP, step, cities: ["Kyoto"] }));
const click = { metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, button: 0, preventDefault: vi.fn() };

beforeEach(() => { track.mockClear(); openBentoMan.mockClear(); click.preventDefault.mockClear(); });

describe("NextStepCard", () => {
  it("with dates, offers to plan the days: the button fills the chat box with 'Plan my days'", () => {
    const out = html("plan-days");
    expect(out).toContain(copy.trip.nextStep.planDays.title);
    expect(out).toContain(`>${copy.chat.examples.days}</a>`);
    // Without JavaScript the address fills the box too (the plan reads ?ask=plan-days).
    expect(out).toContain(`href="/trips/${TRIP}?ask=plan-days#bento-man"`);
    const ask = tree("plan-days").find((e) => e.type === AskLink)!;
    expect(ask.props.question).toBe(copy.chat.examples.days);
  });

  it("with no dates, says so with no button of its own: the Add dates pill and panel sit right by it", () => {
    const out = html("add-dates");
    expect(out).toContain(copy.trip.nextStep.addDates.title);
    expect(out).not.toContain("<a");
    expect(out).not.toContain("<button");
  });

  it("with days waiting for an answer, points to them instead of asking for more", () => {
    const out = html("waiting");
    expect(out).toContain(copy.trip.nextStep.waiting.title);
    expect(out).not.toContain(copy.chat.examples.days);
    const see = tree("waiting").find((e) => e.type === "a" && e.props.href === "#bento-man")!;
    (see.props.onClick as (e: typeof click) => void)(click);
    expect(openBentoMan).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith("next_step_used", { step: "waiting", where: "card" });
  });

  it("when no city on the route can be planned, says so in the usual words and offers no button", () => {
    const out = html("not-covered", ["Kagoshima", "Ibusuki"]);
    expect(out).toContain(copy.plan.route.notCovered("Kagoshima and Ibusuki").replace(/'/g, "&#x27;"));
    expect(out).not.toContain(copy.chat.examples.days);
    expect(out).not.toContain("<a");
  });

  it("asks about the trains between cities only when there are two or more", () => {
    const esc = (x: string) => x.replace(/'/g, "&#x27;");
    expect(html("not-covered", ["Kagoshima", "Ibusuki"])).toContain(esc(copy.trip.nextStep.notCovered.body(copy.plan.route.notCovered("Kagoshima and Ibusuki"), 2)));
    const one = html("not-covered", ["Kagoshima"]);
    expect(one).toContain(esc(copy.trip.nextStep.notCovered.body(copy.plan.route.notCovered("Kagoshima"), 1)));
    expect(one).not.toMatch(/trains/);
  });

  it("counts its use by name only", () => {
    const ask = tree("plan-days").find((e) => e.type === AskLink)!;
    (ask.props.onAsk as () => void)();
    expect(track).toHaveBeenCalledWith("next_step_used", { step: "plan_days", where: "card" });
  });
});
