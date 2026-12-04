import { describe, expect, it } from "vitest";
import type { DayPlan } from "@/lib/engine/types";
import { computeDayDiff, parseProposal, type Proposal } from "../diff";
import { MemoryStore } from "../store.memory";
import type { DayRow } from "../store";

const plan = (date: string): DayPlan => ({
  date, cityId: "kyoto-city", items: [], meals: [], dayStartMin: 540, dayEndMin: 1140, startMin: 540, endMin: 1020,
  budgetMin: 480, activeMin: 0, slackMin: 480, placesJpy: 0, faresJpy: 0, costJpy: 0,
  fareKind: "exact", considered: [], warnings: [],
});
const day = (date: string): DayRow => ({ date, cityId: "kyoto-city", items: [] });
const propose = (date: string): Proposal => parseProposal({ summary: `Plan ${date}`, days: [computeDayDiff(day(date).items, plan(date))] })!;

// As apply_proposal (0036): the applied proposal is accepted, every other
// open one is rejected, never marked accepted.
describe("accepting one of several open proposals in the memory store", () => {
  it("accepts the applied proposal and rejects the others", async () => {
    const store = new MemoryStore({ days: [day("2026-11-23"), day("2026-11-24")] });
    const older = propose("2026-11-23");
    const newer = propose("2026-11-24");
    const a = await store.append("assistant", "First", older);
    const b = await store.append("assistant", "Second", newer);
    await store.applyProposal(newer, b.id);
    expect(store.messages.find((m) => m.id === b.id)?.status).toBe("accepted");
    expect(store.messages.find((m) => m.id === a.id)?.status).toBe("rejected");
  });

  it("does the same when the proposal is found without a message id", async () => {
    const store = new MemoryStore({ days: [day("2026-11-23"), day("2026-11-24")] });
    const older = propose("2026-11-23");
    const newer = propose("2026-11-24");
    const a = await store.append("assistant", "First", older);
    const b = await store.append("assistant", "Second", newer);
    await store.applyProposal(newer);
    expect(store.messages.find((m) => m.id === b.id)?.status).toBe("accepted");
    expect(store.messages.find((m) => m.id === a.id)?.status).toBe("rejected");
  });
});
