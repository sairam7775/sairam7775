/** One date's travel, read the same way by everything that times a day:
 *  the swap sheet, the day box's measure (`tripMoves`) and Bento Man's
 *  re-plan (`movesFor` → `replanDay` / `plan_days`). A day trip a swap put
 *  on another city's date keeps its trains there and back, and a day spent
 *  where the traveller slept on a moving date keeps the evening move. */
import { describe, expect, it } from "vitest";
import { MemoryStore } from "../store.memory";
import { buildTripView, tripMoves } from "../trip-view";
import { movesFor, replanDay } from "../tools";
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
