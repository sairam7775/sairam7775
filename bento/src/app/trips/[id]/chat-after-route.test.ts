/** The chat shows its own next step right after the trip's first route, and
 *  only while that route is still the last thing in it. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
vi.mock("@/lib/analytics/client", () => ({ track: () => {}, reasonOf: () => "other" }));
vi.mock("./actions", () => ({ acceptProposal: async () => {}, rejectProposal: async () => {} }));
vi.mock("./after-route-actions", () => ({ answerBookingsAsk: async () => {} }));

const { Chat } = await import("./chat");
const { copy } = await import("@/copy");

const t = copy.chat.afterRoute;
const kyoto = { cityId: "kyoto-city", name: "Kyoto", nights: 3, reason: null, budgetBand: null, arriveDate: null, departDate: null, tier: "deep" as const };
const route = { id: "m-route", role: "assistant" as const, content: "Kyoto, three nights.", status: "accepted" as const, proposal: { route: { kind: "route" as const, before: [], after: [kyoto], summary: "", verdict: "fine" as const, arithmetic: "" }, days: [] } };
const said = { id: "m1", role: "user" as const, content: "Kyoto please", status: null, proposal: null };
const draw = (initial: unknown[], afterRoute: unknown) =>
  renderToStaticMarkup(createElement(Chat, { tripId: "t1", cityNames: {}, initial: initial as never, provider: null, afterRoute: afterRoute as never }));
const escape = (s: string) => s.replace(/'/g, "&#x27;");

describe("Chat after the first route", () => {
  it("says the step right after the accepted route", () => {
    const out = draw([said, route], { afterId: "m-route", step: "bookings", chips: [], uncovered: [] });
    expect(out).toContain(escape(t.bookings.text));
    expect(out.indexOf(escape(t.bookings.text))).toBeGreaterThan(out.indexOf("Kyoto, three nights."));
  });

  it("shows the places' starters as buttons", () => {
    const out = draw([said, route], { afterId: "m-route", step: "places", chips: [copy.chat.examples.days, t.chips.mustSees("Kyoto")], uncovered: [] });
    expect(out).toContain(`>${copy.chat.examples.days}</button>`);
    expect(out).toContain(`>${escape(t.chips.mustSees("Kyoto"))}</button>`);
  });

  it("has its live region on the page before any step is said, empty on arrival", () => {
    for (const after of [null, { afterId: "m-route", step: "bookings", chips: [], uncovered: [] }]) {
      expect(draw([said, route], after)).toMatch(/<p id="after-route-said" role="status" aria-live="polite"[^>]*><\/p>/);
    }
  });

  it("decides what to show with showsAfterRoute, so it's hidden while Bento Man answers", () => {
    const src = readFileSync(fileURLToPath(new URL("chat.tsx", import.meta.url)), "utf8");
    expect(src).toMatch(/showsAfterRoute\(afterRoute, messages, busy\)/);
  });

  it("says nothing of its own once something follows the route, or with no step", () => {
    const later = { id: "m3", role: "user" as const, content: "And Nara?", status: null, proposal: null };
    expect(draw([said, route, later], { afterId: "m-route", step: "bookings", chips: [], uncovered: [] })).not.toContain(escape(t.bookings.text));
    expect(draw([said, route], null)).not.toContain(escape(t.bookings.text));
  });
});
