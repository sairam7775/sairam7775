/** One date's travel, read the same way by everything that times a day:
 *  the swap sheet, the day box's measure (`tripMoves`) and Bento Man's
 *  re-plan (`movesFor` → `replanDay` / `plan_days`). A day trip a swap put
 *  on another city's date keeps its trains there and back, and a day spent
 *  where the traveller slept on a moving date keeps the evening move. */
import { describe, expect, it } from "vitest";
import { MemoryStore } from "../store.memory";
import { buildTripView, tripMoves, tripTravelDays } from "../trip-view";
import { movesFor, replanDay, runTool, type ToolContext } from "../tools";
import { cityTrainMinutes, MOVE_ALLOWANCE_MIN } from "@/lib/engine/travel-day";
import { DAY_BUDGET_MINUTES } from "@/lib/types";
import type { ItemRow } from "../store";

const item = (placeId: string, patch: Partial<ItemRow> = {}): ItemRow => ({
  placeId, name: placeId, sortOrder: 0, startMin: 540, durationMin: 60, locked: false, reason: null, reasonTerms: [],
  arriveMode: null, arriveMinutes: null, arriveDetail: null, ...patch,
});

// Osaka 20–21 Nov, Kyoto 22–26 Nov (22nd: the move from Osaka).
function trip(days: { date: string; cityId: string; items: ItemRow[] }[]) {
  return new MemoryStore({
    trip: { startDate: "2026-11-20", endDate: "2026-11-26" },
    prefs: { pace: "standard", crowdTolerance: 0.5 },
    cities: [{ cityId: "osaka-city", nights: 2 }, { cityId: "kyoto-city", nights: 4 }],
    days,
  });
}

async function trains(store: MemoryStore) {
  const t = cityTrainMinutes(await store.graph(), new Map((await store.cities()).map((c) => [c.id, c])));
  return { there: t("osaka-city", "kyoto-city")!, back: t("kyoto-city", "osaka-city")! };
}

describe("a Kyoto day on an Osaka date (a day trip, as a swap leaves it)", () => {
  const days = [{ date: "2026-11-21", cityId: "kyoto-city", items: [item("kyt-nanzenji", { startMin: 600 })] }];

  it("the day box measures it less the trains there and back", async () => {
    const store = trip(days);
    const { there, back } = await trains(store);
    const state = await store.state();
    const moves = await tripMoves(store, state);
    expect(moves.get("2026-11-21")).toMatchObject({ fromCityId: "osaka-city", minutes: there + back, beforeMin: there });
    expect(buildTripView(state, "2026-11-21", moves).stats?.budgetMin).toBe(DAY_BUDGET_MINUTES.standard - there - back);
  });

  it("a re-plan keeps the trains out of the day, and starts after the train there", async () => {
    const store = trip(days);
    const { there, back } = await trains(store);
    const r = await replanDay(store, "2026-11-21", []);
    if ("error" in r) throw new Error(r.error);
    expect(r.diff.budgetMin).toBe(DAY_BUDGET_MINUTES.standard - there - back);
    expect(Math.min(...r.diff.after.map((i) => i.startMin))).toBeGreaterThanOrEqual(9 * 60 + there);
  });
});

describe("an Osaka day on the moving date (the day where they slept)", () => {
  const days = [{ date: "2026-11-22", cityId: "osaka-city", items: [item("osk-osaka-castle")] }];

  it("keeps the evening move out of the day, and starts at the usual hour", async () => {
    const store = trip(days);
    const { there } = await trains(store);
    const state = await store.state();
    const move = movesFor(state, await store.graph(), new Map((await store.cities()).map((c) => [c.id, c])))("2026-11-22", "osaka-city");
    expect(move).toMatchObject({ fromCityId: "osaka-city", minutes: MOVE_ALLOWANCE_MIN + there, beforeMin: 0 });
    const moves = await tripMoves(store, state);
    expect(buildTripView(state, "2026-11-22", moves).stats?.budgetMin).toBe(DAY_BUDGET_MINUTES.standard - MOVE_ALLOWANCE_MIN - there);
    const r = await replanDay(store, "2026-11-22", []);
    if ("error" in r) throw new Error(r.error);
    expect(r.diff.budgetMin).toBe(DAY_BUDGET_MINUTES.standard - MOVE_ALLOWANCE_MIN - there);
    expect(r.diff.after[0].startMin).toBeLessThan(9 * 60 + MOVE_ALLOWANCE_MIN);
  });
});

describe("the arrival day itself", () => {
  it("is the planner's move, unchanged", async () => {
    const store = trip([]);
    const { there } = await trains(store);
    const state = await store.state();
    const move = movesFor(state, await store.graph(), new Map((await store.cities()).map((c) => [c.id, c])))("2026-11-22", "kyoto-city");
    expect(move).toEqual({ fromCityId: "osaka-city", trainMin: there, minutes: MOVE_ALLOWANCE_MIN + there });
  });
});

// Review R1 (Codex, 29 Nov 2026): a one-stay trip has no travel days, but a
// day trip off the route still has its trains, in the box as in plan_days.
describe("a day trip off a one-stay route", () => {
  it("the day box measures it as plan_days planned it", async () => {
    const store = new MemoryStore({
      trip: { startDate: "2026-11-20", endDate: "2026-11-22" },
      prefs: { pace: "standard", crowdTolerance: 0.5 },
      cities: [{ cityId: "kyoto-city", nights: 2 }],
    });
    const t = cityTrainMinutes(await store.graph(), new Map((await store.cities()).map((c) => [c.id, c])));
    const both = t("kyoto-city", "nara-city")! + t("nara-city", "kyoto-city")!;
    const ctx: ToolContext = { store, today: "2026-09-15", proposal: null };
    await runTool("plan_days", { dates: [{ date: "2026-11-21", city_id: "nara-city" }] }, ctx);
    const planned = ctx.proposal!.days[0];
    expect(planned.budgetMin).toBe(DAY_BUDGET_MINUTES.standard - both);
    await store.applyProposal(ctx.proposal!);
    const state = await store.state();
    const moves = await tripMoves(store, state);
    expect(buildTripView(state, "2026-11-21", moves).stats?.budgetMin).toBe(planned.budgetMin);
    // No travel card for a one-stay trip: nobody moves.
    expect((await tripTravelDays(store, state)).size).toBe(0);
  });
});

// Senior tester, 24 Dec 2026: Osaka Castle opens at 09:00, over an hour after
// an early riser gets there from Kyoto, so the planner starts the day then.
describe("an early riser's Osaka day trip, re-planned", () => {
  const date = "2026-11-25";
  const plan = async (items: ItemRow[], ops: Parameters<typeof replanDay>[2]) => {
    const r = await replanDay(new MemoryStore({
      trip: { startDate: "2026-11-23", endDate: "2026-11-27" },
      prefs: { pace: "standard", crowdTolerance: 0.15 },
      cities: [{ cityId: "kyoto-city", nights: 4 }, { cityId: "osaka-city", nights: 0 }],
      days: [{ date, cityId: "osaka-city", items }],
    }), date, ops);
    if ("error" in r) throw new Error(r.error);
    return { first: r.diff.after[0], warnings: r.diff.warnings.join(" ") };
  };
  const waits = /Osaka Castle opens at 09:00 — the day waits \d+ min for it/;

  it("starts at the opening, with no wait, when nothing says when to start", async () => {
    const day = await plan([], []);
    expect([day.first.placeId, day.first.startMin]).toEqual(["osk-osaka-castle", 9 * 60]);
    expect(day.warnings).not.toContain("the day waits");
  });

  it("keeps a start they named, then and when they change something else later", async () => {
    expect((await plan([], [{ op: "start_at", time: "07:50" }])).warnings).toMatch(waits);
    // The day as saved from it: the first stop's start is the day's.
    const saved = [item("osk-sumiyoshi-taisha", { startMin: 470 }), item("osk-hozenji", { sortOrder: 1, startMin: 600 })];
    expect((await plan(saved, [{ op: "remove", place_id: "osk-hozenji" }])).warnings).toMatch(waits);
  });
});

// Owner, 25 Dec 2026: a city with one day of the trip has its main sight.
describe("a city's only day, planned and re-planned from the chat", () => {
  const store = (himejiNights: number) => new MemoryStore({
    trip: { startDate: "2026-11-20", endDate: "2026-11-24" },
    prefs: { pace: "relaxed", crowdTolerance: 0.6 },
    cities: [{ cityId: "osaka-city", nights: 1 }, { cityId: "himeji", nights: himejiNights }, { cityId: "kyoto-city", nights: 4 - himejiNights }],
    days: [],
  });
  const planned = async (s: MemoryStore, dates?: { date: string; city_id?: string }[]) => {
    const ctx = { store: s, proposal: null } as unknown as ToolContext;
    await runTool("plan_days", dates ? { dates } : {}, ctx);
    return new Map(ctx.proposal!.days.map((d) => [d.date, d.after.map((i) => i.placeId)]));
  };

  it("plan_days gives one day in Himeji its castle, whether it plans the trip or that day", async () => {
    expect((await planned(store(1))).get("2026-11-21")).toContain("hmj-castle");
    expect((await planned(store(1), [{ date: "2026-11-21" }])).get("2026-11-21")).toContain("hmj-castle");
  });

  it("a re-plan keeps it", async () => {
    const r = await replanDay(store(1), "2026-11-21", []);
    if ("error" in r) throw new Error(r.error);
    expect(r.diff.after.map((i) => i.placeId)).toContain("hmj-castle");
  });

  it("doesn't count a saved day that the route proposed this turn would drop", async () => {
    const s = new MemoryStore({
      trip: { startDate: "2026-11-20", endDate: "2026-11-27" },
      prefs: { pace: "relaxed", crowdTolerance: 0.6 },
      cities: [{ cityId: "himeji", nights: 2 }, { cityId: "kyoto-city", nights: 5 }],
      days: [{ date: "2026-11-20", cityId: "himeji", items: [item("hmj-engyoji")] }],
    });
    const ctx = { store: s, today: "2026-11-01", proposal: null } as unknown as ToolContext;
    const r = await runTool("propose_route", { cities: [{ city_id: "osaka-city", nights: 3, reason: "One day there." }, { city_id: "himeji", nights: 1, reason: "One day there." }, { city_id: "kyoto-city", nights: 3, reason: "One day there." }] }, ctx);
    expect(ctx.proposal?.route, r.result).toBeTruthy();
    await runTool("plan_days", { dates: [{ date: "2026-11-23" }] }, ctx);
    expect(ctx.proposal!.days.find((d) => d.date === "2026-11-23")!.after.map((i) => i.placeId)).toContain("hmj-castle");
  });

  it("sees the days planned earlier in the same turn", async () => {
    // Himeji has the 20th and 21st until the 21st is planned in Osaka.
    const s = new MemoryStore({
      trip: { startDate: "2026-11-20", endDate: "2026-11-24" },
      prefs: { pace: "relaxed", crowdTolerance: 0.6 },
      cities: [{ cityId: "himeji", nights: 2 }, { cityId: "osaka-city", nights: 2 }],
      days: [],
    });
    const ctx = { store: s, today: "2026-11-01", proposal: null } as unknown as ToolContext;
    await runTool("plan_days", { dates: [{ date: "2026-11-21", city_id: "osaka-city" }] }, ctx);
    await runTool("plan_days", { dates: [{ date: "2026-11-20" }] }, ctx);
    expect(ctx.proposal!.days.find((d) => d.date === "2026-11-20")!.after.map((i) => i.placeId)).toContain("hmj-castle");
  });

  it("re-planning a day doesn't bring back a sight they took out", async () => {
    // Himeji's castle is its only main sight; the others keep one or more.
    for (const [cityId, ...tops] of [["himeji", "hmj-castle"], ["osaka-city", "osk-osaka-castle"], ["nara-city", "nra-todaiji"], ["hiroshima-city", "hir-peace-park", "hir-peace-museum", "hir-atomic-dome"]]) for (const pace of ["relaxed", "standard"] as const)
      for (const ops of [[{ op: "start_at", time: "10:00" }], [{ op: "avoid_category", category: "museum" }], []] as Parameters<typeof replanDay>[2][]) {
        const s = new MemoryStore({
          trip: { startDate: "2026-11-21", endDate: "2026-11-23" }, prefs: { pace, crowdTolerance: 0.6 },
          cities: [{ cityId, nights: 1 }, { cityId: "tokyo-city", nights: 1 }], days: [],
        });
        const ctx = { store: s, today: "2026-11-01", proposal: null } as unknown as ToolContext;
        await runTool("plan_days", { dates: [{ date: "2026-11-21" }] }, ctx);
        await s.applyProposal(ctx.proposal!);
        const saved = (await s.state()).days.find((d) => d.date === "2026-11-21")!.items;
        const top = tops.find((id) => saved.some((i) => i.placeId === id))!;
        expect(top, cityId).toBeTruthy();
        // The day as it is once they take the sight out by hand, and as the
        // ordinary plan has it from there.
        const day = saved.filter((i) => i.placeId !== top);
        const from = (nights: number) => new MemoryStore({
          trip: { startDate: "2026-11-21", endDate: nights === 1 ? "2026-11-23" : "2026-11-24" }, prefs: { pace, crowdTolerance: 0.6 },
          cities: [{ cityId, nights }, { cityId: "tokyo-city", nights: 1 }], days: [{ date: "2026-11-21", cityId, items: day }],
        });
        const names = async (nights: number) => { const r = await replanDay(from(nights), "2026-11-21", ops); if ("error" in r) throw new Error(r.error); return r.diff.after.map((i) => i.placeId); };
        // A two-night stay has no such rule: what it leaves out stays out.
        if (!(await names(2)).includes(top)) expect(await names(1), `${cityId} ${pace} ${JSON.stringify(ops)}`).not.toContain(top);
      }
  });

  it("a sight on a day the proposed route drops is free again", async () => {
    const s = new MemoryStore({
      trip: { startDate: "2026-11-20", endDate: "2026-11-27" },
      prefs: { pace: "relaxed", crowdTolerance: 0.6 },
      cities: [{ cityId: "himeji", nights: 2 }, { cityId: "kyoto-city", nights: 5 }],
      days: [{ date: "2026-11-20", cityId: "himeji", items: [item("hmj-castle")] }],
    });
    const ctx = { store: s, today: "2026-11-01", proposal: null } as unknown as ToolContext;
    await runTool("propose_route", { cities: [{ city_id: "osaka-city", nights: 3, reason: "First." }, { city_id: "himeji", nights: 1, reason: "One day." }, { city_id: "kyoto-city", nights: 3, reason: "Last." }] }, ctx);
    await runTool("plan_days", { dates: [{ date: "2026-11-23" }] }, ctx);
    expect(ctx.proposal!.days.find((d) => d.date === "2026-11-23")!.after.map((i) => i.placeId)).toContain("hmj-castle");
  });

  it("re-planning a day sees the days planned earlier in the turn", async () => {
    const s = new MemoryStore({
      trip: { startDate: "2026-11-20", endDate: "2026-11-24" },
      prefs: { pace: "relaxed", crowdTolerance: 0.6 },
      cities: [{ cityId: "himeji", nights: 2 }, { cityId: "osaka-city", nights: 2 }],
      days: [],
    });
    const ctx = { store: s, today: "2026-11-01", proposal: null } as unknown as ToolContext;
    await runTool("plan_days", { dates: [{ date: "2026-11-21", city_id: "osaka-city" }] }, ctx);
    await runTool("replan_day", { date: "2026-11-20", ops: [{ op: "start_at", time: "09:00" }] }, ctx);
    expect(ctx.proposal!.days.find((d) => d.date === "2026-11-20")!.after.map((i) => i.placeId)).toContain("hmj-castle");
  });

  it("asking for one day of a two-day stay isn't a one-day stay: the other day has room for it", async () => {
    expect((await planned(store(2), [{ date: "2026-11-21" }])).get("2026-11-21")).not.toContain("hmj-castle");
  });
});

// Owner, 25 Dec 2026: and so has a longer stay, by the last day it can.
describe("a longer stay's top sight, planned and re-planned from the chat", () => {
  const store = (days: { date: string; cityId: string; items: ItemRow[] }[] = []) => new MemoryStore({
    trip: { startDate: "2026-11-20", endDate: "2026-11-24" },
    prefs: { pace: "relaxed", crowdTolerance: 0.6 },
    cities: [{ cityId: "himeji", nights: 2 }, { cityId: "osaka-city", nights: 2 }],
    days,
  });
  const context = (s: MemoryStore) => ({ store: s, today: "2026-11-01", proposal: null }) as unknown as ToolContext;
  const on = (ctx: ToolContext, date: string) => ctx.proposal!.days.find((d) => d.date === date)!.after.map((i) => i.placeId);

  it("plan_days for the whole stay", async () => {
    const ctx = context(store());
    await runTool("plan_days", {}, ctx);
    expect([...on(ctx, "2026-11-20"), ...on(ctx, "2026-11-21")]).toContain("hmj-castle");
  });

  it("plan_days for the one day left, the other saved without it", async () => {
    for (const [saved, left] of [["2026-11-20", "2026-11-21"], ["2026-11-21", "2026-11-20"]]) {
      const ctx = context(store([{ date: saved, cityId: "himeji", items: [item("hmj-engyoji")] }]));
      await runTool("plan_days", { dates: [{ date: left }] }, ctx);
      expect(on(ctx, left), left).toContain("hmj-castle");
    }
  });

  it("day by day in one turn: the second has it, once", async () => {
    const ctx = context(store());
    await runTool("plan_days", { dates: [{ date: "2026-11-21" }] }, ctx);
    expect(on(ctx, "2026-11-21")).not.toContain("hmj-castle");
    await runTool("plan_days", { dates: [{ date: "2026-11-20" }] }, ctx);
    expect(on(ctx, "2026-11-20")).toContain("hmj-castle");
  });

  it("not again when the other day has it, saved or planned this turn", async () => {
    const ctx = context(store([{ date: "2026-11-20", cityId: "himeji", items: [item("hmj-castle")] }]));
    await runTool("plan_days", { dates: [{ date: "2026-11-21" }] }, ctx);
    expect(on(ctx, "2026-11-21")).not.toContain("hmj-castle");
  });

  it("a re-plan of the last day keeps it, and doesn't bring it back once taken out", async () => {
    const other = { date: "2026-11-20", cityId: "himeji", items: [item("hmj-kokoen")] };
    const again = async (items: ItemRow[]) => {
      const r = await replanDay(store([other, { date: "2026-11-21", cityId: "himeji", items }]), "2026-11-21", []);
      if ("error" in r) throw new Error(r.error);
      return r.diff.after.map((i) => i.placeId);
    };
    expect(await again([item("hmj-engyoji"), item("hmj-castle", { sortOrder: 1, startMin: 800 })])).toContain("hmj-castle");
    expect(await again([item("hmj-engyoji")])).not.toContain("hmj-castle");
  });

  it("a re-plan never gives up the stay's only one to a day saved empty", async () => {
    // Four nights in Himeji leave the last day empty: it was taken for a
    // later chance, and "re-plan this day" dropped the castle.
    const s = new MemoryStore({
      trip: { startDate: "2026-11-03", endDate: "2026-11-09" },
      prefs: { pace: "relaxed", crowdTolerance: 0.3, interestTags: ["nature"] },
      cities: [{ cityId: "himeji", nights: 4 }, { cityId: "osaka-city", nights: 2 }],
      days: [],
    });
    const ctx = context(s);
    await runTool("plan_days", {}, ctx);
    const on3 = on(ctx, "2026-11-03");
    expect(on3).toContain("hmj-castle");
    await s.applyProposal(ctx.proposal!);
    const r = await replanDay(s, "2026-11-03", []);
    if ("error" in r) throw new Error(r.error);
    expect(r.diff.after.map((i) => i.placeId)).toContain("hmj-castle");
  });

  it("a day already past is no chance", async () => {
    for (const [tool, input] of [["plan_days", { dates: [{ date: "2026-11-21" }] }], ["replan_day", { date: "2026-11-21", ops: [{ op: "start_at", time: "09:00" }] }]] as const) {
      const ctx = { ...context(store()), today: "2026-11-21" } as ToolContext;
      const r = await runTool(tool, input, ctx);
      expect(ctx.proposal, r.result).toBeTruthy();
      expect(on(ctx, "2026-11-21"), tool).toContain("hmj-castle");
    }
  });

  it("plan_days uses an earlier day when the last is taken up by a pin", async () => {
    const ctx = context(store([{ date: "2026-11-21", cityId: "himeji", items: [item("hmj-kokoen", { startMin: 600, locked: true }), item("hmj-engyoji", { startMin: 780, sortOrder: 1, locked: true })] }]));
    await runTool("plan_days", { dates: [{ date: "2026-11-20" }, { date: "2026-11-21" }] }, ctx);
    expect(ctx.proposal!.days.map((d) => d.date)).toEqual(["2026-11-20", "2026-11-21"]);
    expect(on(ctx, "2026-11-21")).toEqual(expect.arrayContaining(["hmj-kokoen", "hmj-engyoji"]));
    expect(on(ctx, "2026-11-20")).toContain("hmj-castle");
    // Pinned on the 21st, so not offered on the 20th as well.
    expect(on(ctx, "2026-11-20")).not.toContain("hmj-kokoen");
  });

  it("a re-plan of a day not planned yet, the other saved without it", async () => {
    const r = await replanDay(store([{ date: "2026-11-20", cityId: "himeji", items: [item("hmj-engyoji")] }]), "2026-11-21", []);
    if ("error" in r) throw new Error(r.error);
    expect(r.diff.after.map((i) => i.placeId)).toContain("hmj-castle");
  });
});

describe("days planned one after another in a turn", () => {
  const setup = () => {
    const s = new MemoryStore({
      trip: { startDate: "2026-11-20", endDate: "2026-11-24" }, prefs: { pace: "standard", crowdTolerance: 0.6 },
      cities: [{ cityId: "kyoto-city", nights: 3 }, { cityId: "osaka-city", nights: 1 }], days: [],
    });
    return { store: s, today: "2026-11-01", proposal: null } as unknown as ToolContext;
  };
  const stops = (ctx: ToolContext) => ctx.proposal!.days.flatMap((d) => d.after.map((i) => i.placeId));

  it("repeat no place, by plan_days or replan_day", async () => {
    for (const third of [["plan_days", { dates: [{ date: "2026-11-22" }] }], ["replan_day", { date: "2026-11-22", ops: [{ op: "start_at", time: "09:00" }] }]] as const) {
      const ctx = setup();
      for (const [tool, input] of [["plan_days", { dates: [{ date: "2026-11-20" }] }], ["plan_days", { dates: [{ date: "2026-11-21" }] }], third] as const) await runTool(tool, input, ctx);
      expect(ctx.proposal!.days).toHaveLength(3);
      expect(ctx.proposal!.days.every((d) => d.after.length > 0)).toBe(true);
      expect(new Set(stops(ctx)).size, third[0]).toBe(stops(ctx).length);
    }
  });

  it("planned again in the turn, a day may keep its own places", async () => {
    const ctx = setup();
    await runTool("plan_days", { dates: [{ date: "2026-11-20" }] }, ctx);
    const first = stops(ctx);
    await runTool("plan_days", { dates: [{ date: "2026-11-20" }] }, ctx);
    expect(stops(ctx)).toEqual(first);
  });

  it("a stop taken off one saved day doesn't turn up on the next", async () => {
    const make = async () => {
      const s = new MemoryStore({
        trip: { startDate: "2027-02-14", endDate: "2027-02-18" }, prefs: { pace: "standard", crowdTolerance: 0.6 },
        cities: [{ cityId: "kyoto-city", nights: 3 }, { cityId: "osaka-city", nights: 1 }], days: [],
      });
      const ctx = { store: s, today: "2026-11-01", proposal: null } as unknown as ToolContext;
      await runTool("plan_days", {}, ctx);
      await s.applyProposal(ctx.proposal!);
      return { store: s, today: "2026-11-01", proposal: null } as unknown as ToolContext;
    };
    const last = (await (await make()).store.state()).days.find((d) => d.date === "2027-02-14")!.items.at(-1)!.placeId;
    for (const [tool, input] of [["replan_day", { date: "2027-02-15", ops: [{ op: "start_at", time: "09:00" }] }], ["plan_days", { dates: [{ date: "2027-02-15" }] }]] as const) {
      const ctx = await make();
      await runTool("replan_day", { date: "2027-02-14", ops: [{ op: "remove", place_id: last }] }, ctx);
      await runTool(tool, input, ctx);
      expect(ctx.proposal!.days).toHaveLength(2);
      expect(stops(ctx), `${tool} ${last}`).not.toContain(last);
    }
  });

  it("but a day moved to another city frees what it had", async () => {
    const s = new MemoryStore({
      trip: { startDate: "2026-11-20", endDate: "2026-11-24" }, prefs: { pace: "relaxed", crowdTolerance: 0.6 },
      cities: [{ cityId: "himeji", nights: 2 }, { cityId: "osaka-city", nights: 2 }],
      days: [{ date: "2026-11-20", cityId: "himeji", items: [item("hmj-castle")] }],
    });
    const ctx = { store: s, today: "2026-11-01", proposal: null } as unknown as ToolContext;
    await runTool("plan_days", { dates: [{ date: "2026-11-20", city_id: "osaka-city" }] }, ctx);
    await runTool("plan_days", { dates: [{ date: "2026-11-21" }] }, ctx);
    expect(ctx.proposal!.days.find((d) => d.date === "2026-11-21")!.after.map((i) => i.placeId)).toContain("hmj-castle");
  });

  it("a day planned in the turn and then re-planned stays as full", async () => {
    const s = new MemoryStore({
      trip: { startDate: "2027-02-14", endDate: "2027-02-19" }, prefs: { pace: "packed", crowdTolerance: 0.6 },
      cities: [{ cityId: "kyoto-city", nights: 4 }, { cityId: "osaka-city", nights: 1 }], days: [],
    });
    const ctx = { store: s, today: "2026-11-01", proposal: null } as unknown as ToolContext;
    const first = () => ctx.proposal!.days.find((d) => d.date === "2027-02-14")!.after.length;
    await runTool("plan_days", {}, ctx);
    const planned = first();
    await runTool("replan_day", { date: "2027-02-14", ops: [{ op: "start_at", time: "09:00" }] }, ctx);
    expect(first()).toBeGreaterThanOrEqual(planned - 1);
  });

  it("a date given twice is planned once, in the city given last", async () => {
    const ctx = setup();
    const r = JSON.parse((await runTool("plan_days", { dates: [{ date: "2026-11-21" }, { date: "2026-11-20" }, { date: "2026-11-21", city_id: "osaka-city" }] }, ctx)).result);
    expect(r.days).toHaveLength(2);
    expect(ctx.proposal!.days.map((d) => [d.date, d.cityId])).toEqual([["2026-11-20", "kyoto-city"], ["2026-11-21", "osaka-city"]]);
    expect(ctx.proposal!.summary).toContain("2 days");
  });
});
