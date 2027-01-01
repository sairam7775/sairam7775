/** A later replan_day for a day the turn has already proposed starts from
 *  that proposed day: what the earlier call added or pinned stays, what it
 *  removed stays out, and the result says what this call takes away from
 *  the earlier proposal. One call with several operations is unchanged. */
import { describe, expect, it } from "vitest";
import { SCENARIOS } from "../evals/scenarios";
import { MemoryStore } from "../store.memory";
import { replanDay, runTool, type ToolContext } from "../tools";
import type { Proposal } from "../diff";

const DATE = "2026-11-22";
const setup = SCENARIOS.find((x) => x.id === "days-plan")!.setup;
const fresh = () => ({ store: new MemoryStore(setup), today: "2026-11-01", proposal: null as Proposal | null }) as ToolContext & { proposal: Proposal | null };
const day = (ctx: { proposal: Proposal | null }) => ctx.proposal!.days.find((d) => d.date === DATE)!;
const ids = (ctx: { proposal: Proposal | null }) => day(ctx).after.map((i) => i.placeId);
const replan = (ctx: ToolContext, ops: unknown[]) => runTool("replan_day", { date: DATE, ops }, ctx);

describe("replan_day twice on one day in a turn", () => {
  it("add then add: both stay", async () => {
    const ctx = fresh();
    await runTool("plan_days", {}, ctx);
    await replan(ctx, [{ op: "add", place_id: "kyt-ginkakuji" }]);
    const second = JSON.parse((await replan(ctx, [{ op: "add", place_id: "kyt-ryoanji" }])).result);
    expect(ids(ctx)).toEqual(expect.arrayContaining(["kyt-ginkakuji", "kyt-ryoanji"]));
    // The planner may move an unpinned stop out to make room: it's said, and
    // never the place the first call added.
    expect(second.dropped_from_earlier_proposal ?? []).not.toContain("Ginkaku-ji");
  });

  it("pin then add: the pin and its time stay", async () => {
    const ctx = fresh();
    await runTool("plan_days", {}, ctx);
    await replan(ctx, [{ op: "pin", place_id: "kyt-ginkakuji", time: "10:00" }]);
    await replan(ctx, [{ op: "add", place_id: "kyt-ryoanji" }]);
    const gin = day(ctx).after.find((i) => i.placeId === "kyt-ginkakuji")!;
    expect(gin.locked).toBe(true);
    expect(gin.startMin).toBe(600);
    expect(ids(ctx)).toContain("kyt-ryoanji");
  });

  it("add then remove: gone again, and what the first call removed stays out", async () => {
    const ctx = fresh();
    await runTool("plan_days", {}, ctx);
    const planned = ids(ctx);
    await replan(ctx, [{ op: "add", place_id: "kyt-ginkakuji" }, { op: "remove", place_id: planned[0] }]);
    await replan(ctx, [{ op: "remove", place_id: "kyt-ginkakuji" }]);
    expect(ids(ctx)).not.toContain("kyt-ginkakuji");
    expect(ids(ctx)).not.toContain(planned[0]);
  });

  it("says what a later call takes away from the earlier proposal", async () => {
    const ctx = fresh();
    await runTool("plan_days", {}, ctx);
    await replan(ctx, [{ op: "add", place_id: "kyt-ginkakuji" }]);
    const second = JSON.parse((await replan(ctx, [{ op: "remove", place_id: "kyt-ginkakuji" }])).result);
    expect(second.dropped_from_earlier_proposal).toEqual(["Ginkaku-ji"]);
  });

  it("one call with both adds keeps both, and a day the turn hasn't proposed plans from the saved day as before", async () => {
    const a = fresh();
    await runTool("plan_days", {}, a);
    await replan(a, [{ op: "add", place_id: "kyt-ginkakuji" }, { op: "add", place_id: "kyt-ryoanji" }]);
    expect(ids(a)).toEqual(expect.arrayContaining(["kyt-ginkakuji", "kyt-ryoanji"]));
    // With no earlier proposal of this day, other days in the turn change nothing.
    const store = new MemoryStore(setup);
    const ops = [{ op: "add" as const, place_id: "kyt-ginkakuji" }];
    const bare = await replanDay(store, DATE, ops, [], "2026-11-01");
    const other = await replanDay(store, DATE, ops, [{ date: "2026-11-23", cityId: "kyoto-city", after: [{ placeId: "kyt-kiyomizu" }] }], "2026-11-01");
    expect("diff" in bare && bare.diff.after.map((i) => i.placeId)).toContain("kyt-ginkakuji");
    expect("diff" in bare && "droppedFromEarlier" in bare).toBe(false);
    expect("diff" in other && other.diff.after.map((i) => i.placeId).includes("kyt-kiyomizu")).toBe(false);
  });
});

describe("replan_day twice on a SAVED day: still measured against the saved day", () => {
  const row = { locked: false, reason: "", reasonTerms: [], arriveMode: null, arriveMinutes: null, arriveDetail: null };
  const saved = { date: DATE, cityId: "kyoto-city", items: [
    { ...row, placeId: "kyt-toji", name: "To-ji", sortOrder: 0, startMin: 540, durationMin: 60 },
    { ...row, placeId: "kyt-nishi-honganji", name: "Nishi Hongan-ji", sortOrder: 1, startMin: 630, durationMin: 60 },
  ] };
  const savedSetup = { ...setup, days: [saved] };

  it("keeps the saved day as the base, and flags and drops against it, after two calls", async () => {
    const ctx = { store: new MemoryStore(savedSetup), today: "2026-11-01", proposal: null as Proposal | null } as ToolContext & { proposal: Proposal | null };
    const expectedBase = (await replanDay(new MemoryStore(savedSetup), DATE, [], [], "2026-11-01") as { diff: { base?: unknown } }).diff.base;
    await replan(ctx, [{ op: "add", place_id: "kyt-ginkakuji" }, { op: "remove", place_id: "kyt-toji" }]);
    const second = JSON.parse((await replan(ctx, [{ op: "add", place_id: "kyt-ryoanji" }])).result);
    const d = day(ctx);
    // The base the accept's stale-day check compares with is the saved day.
    expect(d.base).toEqual(expectedBase);
    expect(d.base!.map((b) => b.placeId)).toEqual(["kyt-toji", "kyt-nishi-honganji"]);
    // The first call's add is still new against the saved day, not "kept".
    expect(d.after.find((i) => i.placeId === "kyt-ginkakuji")?.change).toBe("added");
    // To-ji, removed by the first call, is what the proposal drops from the saved day.
    expect(second.day.would_drop).toContain("To-ji");
    expect(d.removed.map((r) => r.placeId)).toContain("kyt-toji");
  });
});
