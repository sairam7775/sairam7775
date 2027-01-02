/** What the chat says by itself after a first route (lib/trips/after-route.ts):
 *  a message in his bubble with buttons. Nothing is sent for the traveller
 *  and no focus is taken. */
import { createElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, it, vi } from "vitest";

const track = vi.hoisted(() => vi.fn());
const openTripEdit = vi.hoisted(() => vi.fn());
const answerBookingsAsk = vi.hoisted(() => vi.fn());
vi.mock("@/lib/analytics/client", () => ({ track }));
vi.mock("./edit-event", async (real) => ({ ...(await real<typeof import("./edit-event")>()), openTripEdit }));
vi.mock("./after-route-actions", () => ({ answerBookingsAsk }));

const { AfterRouteMessage, AfterRouteBody, focusLost } = await import("./after-route-message");
const { copy } = await import("@/copy");

const t = copy.chat.afterRoute;
const TRIP = "11111111-1111-4111-8111-111111111111";
type Props = Parameters<typeof AfterRouteMessage>[0];
const props = (over: Partial<Props> = {}): Props => ({ tripId: TRIP, step: "bookings", chips: [], onChip: vi.fn(), ...over });
const html = (over: Partial<Props> = {}) => renderToStaticMarkup(createElement(AfterRouteMessage, props(over)));
function elements(node: ReactNode): ReactElement<Record<string, unknown>>[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!isValidElement(node)) return [];
  const el = node as ReactElement<Record<string, unknown>>;
  // Function components other than the message itself are opened too.
  if (typeof el.type === "function" && el.type.name !== "BentoManSays") {
    try {
      return [el, ...elements((el.type as (p: unknown) => ReactNode)(el.props))];
    } catch {
      return [el];
    }
  }
  return [el, ...elements(el.props.children as ReactNode)];
}
const tree = (over: Partial<Props> = {}) => elements(AfterRouteBody(props(over)));
const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/'/g, "&#x27;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

beforeEach(() => { track.mockClear(); openTripEdit.mockClear(); });

describe("AfterRouteMessage", () => {
  it("with no dates, asks for them; Add dates closes a phone's chat and opens the dates", () => {
    const out = html({ step: "dates" });
    expect(out).toContain(escape(t.dates.text));
    expect(out).toContain(`>${t.dates.action}</button>`);
    const button = tree({ step: "dates" }).find((e) => e.type === "button")!;
    (button.props.onClick as () => void)();
    expect(openTripEdit).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith("after_route_used", { step: "dates", choice: "add_dates" });
  });

  it("asks the bookings question once, with two answers sent to the server as a form (works without JavaScript too)", () => {
    const out = html({ step: "bookings" });
    expect(out).toContain(escape(t.bookings.text));
    const buttons = tree({ step: "bookings" }).filter((e) => e.props.name === "answer");
    expect(buttons.map((b) => b.props.value)).toEqual(["add", "skip"]);
    expect(out).toContain(t.bookings.add);
    expect(out).toContain(t.bookings.skip);
    expect(out).toContain(`name="tripId" value="${TRIP}"`);
    const form = tree({ step: "bookings" }).find((e) => e.type === "form")!;
    expect(form.props.action).toBe(answerBookingsAsk);
  });

  it("leads into the places with starters that only fill the box, the first the one primary", () => {
    const onChip = vi.fn();
    const chips = [copy.chat.examples.days, t.chips.mustSees("Kyoto")];
    expect(tree({ step: "places", chips }).filter((e) => e.type === "button").map((b) => String(b.props.className).includes("bg-accent"))).toEqual([true, false]);
    const out = html({ step: "places", chips, onChip });
    expect(out).toContain(escape(t.places.text));
    const buttons = tree({ step: "places", chips, onChip }).filter((e) => e.type === "button");
    expect(buttons.map((b) => b.props.children)).toEqual(chips);
    (buttons[0].props.onClick as () => void)();
    expect(onChip).toHaveBeenCalledWith(copy.chat.examples.days);
    expect(track).toHaveBeenCalledWith("after_route_used", { step: "places", choice: "chip_1" });
    // A button, never a submit: nothing is sent for the traveller.
    for (const b of buttons) expect(b.props.type).toBe("button");
  });

  it("draws a city's name as text, never as markup", () => {
    const out = html({ step: "places", chips: [t.chips.mustSees("<img src=x onerror=alert(1)>")] });
    expect(out).not.toContain("<img");
    expect(out).toContain("&lt;img");
  });

  it("is his words in his bubble, with the buttons named as a group and nothing focused on arrival", () => {
    const out = html({ step: "bookings" });
    expect(out).toContain('class="says');
    expect(out).toContain(`role="group" aria-label="${t.label}"`);
    expect(out).not.toMatch(/autofocus/i);
    // Nor in the code: it never takes focus as it appears.
    for (const f of ["after-route-message.tsx", "chat.tsx"]) expect(readFileSync(fileURLToPath(new URL(f, import.meta.url)), "utf8")).not.toMatch(/autoFocus/);
  });

  it("closes an unplannable route with one line in the card's words, and no buttons", () => {
    const out = html({ step: "uncovered", uncovered: ["Kagoshima"] });
    expect(out).toContain(escape(t.uncovered("Kagoshima")));
    // One sentence, in his own voice.
    expect(t.uncovered("Kagoshima").match(/[.!?]/g)?.length).toBe(1);
    expect(t.uncovered("Kagoshima")).not.toMatch(/\bBento\b/);
    expect(out).not.toContain("<button");
  });

  it("uses the chat chips' hit area on every button", () => {
    for (const step of ["dates", "places"] as const) for (const b of tree({ step, chips: [copy.chat.examples.days] }).filter((e) => e.type === "button")) expect(String(b.props.className)).toMatch(/\btap\b/);
    for (const b of tree({ step: "bookings" }).filter((e) => e.props.name === "answer")) expect(String(b.props.className)).toMatch(/\btap\b/);
  });

  it("moves focus to the new step only when the pressed button took it with it", () => {
    const body = {} as Element;
    expect(focusLost({ activeElement: body, body } as never)).toBe(true);
    expect(focusLost({ activeElement: null, body } as never)).toBe(true);
    expect(focusLost({ activeElement: {} as Element, body } as never)).toBe(false);
  });
});

describe("the step's message as a focus target", () => {
  it("is named by its own words, so a screen reader landing on it hears the question, not a heading", () => {
    for (const step of ["dates", "bookings", "places"] as const) {
      const out = html({ step, chips: ["Plan my days"] });
      const box = out.match(/<div[^>]*data-after-route[^>]*>/)?.[0] ?? "";
      expect(box).toContain('tabindex="-1"');
      expect(box).toContain('role="group"');
      expect(box).not.toContain(`aria-label="${t.label}"`);
      const id = box.match(/aria-labelledby="([^"]+)"/)?.[1];
      expect(id).toBeTruthy();
      const said = out.match(new RegExp(`<p[^>]*id="${id}"[^>]*>([^<]*)</p>`))?.[1];
      expect(said).toBe(escape({ dates: t.dates.text, bookings: t.bookings.text, places: t.places.text }[step]));
    }
  });
});
