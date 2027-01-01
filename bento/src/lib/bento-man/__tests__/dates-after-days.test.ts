/** Days planned in a turn sit on the dates the turn started with, and the
 *  stale check on accept reads each day's base on its date minus the shift
 *  (0041). So set_trip_dates after plan_days or replan_day in the same turn
 *  is refused, and that holds for a traveller whose dates change without
 *  asking too: saving the dates at once would leave the turn's days on what
 *  is now another city's night. */
import { describe, expect, it } from "vitest";
import { MemoryStore, type MemorySetup } from "../store.memory";
import { runTool, type ToolContext } from "../tools";
import { copy } from "@/copy";

const nov = { title: "Kansai", startDate: "2026-11-20", endDate: "2026-11-29", partySize: 2 };
// Osaka 20–22 Nov, Kyoto 22–29 Nov.
const routed: MemorySetup = {
  trip: nov,
  cities: [
    { cityId: "osaka-city", nights: 2 },
    { cityId: "kyoto-city", nights: 7 },
  ],
};
const ctxFor = (store: MemoryStore): ToolContext => ({ store, today: "2026-09-15", proposal: null });
// Says what was not done, why it can't be done in this turn, what to tell
// the traveller and the working call (next turn: dates first). The same for
// a traveller who asks first: the old words couldn't be followed in the
// same turn either, and never said nothing changed.
const REFUSAL =
  "Not changed: the trip keeps its current dates. Days were already planned in this turn on the current dates, so the dates can't move in this turn. " +
  "Tell the traveller the days waiting for their OK are planned on the current dates, and that if they ask again you will move the dates first (set_trip_dates) and then re-plan those days on the new dates. " +
  "Never say this change was made.";
// With new dates already proposed this turn (a traveller who asks first),
// the days were planned on those proposed dates, not the current ones.
const REFUSAL_PROPOSED =
  "Not changed: nothing further changed. Days were already planned in this turn on the new dates proposed earlier in this turn, which wait for the traveller's OK together with them, so the dates can't change again in this turn. " +
  "Tell the traveller the days are planned on those proposed dates, and that if they want other dates they can ask again and you will change the dates first (set_trip_dates) and then re-plan those days. " +
  "Never say this change was made.";

/** A turn as chat.ts runs it: the traveller's message, the turn's first
 *  read (the stamp), the tools, then the proposal stored with that stamp. */
async function turn(store: MemoryStore, message: string) {
  await store.append("user", message);
  await store.state();
  return ctxFor(store);
}

for (const [who, prefs] of [["asks first", {}], ["lets dates change without asking", { autoApplyDates: true }]] as const) {
  describe(`set_trip_dates after days planned this turn, for a traveller who ${who}`, () => {
    it("after plan_days: refused, the dates stay, and accepting saves the day on its city's night", async () => {
      const store = new MemoryStore({ ...routed, prefs });
      const ctx = await turn(store, "Plan 23 Nov, then move the trip two days later");
      expect((await runTool("plan_days", { dates: [{ date: "2026-11-23" }] }, ctx)).isError).toBeFalsy();
      expect(ctx.proposal?.days.map((d) => [d.date, d.cityId])).toEqual([["2026-11-23", "kyoto-city"]]);

      const r = await runTool("set_trip_dates", { start_date: "2026-11-22", end_date: "2026-12-01" }, ctx);
      expect(r).toEqual({ result: REFUSAL, isError: true });
      expect(ctx.proposal?.dates).toBeUndefined();
      expect((await store.state()).trip).toMatchObject({ startDate: "2026-11-20", endDate: "2026-11-29" });

      // Accepting what the turn did propose saves Kyoto on a Kyoto night.
      const { id } = await store.append("assistant", "Here is 23 Nov", ctx.proposal!);
      await store.applyProposal(ctx.proposal!, id);
      const s = await store.state();
      const kyoto = s.cities.find((c) => c.cityId === "kyoto-city")!;
      expect(s.days.find((d) => d.date === "2026-11-23")?.cityId).toBe("kyoto-city");
      expect(kyoto.arriveDate! <= "2026-11-23" && "2026-11-23" < kyoto.departDate!).toBe(true);
    });

    for (const [what, input] of [
      ["only the end date", { end_date: "2026-11-30" }],
      ["only the start date", { start_date: "2026-11-19" }],
    ] as const) {
      it(`after plan_days, moving ${what}: refused, and the dates stay`, async () => {
        const store = new MemoryStore({ ...routed, prefs });
        const ctx = await turn(store, `Plan 23 Nov, then change ${what}`);
        await runTool("plan_days", { dates: [{ date: "2026-11-23" }] }, ctx);
        expect(await runTool("set_trip_dates", input, ctx)).toEqual({ result: REFUSAL, isError: true });
        expect(ctx.proposal?.dates).toBeUndefined();
        expect((await store.state()).trip).toMatchObject({ startDate: "2026-11-20", endDate: "2026-11-29" });
      });
    }

    it("after plan_days, shortening the trip so the planned day falls outside it: refused, and the day stays inside the trip", async () => {
      // Osaka 2 + Kyoto 5 nights on a 9-night trip: 27 to 29 Nov have no city,
      // so a shorter trip still fits the route.
      const store = new MemoryStore({ trip: nov, cities: [{ cityId: "osaka-city", nights: 2 }, { cityId: "kyoto-city", nights: 5 }], prefs });
      const ctx = await turn(store, "Plan a Kyoto day on 28 Nov, then end the trip on the 27th");
      expect((await runTool("plan_days", { dates: [{ date: "2026-11-28", city_id: "kyoto-city" }] }, ctx)).isError).toBeFalsy();
      expect(await runTool("set_trip_dates", { end_date: "2026-11-27" }, ctx)).toEqual({ result: REFUSAL, isError: true });
      expect((await store.state()).trip.endDate).toBe("2026-11-29");
      const { id } = await store.append("assistant", "Here is 28 Nov", ctx.proposal!);
      await store.applyProposal(ctx.proposal!, id);
      const s = await store.state();
      expect(s.days.map((d) => d.date).every((d) => d <= s.trip.endDate!)).toBe(true);
    });

    it("after replan_day: refused, and the dates stay", async () => {
      const store = new MemoryStore({ ...routed, prefs });
      await savedKyotoDay(store);
      const ctx = await turn(store, "Start 23 Nov at ten, then move the trip two days later");
      expect((await runTool("replan_day", { date: "2026-11-23", ops: [{ op: "start_at", time: "10:00" }] }, ctx)).isError).toBeFalsy();
      expect(ctx.proposal?.days.map((d) => d.date)).toEqual(["2026-11-23"]);

      expect(await runTool("set_trip_dates", { start_date: "2026-11-22", end_date: "2026-12-01" }, ctx)).toEqual({ result: REFUSAL, isError: true });
      expect(ctx.proposal?.dates).toBeUndefined();
      expect((await store.state()).trip).toMatchObject({ startDate: "2026-11-20", endDate: "2026-11-29" });
    });

    it("after plan_days, a rename or a party size still applies at once: it moves no day", async () => {
      const store = new MemoryStore({ ...routed, prefs });
      const ctx = await turn(store, "Plan 23 Nov and call the trip Autumn");
      await runTool("plan_days", { dates: [{ date: "2026-11-23" }] }, ctx);
      const r = await runTool("set_trip_dates", { title: "Autumn", party_size: 3 }, ctx);
      expect(JSON.parse(r.result)).toMatchObject({ saved: true, trip: { title: "Autumn", partySize: 3, startDate: "2026-11-20" } });
      expect(ctx.proposal?.dates).toBeUndefined();
    });

    it("after plan_days, the same dates given again change nothing and are not refused", async () => {
      const store = new MemoryStore({ ...routed, prefs });
      const ctx = await turn(store, "Plan 23 Nov; we go 20 to 29 Nov");
      await runTool("plan_days", { dates: [{ date: "2026-11-23" }] }, ctx);
      const r = await runTool("set_trip_dates", { start_date: "2026-11-20", end_date: "2026-11-29" }, ctx);
      expect(r.isError).toBeFalsy();
      expect(JSON.parse(r.result)).toMatchObject({ saved: true });
    });
  });
}

/** A Kyoto day on 23 Nov, planned and accepted in an earlier turn. */
async function savedKyotoDay(store: MemoryStore) {
  const ctx = await turn(store, "Plan 23 Nov");
  await runTool("plan_days", { dates: [{ date: "2026-11-23" }] }, ctx);
  const { id } = await store.append("assistant", "Here is 23 Nov", ctx.proposal!);
  await store.applyProposal(ctx.proposal!, id);
  expect((await store.state()).days.find((d) => d.date === "2026-11-23")?.items.length).toBeGreaterThan(0);
}

describe("for a traveller who asks first, with new dates already proposed this turn", () => {
  it("a rename after days is refused too: it would change the waiting date proposal", async () => {
    const store = new MemoryStore(routed);
    const ctx = await turn(store, "Two days later, plan 24 Nov, and call it Autumn");
    expect(JSON.parse((await runTool("set_trip_dates", { start_date: "2026-11-22", end_date: "2026-12-01" }, ctx)).result)).toMatchObject({ proposed: true });
    expect((await runTool("plan_days", { dates: [{ date: "2026-11-24" }] }, ctx)).isError).toBeFalsy();
    expect(await runTool("set_trip_dates", { title: "Autumn" }, ctx)).toEqual({ result: REFUSAL_PROPOSED, isError: true });
    // Another move too: the days sit on the proposed dates, and the result says so.
    expect(await runTool("set_trip_dates", { start_date: "2026-11-23", end_date: "2026-12-02" }, ctx)).toEqual({ result: REFUSAL_PROPOSED, isError: true });
    expect(ctx.proposal?.dates?.after).toMatchObject({ startDate: "2026-11-22", title: "Kansai" });
  });
});

describe("for a traveller who lets dates change without asking, the order that works still works", () => {
  const auto = () => new MemoryStore({ ...routed, prefs: { autoApplyDates: true } });

  it("set_trip_dates then plan_days: the dates save at once, the day is planned and accepted on the new calendar", async () => {
    const store = auto();
    const ctx = await turn(store, "Move the trip two days later, then plan 24 Nov");
    expect(JSON.parse((await runTool("set_trip_dates", { start_date: "2026-11-22", end_date: "2026-12-01" }, ctx)).result)).toMatchObject({ saved: true });
    expect(ctx.proposal).toBeNull();
    // Osaka is 22–24 Nov now, Kyoto 24 Nov – 1 Dec.
    expect((await runTool("plan_days", { dates: [{ date: "2026-11-23" }, { date: "2026-11-24" }] }, ctx)).isError).toBeFalsy();
    expect(ctx.proposal?.days.map((d) => [d.date, d.cityId])).toEqual([["2026-11-23", "osaka-city"], ["2026-11-24", "kyoto-city"]]);
    const { id } = await store.append("assistant", "Here they are", ctx.proposal!);
    await store.applyProposal(ctx.proposal!, id);
    const s = await store.state();
    expect(s.trip.startDate).toBe("2026-11-22");
    expect(s.days.map((d) => [d.date, d.cityId])).toEqual([["2026-11-23", "osaka-city"], ["2026-11-24", "kyoto-city"]]);
  });

  it("two date changes in one turn both save, and plan_days after them still works", async () => {
    const store = auto();
    const ctx = await turn(store, "A day later. No, two days later. Then plan 24 Nov");
    expect(JSON.parse((await runTool("set_trip_dates", { start_date: "2026-11-21", end_date: "2026-11-30" }, ctx)).result)).toMatchObject({ saved: true });
    expect(JSON.parse((await runTool("set_trip_dates", { start_date: "2026-11-22", end_date: "2026-12-01" }, ctx)).result)).toMatchObject({ saved: true });
    expect((await store.state()).trip).toMatchObject({ startDate: "2026-11-22", endDate: "2026-12-01" });
    expect((await runTool("plan_days", { dates: [{ date: "2026-11-24" }] }, ctx)).isError).toBeFalsy();
    expect(ctx.proposal?.days.map((d) => [d.date, d.cityId])).toEqual([["2026-11-24", "kyoto-city"]]);
  });

  it("set_trip_dates, plan_days, then set_trip_dates again: the second move is refused, the first stays", async () => {
    const store = auto();
    const ctx = await turn(store, "Two days later, plan 24 Nov, then one more day");
    await runTool("set_trip_dates", { start_date: "2026-11-22", end_date: "2026-12-01" }, ctx);
    await runTool("plan_days", { dates: [{ date: "2026-11-24" }] }, ctx);
    // The first move was saved: the result never tells the model to deny it.
    const r = await runTool("set_trip_dates", { start_date: "2026-11-23", end_date: "2026-12-02" }, ctx);
    expect(r).toEqual({ result: REFUSAL, isError: true });
    expect(r.result).not.toMatch(/never say the dates have changed/i);
    expect((await store.state()).trip).toMatchObject({ startDate: "2026-11-22", endDate: "2026-12-01" });
  });

  it("a route proposed this turn, then the dates saved at once: the route is laid on the new dates when accepted", async () => {
    const store = auto();
    const ctx = await turn(store, "Kyoto first, and two days later");
    await runTool("propose_route", { cities: [{ city_id: "kyoto-city", nights: 4, reason: "Temples." }, { city_id: "osaka-city", nights: 5, reason: "Food." }] }, ctx);
    expect(JSON.parse((await runTool("set_trip_dates", { start_date: "2026-11-22", end_date: "2026-12-01" }, ctx)).result)).toMatchObject({ saved: true });
    const { id } = await store.append("assistant", "Kyoto first?", ctx.proposal!);
    await store.applyProposal(ctx.proposal!, id);
    expect((await store.state()).cities.map((c) => [c.cityId, c.arriveDate, c.departDate])).toEqual([
      ["kyoto-city", "2026-11-22", "2026-11-26"],
      ["osaka-city", "2026-11-26", "2026-12-01"],
    ]);
  });

  it("a route proposed this turn, the dates saved at once, then plan_days: accepted, the day on the new calendar", async () => {
    const store = auto();
    const ctx = await turn(store, "Kyoto first, two days later, and plan 23 Nov");
    await runTool("propose_route", { cities: [{ city_id: "kyoto-city", nights: 4, reason: "Temples." }, { city_id: "osaka-city", nights: 5, reason: "Food." }] }, ctx);
    expect(JSON.parse((await runTool("set_trip_dates", { start_date: "2026-11-22", end_date: "2026-12-01" }, ctx)).result)).toMatchObject({ saved: true });
    // Kyoto 22–26 Nov on the proposed route and the new dates.
    expect((await runTool("plan_days", { dates: [{ date: "2026-11-23" }] }, ctx)).isError).toBeFalsy();
    expect(ctx.proposal?.days.map((d) => [d.date, d.cityId])).toEqual([["2026-11-23", "kyoto-city"]]);
    const { id } = await store.append("assistant", "Kyoto first?", ctx.proposal!);
    await store.applyProposal(ctx.proposal!, id);
    const s = await store.state();
    expect(s.trip.startDate).toBe("2026-11-22");
    expect(s.days.filter((d) => d.items.length).map((d) => [d.date, d.cityId])).toEqual([["2026-11-23", "kyoto-city"]]);
  });

  // A trip with a saved stop: each date move shifts it, so the stop's day
  // is part of what a move changes. Osaka 20–22 Nov (a stop on 20 Nov),
  // Kyoto 22–29 Nov.
  const withStop = () => new MemoryStore({
    ...routed, prefs: { autoApplyDates: true },
    days: [{ date: "2026-11-20", cityId: "osaka-city", items: [{ placeId: "custom:k", customName: "Kept", name: "Kept", sortOrder: 0, startMin: 600, durationMin: 60, locked: false, reason: null, reasonTerms: [], arriveMode: null, arriveMinutes: null, arriveDetail: null }] }],
  });
  const OSAKA_LONGER = { cities: [{ city_id: "osaka-city", nights: 3, reason: "Food." }, { city_id: "kyoto-city", nights: 6, reason: "Temples." }] };

  for (const moves of [[["2026-11-22", "2026-12-01"]], [["2026-11-21", "2026-11-30"], ["2026-11-22", "2026-12-01"]]]) {
    it(`a route, ${moves.length} date move(s) saved at once, then plan_days, on a trip with a saved stop: accepted`, async () => {
      const store = withStop();
      const ctx = await turn(store, "Three nights in Osaka, two days later, and plan 24 Nov");
      await runTool("propose_route", OSAKA_LONGER, ctx);
      for (const [start, end] of moves) {
        expect(JSON.parse((await runTool("set_trip_dates", { start_date: start, end_date: end }, ctx)).result)).toMatchObject({ saved: true });
      }
      // Osaka 22–25 Nov on the proposed route and the new dates.
      expect((await runTool("plan_days", { dates: [{ date: "2026-11-24" }] }, ctx)).isError).toBeFalsy();
      const { id } = await store.append("assistant", "Three nights in Osaka?", ctx.proposal!);
      await store.applyProposal(ctx.proposal!, id);
      const s = await store.state();
      expect(s.days.filter((d) => d.items.length).map((d) => [d.date, d.cityId])).toEqual([["2026-11-22", "osaka-city"], ["2026-11-24", "osaka-city"]]);
    });
  }

  it("a route, a rename, then a date move saved at once, then plan_days: accepted", async () => {
    const store = withStop();
    const ctx = await turn(store, "Call it Kansai food, three nights in Osaka, two days later, and plan 24 Nov");
    await runTool("propose_route", OSAKA_LONGER, ctx);
    expect(JSON.parse((await runTool("set_trip_dates", { title: "Kansai food" }, ctx)).result)).toMatchObject({ saved: true });
    expect(JSON.parse((await runTool("set_trip_dates", { start_date: "2026-11-22", end_date: "2026-12-01" }, ctx)).result)).toMatchObject({ saved: true });
    expect((await runTool("plan_days", { dates: [{ date: "2026-11-24" }] }, ctx)).isError).toBeFalsy();
    const { id } = await store.append("assistant", "Three nights in Osaka?", ctx.proposal!);
    await store.applyProposal(ctx.proposal!, id);
    expect((await store.state()).days.filter((d) => d.items.length).map((d) => [d.date, d.cityId])).toEqual([["2026-11-22", "osaka-city"], ["2026-11-24", "osaka-city"]]);
  });

  // Another tab's change anywhere between the turn's own steps is never
  // counted as the turn's own: the Accept is refused. The memory store
  // can't tell its callers apart, so the other tab writes the fields.
  const otherTab = {
    dates: (store: MemoryStore) => { store.trip.startDate = "2026-11-19"; store.trip.endDate = "2026-11-28"; },
    route: (store: MemoryStore) => { store.tripCities = [...store.tripCities].reverse().map((c, i) => ({ ...c, sortOrder: i })); },
    days: (store: MemoryStore) => { store.days.push({ date: store.trip.endDate!, cityId: "kyoto-city", items: [{ ...store.days[0].items[0], placeId: "custom:o", customName: "Other tab", name: "Other tab" }] }); },
  } as const;
  for (const at of ["before the first move", "between the two moves", "after the second move"] as const) {
    for (const what of ["dates", "route", "days"] as const) {
      if (at === "after the second move" && what === "days") continue; // judged as 0054 judges a changed day
      it(`two moves after a route, another tab's ${what} change ${at}: refused`, async () => {
        const store = withStop();
        const ctx = await turn(store, "Three nights in Osaka, two days later, and plan 24 Nov");
        await runTool("propose_route", OSAKA_LONGER, ctx);
        if (at === "before the first move") otherTab[what](store);
        await runTool("set_trip_dates", { start_date: "2026-11-21", end_date: "2026-11-30" }, ctx);
        if (at === "between the two moves") otherTab[what](store);
        await runTool("set_trip_dates", { start_date: "2026-11-22", end_date: "2026-12-01" }, ctx);
        if (at === "after the second move") otherTab[what](store);
        await runTool("plan_days", { dates: [{ date: "2026-11-24" }] }, ctx);
        expect(ctx.proposal?.days.length).toBeGreaterThan(0);
        const { id } = await store.append("assistant", "Three nights in Osaka?", ctx.proposal!);
        await expect(store.applyProposal(ctx.proposal!, id)).rejects.toThrow(copy.trip.proposals.staleDay);
      });
    }
  }

  it("another tab moves the dates before Bento Man's own move, after a route: refused, the day not saved (0061)", async () => {
    const store = auto();
    const ctx = await turn(store, "Kyoto first, two days later, and plan 23 Nov");
    await runTool("propose_route", { cities: [{ city_id: "kyoto-city", nights: 4, reason: "Temples." }, { city_id: "osaka-city", nights: 5, reason: "Food." }] }, ctx);
    otherTab.dates(store);
    expect(JSON.parse((await runTool("set_trip_dates", { start_date: "2026-11-22", end_date: "2026-12-01" }, ctx)).result)).toMatchObject({ saved: true });
    await runTool("plan_days", { dates: [{ date: "2026-11-23" }] }, ctx);
    const { id } = await store.append("assistant", "Kyoto first?", ctx.proposal!);
    await expect(store.applyProposal(ctx.proposal!, id)).rejects.toThrow(copy.trip.proposals.staleDay);
    expect((await store.state()).days.filter((d) => d.items.length)).toEqual([]);
  });

  it("the same, but another tab moves the dates again before it is accepted: refused, nothing saved (0061)", async () => {
    const store = auto();
    const ctx = await turn(store, "Kyoto first, two days later, and plan 23 Nov");
    await runTool("propose_route", { cities: [{ city_id: "kyoto-city", nights: 4, reason: "Temples." }, { city_id: "osaka-city", nights: 5, reason: "Food." }] }, ctx);
    await runTool("set_trip_dates", { start_date: "2026-11-22", end_date: "2026-12-01" }, ctx);
    await runTool("plan_days", { dates: [{ date: "2026-11-23" }] }, ctx);
    await store.setTripDates({ startDate: "2026-11-25", endDate: "2026-12-04" }); // another tab's Edit trip
    const { id } = await store.append("assistant", "Kyoto first?", ctx.proposal!);
    await expect(store.applyProposal(ctx.proposal!, id)).rejects.toThrow(copy.trip.proposals.staleDay);
    expect((await store.state()).days.filter((d) => d.items.length)).toEqual([]);
  });
});
