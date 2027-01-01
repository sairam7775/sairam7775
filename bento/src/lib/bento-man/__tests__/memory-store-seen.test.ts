// The memory store judges a stored proposal, and checks a day write, the
// way 0054's database functions do (the race bench, supabase/race-tests,
// runs the same cases on a real Postgres): so the eval set and the tests
// can't accept what the product would refuse, or the other way round.
import { describe, expect, it } from "vitest";
import { copy } from "@/copy";
import type { Proposal } from "../diff";
import { MemoryStore, type MemorySetup } from "../store.memory";
import { StaleDayError, swapRouteOf, type DayRow, type ItemRow } from "../store";

const stop = (name: string, sortOrder = 0): ItemRow => ({
  placeId: `custom:${name.toLowerCase()}`, customName: name, name, sortOrder, startMin: 600, durationMin: 60,
  locked: false, reason: null, reasonTerms: [], arriveMode: null, arriveMinutes: null, arriveDetail: null,
});
const day = (date: string, ...names: string[]): DayRow => ({ date, cityId: "osaka-city", items: names.map((n, i) => stop(n, i)) });

const setup = (days: DayRow[] = []): MemorySetup => ({
  trip: { startDate: "2026-11-23", endDate: "2026-11-28" },
  cities: [{ cityId: "osaka-city", nights: 5 }],
  days,
});
const city = (cityId: string, nights: number) => ({ cityId, name: cityId, nights, reason: null, budgetBand: null, arriveDate: null, departDate: null, tier: "deep" });
const OSAKA = [city("osaka-city", 5)];
const KYOTO_FIRST = [city("kyoto-city", 2), city("osaka-city", 3)];
const route = (before: unknown[], after: unknown[]) =>
  ({ summary: "Route", route: { before, after, summary: "", verdict: "fine", arithmetic: "" }, days: [] }) as unknown as Proposal;

/** An add as day-actions makes it: the day and route as read. */
async function add(store: MemoryStore, date: string, name: string) {
  const read = await store.state();
  const was = read.days.find((d) => d.date === date);
  await store.saveDay({ date, cityId: was?.cityId ?? "osaka-city", items: [...(was?.items ?? []), stop(name, was?.items.length ?? 0)] },
    { base: (await import("../diff")).dayBase(was?.items ?? []), wasCity: was?.cityId ?? null, route: swapRouteOf(read) });
}

describe("a stored proposal is judged by what changed since it was made (0054)", () => {
  it("a route made before a stop was added on a day it gives away is refused; the stop stays", async () => {
    const store = new MemoryStore(setup());
    const { id } = await store.append("assistant", "How about", route(OSAKA, KYOTO_FIRST));
    await add(store, "2026-11-24", "Sento visit");
    await expect(store.applyProposal(route(OSAKA, KYOTO_FIRST), id)).rejects.toThrow(copy.trip.proposals.staleDay);
    expect(store.days.map((d) => d.items.map((i) => i.name))).toEqual([["Sento visit"]]);
  });

  it("the same route applies after an edit on a day it keeps", async () => {
    const store = new MemoryStore(setup());
    const p = route(OSAKA, KYOTO_FIRST);
    const { id } = await store.append("assistant", "How about", p);
    await add(store, "2026-11-27", "Kept");
    await expect(store.applyProposal(p, id)).resolves.toBeUndefined();
  });

  it("an empty day doesn't count: given away after an unrelated edit, the route still applies", async () => {
    const store = new MemoryStore(setup([{ date: "2026-11-24", cityId: "osaka-city", items: [] }]));
    const p = route(OSAKA, KYOTO_FIRST);
    const { id } = await store.append("assistant", "How about", p);
    await add(store, "2026-11-27", "Elsewhere");
    await expect(store.applyProposal(p, id)).resolves.toBeUndefined();
  });

  it("with nothing changed since, a route removes a day it knew about, as before", async () => {
    const store = new MemoryStore(setup([day("2026-11-24", "Known")]));
    const p = route(OSAKA, KYOTO_FIRST);
    const { id } = await store.append("assistant", "How about", p);
    await expect(store.applyProposal(p, id)).resolves.toBeUndefined();
    expect(store.days).toEqual([]);
  });

  it("three tabs: a proposal stored after another Accept changed the route is refused", async () => {
    const store = new MemoryStore(setup());
    const p0 = route(OSAKA, KYOTO_FIRST);
    const { id: first } = await store.append("assistant", "One", p0);
    // The other turn read the old route; its proposal was stamped then.
    const later = route(OSAKA, [city("osaka-city", 3), city("kyoto-city", 2)]);
    const { id: second } = await store.append("assistant", "Two", later);
    await store.applyProposal(p0, first);
    store.messages.find((m) => m.id === second)!.status = "proposed";
    await expect(store.applyProposal(later, second)).rejects.toThrow(copy.trip.proposals.staleDay);
    expect(store.tripCities.map((c) => c.cityId)).toEqual(["kyoto-city", "osaka-city"]);
  });

  it("a date proposal is refused after any change, and the dates don't move", async () => {
    const store = new MemoryStore(setup());
    const p = { summary: "Dates", days: [], dates: { kind: "dates", before: { startDate: "2026-11-23", endDate: "2026-11-28", partySize: 1, title: null }, after: { startDate: "2026-11-21", endDate: "2026-11-26", partySize: 1, title: null }, summary: "" } } as unknown as Proposal;
    const { id } = await store.append("assistant", "Dates", p);
    await add(store, "2026-11-25", "Added");
    await expect(store.applyProposal(p, id)).rejects.toThrow(copy.trip.proposals.staleDay);
    expect(store.trip.startDate).toBe("2026-11-23");
  });

  it("an edit then undone leaves it acceptable: only what the plan is now counts", async () => {
    const store = new MemoryStore(setup());
    const p = { summary: "Dates", days: [], dates: { kind: "dates", before: { startDate: "2026-11-23", endDate: "2026-11-28", partySize: 1, title: null }, after: { startDate: "2026-11-21", endDate: "2026-11-26", partySize: 1, title: null }, summary: "" } } as unknown as Proposal;
    const { id } = await store.append("assistant", "Dates", p);
    await add(store, "2026-11-25", "Briefly");
    const read = await store.state();
    const was = read.days.find((d) => d.date === "2026-11-25")!;
    await store.saveDay({ ...was, items: [] }, { base: (await import("../diff")).dayBase(was.items), wasCity: was.cityId, route: swapRouteOf(read) });
    await expect(store.applyProposal(p, id)).resolves.toBeUndefined();
  });

  it("one stored with no record of the trip needs a base on every day and the route there is now", async () => {
    const store = new MemoryStore(setup());
    const legacy = route([city("kyoto-city", 5)], KYOTO_FIRST);
    const { id } = await store.append("assistant", "Old", legacy);
    delete store.messages.find((m) => m.id === id)!.seen;
    await expect(store.applyProposal(legacy, id)).rejects.toThrow(copy.trip.proposals.staleDay);
    const fine = route(OSAKA, KYOTO_FIRST);
    const { id: two } = await store.append("assistant", "Old", fine);
    delete store.messages.find((m) => m.id === two)!.seen;
    await expect(store.applyProposal(fine, two)).resolves.toBeUndefined();
  });
});

describe("a checked day write needs the route and dates it read (0054)", () => {
  it("is refused when the route changed since the read", async () => {
    const store = new MemoryStore(setup());
    const read = await store.state();
    const p = route(OSAKA, KYOTO_FIRST);
    const { id } = await store.append("assistant", "Route", p);
    await store.applyProposal(p, id);
    await expect(store.saveDay({ date: "2026-11-24", cityId: "osaka-city", items: [stop("Late")] }, { base: [], wasCity: null, route: swapRouteOf(read) }))
      .rejects.toBeInstanceOf(StaleDayError);
  });

  it("is refused for a date outside the trip", async () => {
    const store = new MemoryStore(setup());
    const read = await store.state();
    await expect(store.saveDay({ date: "2026-11-29", cityId: "osaka-city", items: [stop("After")] }, { base: [], wasCity: null, route: swapRouteOf(read) }))
      .rejects.toBeInstanceOf(StaleDayError);
  });
});

describe("a day planned before the trip's dates moved (0061)", () => {
  const kyotoFirst = (): MemoryStore => new MemoryStore({
    trip: { startDate: "2026-11-23", endDate: "2026-11-28" },
    cities: [{ cityId: "kyoto-city", nights: 2 }, { cityId: "osaka-city", nights: 3 }],
  });
  const dayOn = (date: string, cityId: string) => ({
    kind: "day", date, cityId, base: [], removed: [], summary: "",
    after: [{ placeId: "custom:k", name: "Kyoto day", startMin: 600, endMin: 660, durationMin: 60, locked: false, reason: "", reasonTerms: [], arriveMode: null, arriveMinutes: null, arriveDetail: null, costJpy: 0, change: "added" }],
  });
  const days = (...d: unknown[]) => ({ summary: "Days", days: d }) as unknown as Proposal;

  it("is refused when another tab moved the dates while the turn ran, and nothing is saved", async () => {
    const store = kyotoFirst();
    await store.state(); // the turn reads the trip
    await store.setTripDates({ startDate: "2026-11-22", endDate: "2026-11-27" }); // another tab: Kyoto 22–24 now
    const p = days(dayOn("2026-11-24", "kyoto-city"));
    const { id } = await store.append("assistant", "Days", p);
    await expect(store.applyProposal(p, id)).rejects.toThrow(copy.trip.proposals.staleDay);
    expect(store.messages.find((m) => m.id === id)!.status).toBe("rejected");
    expect(store.days.filter((d) => d.items.length)).toEqual([]);
  });

  for (const move of [{ startDate: "2026-11-21" }, { endDate: "2026-11-29" }]) {
    it(`is refused when only ${Object.keys(move)[0]} moved`, async () => {
      const store = kyotoFirst();
      await store.state();
      await store.setTripDates(move);
      const p = days(dayOn("2026-11-24", "kyoto-city"));
      const { id } = await store.append("assistant", "Days", p);
      await expect(store.applyProposal(p, id)).rejects.toThrow(copy.trip.proposals.staleDay);
    });
  }

  it("applies when its turn read the trip after the move", async () => {
    const store = kyotoFirst();
    await store.setTripDates({ startDate: "2026-11-22", endDate: "2026-11-27" });
    await store.state();
    const p = days(dayOn("2026-11-23", "kyoto-city"));
    const { id } = await store.append("assistant", "Days", p);
    await expect(store.applyProposal(p, id)).resolves.toBeUndefined();
    expect(store.days.find((d) => d.date === "2026-11-23")?.items.map((i) => i.name)).toEqual(["Kyoto day"]);
  });

  it("a route with no days made before the move still applies", async () => {
    const store = new MemoryStore(setup());
    await store.state();
    await store.setTripDates({ startDate: "2026-11-22", endDate: "2026-11-27" });
    const p = route(OSAKA, KYOTO_FIRST);
    const { id } = await store.append("assistant", "Route", p);
    await expect(store.applyProposal(p, id)).resolves.toBeUndefined();
  });

  // The date-proposal path, which 0061 doesn't touch: a guard that the new
  // rule never reaches a date proposal's own move.
  it("a date proposal with days, nothing changed since, applies: its own new dates are not a change", async () => {
    const store = kyotoFirst();
    const p = {
      summary: "Dates and a day", days: [dayOn("2026-11-23", "kyoto-city")],
      dates: { kind: "dates", before: { startDate: "2026-11-23", endDate: "2026-11-28", partySize: 1, title: null }, after: { startDate: "2026-11-22", endDate: "2026-11-27", partySize: 1, title: null }, summary: "" },
    } as unknown as Proposal;
    const { id } = await store.append("assistant", "Dates", p);
    await expect(store.applyProposal(p, id)).resolves.toBeUndefined();
    expect(store.trip.startDate).toBe("2026-11-22");
    expect(store.days.find((d) => d.date === "2026-11-23")?.items.map((i) => i.name)).toEqual(["Kyoto day"]);
  });
});
