/** One prompt at a time: whatever the state of a trip with a route and no
 *  planned day, the plan's next-step card and the chat's own next step offer
 *  at most one primary call to action between them, and exactly one
 *  whenever the plan can move on (some city on the route can be planned). */
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/analytics/client", () => ({ track: () => {} }));
vi.mock("./after-route-actions", () => ({ answerBookingsAsk: async () => {} }));

const { NextStepCard } = await import("./next-step-card");
const { AfterRouteBody } = await import("./after-route-message");
const { afterRoute } = await import("@/lib/trips/after-route");
const { nextStep } = await import("@/lib/trips/next-step");

const kyoto = { cityId: "kyoto-city", name: "Kyoto", nights: 2, reason: null, budgetBand: null, arriveDate: null, departDate: null, tier: "deep" as const };
const route = { id: "m-route", role: "assistant" as const, status: "accepted", proposal: { route: { kind: "route" as const, before: [], after: [kyoto], summary: "", verdict: "fine" as const, arithmetic: "" }, days: [] } };
const said = { id: "m3", role: "user" as const, status: null, proposal: null };
// A primary button is the accent-filled one.
const primaries = (html: string) => (html.match(/<(?:a|button)\b[^>]*class="[^"]*\bbg-accent\b[^"]*"/g) ?? []).length;

describe("one prompt at a time", () => {
  it("holds in every state", () => {
    let states = 0;
    for (const hasDates of [true, false])
      for (const bookings of [0, 1])
        for (const asked of [true, false])
          for (const allUncovered of [true, false])
            for (const talked of [true, false])
              for (const daysWaiting of [true, false]) {
                const input = {
                  messages: talked ? [route, said] : [route], hasDates, plannedDays: 0, bookings, asked, allUncovered,
                  cities: [{ ...kyoto, tier: allUncovered ? "stub" : "deep" }],
                };
                const after = afterRoute(input);
                const step = nextStep({ hasRoute: true, hasDates, plannedDays: 0, daysWaiting, allUncovered, flow: after?.step ?? null });
                const card = step ? renderToStaticMarkup(createElement(NextStepCard, { tripId: "t1", step, cities: ["Kyoto"] })) : "";
                const chat = after ? renderToStaticMarkup(createElement(AfterRouteBody, { tripId: "t1", step: after.step, chips: after.chips, uncovered: after.uncovered, onChip: () => {} })) : "";
                const n = primaries(card) + primaries(chat);
                const state = JSON.stringify({ hasDates, bookings, asked, allUncovered, talked, daysWaiting, step, flow: after?.step });
                expect(n, state).toBeLessThanOrEqual(1);
                // With no dates the Add dates pill and its open panel sit by
                // the card; an unplannable route has nothing that would work.
                if (!allUncovered && (hasDates || after)) expect(n, state).toBe(1);
                states++;
              }
    expect(states).toBe(64);
  });
});
