import { describe, expect, it } from "vitest";
import { copy } from "@/copy";
import type { Proposal, RouteCity } from "@/lib/bento-man/diff";
import { BOOKINGS_ASKED_KEY, afterRoute, afterRouteChips, afterRouteMoved, afterRouteStep, firstRouteAt, showsAfterRoute } from "../after-route";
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

  it("with no city Bento can plan, asks dates and bookings, then ends on one truthful line instead of starters", () => {
    expect(afterRouteStep({ ...base, allUncovered: true, hasDates: false })).toBe("dates");
    expect(afterRouteStep({ ...base, allUncovered: true })).toBe("bookings");
    expect(afterRouteStep({ ...base, allUncovered: true, asked: true })).toBe("uncovered");
  });

  it("resumes from stored state alone: the same answer after a reload or on another device", () => {
    // Nothing but the trip, its bookings, the chat and the stored answer goes in.
    const stored = { ...base, asked: true };
    expect(afterRouteStep(structuredClone(stored))).toBe(afterRouteStep(stored));
  });
});

describe("the plan's next-step card defers to the chat (one function, nextStep)", () => {
  const card = (input: typeof base) => nextStep({ hasRoute: true, hasDates: input.hasDates, plannedDays: input.plannedDays, daysWaiting: false, allUncovered: input.allUncovered, flow: afterRouteStep(input) });

  it("while the chat asks about bookings or offers the places, the card sends the traveller there", () => {
    expect(card(base)).toBe("chat-bookings");
    expect(card({ ...base, asked: true })).toBe("chat-places");
  });

  it("asks for dates alongside the chat's dates step, and says what can't be planned on an unplannable route", () => {
    expect(card({ ...base, hasDates: false })).toBe("add-dates");
    expect(card({ ...base, allUncovered: true, asked: true })).toBe("not-covered");
  });

  it("once the chat has moved on (anything said), the card is as before", () => {
    const talked = { ...base, messages: [...base.messages, said("m3")] };
    expect(card(talked)).toBe("plan-days");
    expect(card({ ...talked, hasDates: false })).toBe("add-dates");
    expect(card({ ...talked, allUncovered: true })).toBe("not-covered");
  });
});

describe("afterRouteChips: at most three starters, each a different thing to ask", () => {
  it("always starts with Plan my days", () => {
    expect(afterRouteChips({ cities: [] })).toEqual([copy.chat.examples.days]);
  });

  it("adds the must-sees of the first two cities they sleep in that Bento can plan", () => {
    const chips = afterRouteChips({ cities: [{ name: "Osaka", tier: "stub", nights: 2 }, { name: "Kyoto", tier: "deep", nights: 3 }, { name: "Nara", tier: "deep", nights: 0 }, { name: "Hiroshima", tier: "outline", nights: 2 }, { name: "Himeji", tier: "deep", nights: 1 }] });
    expect(chips).toEqual([copy.chat.examples.days, t.chips.mustSees("Kyoto"), t.chips.mustSees("Hiroshima")]);
  });

  it("never restates stored interests: plan_days takes only dates, so such a starter would change nothing", () => {
    expect(Object.keys(t.chips)).toEqual(["mustSees"]);
    expect(t).not.toHaveProperty("interestWords");
  });

  it("keeps a city name as plain text (React escapes it when drawn)", () => {
    const chips = afterRouteChips({ cities: [{ name: "<b>Kyoto</b>", tier: "deep", nights: 2 }] });
    expect(chips[1]).toBe(t.chips.mustSees("<b>Kyoto</b>"));
  });
});

describe("afterRoute: what the plan page hands the chat", () => {
  const state = { cities: [{ name: "Kyoto", tier: "deep", nights: 3 }] };
  it("names the message it follows, the step, and the chips only for the places step", () => {
    expect(afterRoute({ ...base, ...state })).toEqual({ afterId: "m-route", step: "bookings", chips: [], uncovered: [] });
    expect(afterRoute({ ...base, ...state, asked: true })).toEqual({ afterId: "m-route", step: "places", chips: afterRouteChips(state), uncovered: [] });
    expect(afterRoute({ ...base, ...state, plannedDays: 2 })).toBeNull();
  });

  it("names the cities for the closing line on an unplannable route", () => {
    const stub = { cities: [{ name: "Kagoshima", tier: "stub", nights: 3 }] };
    expect(afterRoute({ ...base, ...stub, allUncovered: true, asked: true })).toEqual({ afterId: "m-route", step: "uncovered", chips: [], uncovered: ["Kagoshima"] });
  });

  it("keeps the answer under its own key, never a gap's", () => {
    expect(BOOKINGS_ASKED_KEY).toBe("bookings:asked");
  });
});

describe("showsAfterRoute: the chat shows the step only when it's the traveller's turn", () => {
  const after = { afterId: "m-route", step: "bookings" as const, chips: [], uncovered: [] };
  it("right after the first route, while Bento Man isn't answering", () => {
    expect(showsAfterRoute(after, base.messages, false)).toBe(true);
    expect(showsAfterRoute(after, base.messages, true)).toBe(false);
    expect(showsAfterRoute(after, [...base.messages, said("m3")], false)).toBe(false);
    expect(showsAfterRoute(null, base.messages, false)).toBe(false);
  });
});

describe("afterRouteMoved: what changed, for the live region and for bringing the traveller back", () => {
  it("says nothing on arrival or when nothing changed", () => {
    expect(afterRouteMoved(undefined, "bookings")).toBeNull();
    expect(afterRouteMoved("bookings", "bookings")).toBeNull();
  });
  it("after dates are saved, brings the chat back into view", () => {
    expect(afterRouteMoved("dates", "bookings")).toEqual({ announce: true, reopen: true });
    expect(afterRouteMoved("dates", "places")).toEqual({ announce: true, reopen: true });
  });
  it("after an answer in the chat, announces the next step without reopening anything", () => {
    expect(afterRouteMoved("bookings", "places")).toEqual({ announce: true, reopen: false });
    expect(afterRouteMoved("bookings", "uncovered")).toEqual({ announce: true, reopen: false });
    expect(afterRouteMoved(null, "bookings")).toEqual({ announce: true, reopen: false });
  });
  it("says nothing once the flow is over", () => {
    expect(afterRouteMoved("places", null)).toBeNull();
  });
});
