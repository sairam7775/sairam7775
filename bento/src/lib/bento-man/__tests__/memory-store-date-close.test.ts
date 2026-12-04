import { describe, expect, it } from "vitest";
import type { DayPlan } from "@/lib/engine/types";
import { computeDayDiff, parseProposal, type Proposal } from "../diff";
import { MemoryStore, type MemorySetup } from "../store.memory";
import { runTool, type ToolContext } from "../tools";

const routed: MemorySetup = {
  trip: { title: "Kansai", startDate: "2026-11-20", endDate: "2026-11-29", partySize: 2 },
  cities: [
    { cityId: "osaka-city", nights: 2 },
    { cityId: "kyoto-city", nights: 7 },
  ],
};
const ctxFor = (store: MemoryStore): ToolContext => ({ store, today: "2026-09-15", proposal: null });
const dayPlan: Proposal = parseProposal({
  summary: "Plan 23 Nov",
  days: [computeDayDiff([], {
    date: "2026-11-23", cityId: "kyoto-city", items: [], meals: [], dayStartMin: 540, dayEndMin: 1140, startMin: 540, endMin: 1020,
    budgetMin: 480, activeMin: 0, slackMin: 480, placesJpy: 0, faresJpy: 0, costJpy: 0,
    fareKind: "exact", considered: [], warnings: [],
  } satisfies DayPlan)],
})!;
const status = (store: MemoryStore, id: string) => store.messages.find((m) => m.id === id)?.status;

// As update_trip_dates with p_reject (store.supabase.ts prepareDates): when
// the dates move, open day plans are closed, and so is an open route that no
// longer fits the new dates. A route that still fits stays open.
describe("moving the dates in the memory store", () => {
  it("closes an open day plan", async () => {
    const store = new MemoryStore(routed);
    const { id } = await store.append("assistant", "Plan", dayPlan);
    await store.setTripDates({ startDate: "2026-11-21", endDate: "2026-11-30" });
    expect(status(store, id)).toBe("rejected");
  });

  const openRoute = async (store: MemoryStore) => {
    const ctx = ctxFor(store);
    await runTool("propose_route", { cities: [{ city_id: "osaka-city", nights: 3, reason: "Food." }, { city_id: "kyoto-city", nights: 6, reason: "Temples." }] }, ctx);
    expect(ctx.proposal?.route).toBeTruthy();
    return (await store.append("assistant", "Route", ctx.proposal!)).id;
  };

  it("keeps an open route that still fits the new dates", async () => {
    const store = new MemoryStore(routed);
    const id = await openRoute(store);
    await store.setTripDates({ startDate: "2026-11-20", endDate: "2026-12-01" });
    expect(status(store, id)).toBe("proposed");
  });

  it("closes an open route that no longer fits the new dates", async () => {
    const store = new MemoryStore(routed);
    const id = await openRoute(store);
    await store.setTripDates({ startDate: "2026-11-20", endDate: "2026-11-27" }, [{ nights: 7 }]);
    expect(status(store, id)).toBe("rejected");
  });

  it("closes nothing when only the title or party size changes", async () => {
    const store = new MemoryStore(routed);
    const { id } = await store.append("assistant", "Plan", dayPlan);
    await store.setTripDates({ title: "Kansai with Mum", partySize: 3 });
    expect(status(store, id)).toBe("proposed");
  });

  it("never closes the date proposal being accepted", async () => {
    const store = new MemoryStore(routed);
    const ctx = ctxFor(store);
    await runTool("set_trip_dates", { start_date: "2026-11-22", end_date: "2026-12-01" }, ctx);
    const { id } = await store.append("assistant", "Move", ctx.proposal!);
    await store.applyProposal(ctx.proposal!, id);
    expect(status(store, id)).toBe("accepted");
  });
});
