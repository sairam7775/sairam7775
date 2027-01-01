/** The empty chat's examples fit where the trip is: no route yet, the ways
 *  to start one; a route and nothing said yet, planning the days. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
vi.mock("@/lib/analytics/client", () => ({ track: () => {}, reasonOf: () => "other" }));
vi.mock("./actions", () => ({ acceptProposal: async () => {}, rejectProposal: async () => {} }));
vi.mock("./after-route-actions", () => ({ answerBookingsAsk: async () => {} }));

const { Chat } = await import("./chat");
const { copy } = await import("@/copy");

const t = copy.chat.examples;
const chip = (text: string) => `>${text.replace(/'/g, "&#x27;")}</button>`;
const draw = (hasRoute?: boolean) =>
  renderToStaticMarkup(createElement(Chat, { tripId: "t1", cityNames: {}, initial: [], provider: null, hasRoute }));

describe("the empty chat's examples", () => {
  it("before a route: the trip and a route, never 'Plan my days'", () => {
    for (const out of [draw(false), draw()]) {
      expect(out).toContain(chip(t.trip));
      expect(out).toContain(chip(t.route));
      expect(out).not.toContain(chip(t.days));
    }
  });

  it("with a route: 'Plan my days', not a new route", () => {
    const out = draw(true);
    expect(out).toContain(chip(t.days));
    expect(out).not.toContain(chip(t.route));
    expect(out).not.toContain(chip(t.trip));
  });
});
