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
