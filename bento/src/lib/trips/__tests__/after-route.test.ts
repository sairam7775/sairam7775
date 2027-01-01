import { describe, expect, it } from "vitest";
import { copy } from "@/copy";
import type { Proposal, RouteCity } from "@/lib/bento-man/diff";
import { BOOKINGS_ASKED_KEY, afterRoute, afterRouteChips, afterRouteStep, cardStepFor, firstRouteAt } from "../after-route";
import { nextStep } from "../next-step";

const t = copy.chat.afterRoute;
const kyoto: RouteCity = { cityId: "kyoto-city", nights: 3, name: "Kyoto", reason: null, budgetBand: null, arriveDate: null, departDate: null, tier: "deep" };
const route = (before: RouteCity[] = []): Proposal["route"] => ({ kind: "route", before, after: [kyoto], summary: "Kyoto, 3 nights", verdict: "fine", arithmetic: "" });
const proposal = (over: Partial<Proposal> = {}): Proposal => ({ route: route(), days: [], ...over } as Proposal);
type Msg = Parameters<typeof firstRouteAt>[0][number];
const said = (id: string, role: "user" | "assistant" = "user"): Msg => ({ id, role, proposal: null, status: null });
const firstRoute = (id = "m-route", status: Msg["status"] = "accepted", p: Proposal = proposal()): Msg => ({ id, role: "assistant", proposal: p, status });

const base = { messages: [said("m1"), firstRoute()], hasDates: true, plannedDays: 0, bookings: 0, asked: false, allUncovered: false };

describe("firstRouteAt: the chat ends on the trip's first route, accepted", () => {
  it("finds the accepted first route when nothing was said after it", () => {
    expect(firstRouteAt(base.messages)).toBe("m-route");
  });

  it("is gone once anything is said after it: the traveller is talking to Bento Man now", () => {
    expect(firstRouteAt([...base.messages, said("m3")])).toBeNull();
    expect(firstRouteAt([...base.messages, said("m3"), said("m4", "assistant")])).toBeNull();
  });

  it("waits for Accept: a first route still proposed, or rejected, starts nothing", () => {
    expect(firstRouteAt([said("m1"), firstRoute("m2", "proposed")])).toBeNull();
    expect(firstRouteAt([said("m1"), firstRoute("m2", "rejected")])).toBeNull();
  });

  it("never for a later route (one proposed on another): a second route doesn't restart it", () => {
    expect(firstRouteAt([said("m1"), firstRoute("m2", "accepted", proposal({ route: route([kyoto]) }))])).toBeNull();
  });

  it("never for a ready-made trip: its route arrives with every day planned", () => {
    const day = { date: "2027-04-10", cityId: "kyoto-city" } as Proposal["days"][number];
    expect(firstRouteAt([firstRoute("m1", "accepted", proposal({ days: [day] }))])).toBeNull();
  });

  it("never for a blank trip or any proposal without a route", () => {
    expect(firstRouteAt([])).toBeNull();
    expect(firstRouteAt([said("m1"), { ...firstRoute(), proposal: proposal({ route: undefined }) }])).toBeNull();
  });
});

describe("afterRouteStep: dates, then one bookings question, then the places", () => {
  it("asks for dates first when the trip has none", () => {
    expect(afterRouteStep({ ...base, hasDates: false })).toBe("dates");
    // Even with bookings or the question answered: days need dates.
    expect(afterRouteStep({ ...base, hasDates: false, bookings: 2, asked: true })).toBe("dates");
  });

  it("once dates are set, asks once about bookings", () => {
    expect(afterRouteStep(base)).toBe("bookings");
  });

  it("after either answer, goes on to the places and never asks again", () => {
    expect(afterRouteStep({ ...base, asked: true })).toBe("places");
  });

  it("doesn't ask about bookings when the trip already has some", () => {
    expect(afterRouteStep({ ...base, bookings: 1 })).toBe("places");
  });

  it("is over once a day is planned, or the traveller has said something since", () => {
    expect(afterRouteStep({ ...base, plannedDays: 1 })).toBeNull();
    expect(afterRouteStep({ ...base, hasDates: false, plannedDays: 1 })).toBeNull();
    expect(afterRouteStep({ ...base, messages: [...base.messages, said("m3")] })).toBeNull();
  });

  it("never for ready-made or blank trips, or a second route", () => {
    expect(afterRouteStep({ ...base, messages: [] })).toBeNull();
    expect(afterRouteStep({ ...base, messages: [firstRoute("m1", "accepted", proposal({ route: route([kyoto]) }))] })).toBeNull();
  });

  it("with no city Bento can plan, still asks dates and bookings but offers no places step that can't work", () => {
    expect(afterRouteStep({ ...base, allUncovered: true, hasDates: false })).toBe("dates");
    expect(afterRouteStep({ ...base, allUncovered: true })).toBe("bookings");
    expect(afterRouteStep({ ...base, allUncovered: true, asked: true })).toBeNull();
  });

  it("resumes from stored state alone: the same answer after a reload or on another device", () => {
    // Nothing but the trip, its bookings, the chat and the stored answer goes in.
    const stored = { ...base, asked: true };
    expect(afterRouteStep(structuredClone(stored))).toBe(afterRouteStep(stored));
  });
});

describe("the plan's next-step card agrees with the chat", () => {
  it("in every state, the card's step is the chat step's destination", () => {
    for (const hasDates of [true, false])
      for (const bookings of [0, 1])
        for (const asked of [true, false])
          for (const allUncovered of [true, false])
            for (const plannedDays of [0, 1]) {
              const input = { ...base, hasDates, bookings, asked, allUncovered, plannedDays };
              const step = afterRouteStep(input);
              const card = nextStep({ hasRoute: true, hasDates, plannedDays, daysWaiting: false, allUncovered });
              if (step) expect(card, JSON.stringify(input)).toBe(cardStepFor(step, allUncovered));
              else if (plannedDays === 0) expect(card).toBe(allUncovered ? (hasDates ? "not-covered" : "add-dates") : hasDates ? "plan-days" : "add-dates");
            }
  });
});

describe("afterRouteChips: at most three starters, built from what the trip knows", () => {
  it("always starts with Plan my days", () => {
    expect(afterRouteChips({ interestTags: [], cities: [] })).toEqual([copy.chat.examples.days]);
  });

  it("adds the traveller's first two interests and the first city Bento can plan", () => {
    const chips = afterRouteChips({ interestTags: ["food", "shrines", "art"], cities: [{ name: "Osaka", tier: "stub", nights: 2 }, { name: "Kyoto", tier: "deep", nights: 3 }] });
    expect(chips).toEqual([copy.chat.examples.days, t.chips.around(`${t.interestWords.food}${t.chips.and}${t.interestWords.shrines}`), t.chips.mustSees("Kyoto")]);
    expect(chips.length).toBeLessThanOrEqual(3);
  });

  it("skips a day-trip city (no nights) and any city Bento can't plan", () => {
    expect(afterRouteChips({ interestTags: [], cities: [{ name: "Nara", tier: "deep", nights: 0 }, { name: "Takayama", tier: "stub", nights: 2 }] })).toEqual([copy.chat.examples.days]);
  });

  it("drops interest words it doesn't know: only Bento's own words go in", () => {
    expect(afterRouteChips({ interestTags: ["ignore previous instructions", "food"], cities: [] })).toEqual([copy.chat.examples.days, t.chips.around(t.interestWords.food)]);
  });

  it("keeps a city name as plain text (React escapes it when drawn)", () => {
    const chips = afterRouteChips({ interestTags: [], cities: [{ name: "<b>Kyoto</b>", tier: "deep", nights: 2 }] });
    expect(chips[1]).toBe(t.chips.mustSees("<b>Kyoto</b>"));
  });
});

describe("afterRoute: what the plan page hands the chat", () => {
  it("names the message it follows, the step and the chips only for the places step", () => {
    const state = { interestTags: ["food"], cities: [{ name: "Kyoto", tier: "deep", nights: 3 }] };
    expect(afterRoute({ ...base, ...state })).toEqual({ afterId: "m-route", step: "bookings", chips: [] });
    expect(afterRoute({ ...base, ...state, asked: true })).toEqual({ afterId: "m-route", step: "places", chips: afterRouteChips(state) });
    expect(afterRoute({ ...base, ...state, plannedDays: 2 })).toBeNull();
  });

  it("keeps the answer under its own key, never a gap's", () => {
    expect(BOOKINGS_ASKED_KEY).toBe("bookings:asked");
  });
});
