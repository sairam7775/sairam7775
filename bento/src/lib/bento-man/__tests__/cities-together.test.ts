/** A trip's cities load together: a slow first city doesn't hold the
 *  others back, the plan comes out the same, and a failing city fails the
 *  way it did when they loaded one at a time. */
import { describe, expect, it } from "vitest";
import { MemoryStore } from "../store.memory";
import { runTool, type ToolContext } from "../tools";
import type { TripStore } from "../store";

const nov = { startDate: "2026-11-20", endDate: "2026-11-29" };
const prefs = { pace: "standard" as const, interestTags: ["art", "nature"] as ("art" | "nature")[], energy: 0.4, crowdTolerance: 0.6, discovery: 0.5, excludes: [] };
const route = { trip: nov, prefs, cities: [{ cityId: "osaka-city", nights: 2 }, { cityId: "kyoto-city", nights: 5 }, { cityId: "hiroshima-city", nights: 2 }] };
const settle = () => new Promise((r) => setTimeout(r, 0));

/** The store, with `slow`'s places held until `release()`, and a failure
 *  for each city in `failing`. */
function held(store: MemoryStore, slow: string, failing: string[] = []) {
  const asked: string[] = [];
  let release = () => {};
  const gate = new Promise<void>((r) => { release = r; });
  const wrapped = new Proxy(store, {
    get(target, key) {
      if (key === "places") {
        return async (cityId: string) => {
          asked.push(cityId);
          if (cityId === slow) await gate;
          if (failing.includes(cityId)) throw new Error(`${cityId} failed to load`);
          return target.places(cityId);
        };
      }
      const v = Reflect.get(target, key, target);
      return typeof v === "function" ? v.bind(target) : v;
    },
  }) as TripStore;
  return { wrapped, asked, release: () => release() };
}

describe("plan_days loads the trip's cities together", () => {
  it("asks for every city before the first one has answered", async () => {
    const h = held(new MemoryStore(route), "osaka-city");
    const ctx: ToolContext = { store: h.wrapped, today: "2026-09-15", proposal: null };
    const run = runTool("plan_days", {}, ctx);
    await settle();
    expect(h.asked).toEqual(["osaka-city", "kyoto-city", "hiroshima-city"]);
    h.release();
    expect((await run).isError ?? false).toBe(false);
  });

  it("plans the same days, in the same order, as when nothing was slow", async () => {
    const plain: ToolContext = { store: new MemoryStore(route), today: "2026-09-15", proposal: null };
    const expected = await runTool("plan_days", {}, plain);
    const h = held(new MemoryStore(route), "osaka-city");
    const ctx: ToolContext = { store: h.wrapped, today: "2026-09-15", proposal: null };
    const run = runTool("plan_days", {}, ctx);
    await settle();
    h.release();
    expect(await run).toEqual(expected);
    expect(ctx.proposal).toEqual(plain.proposal);
  });

  it("a city that fails to load fails the tool as before, with the first failing city's error, and proposes nothing", async () => {
    const h = held(new MemoryStore(route), "osaka-city", ["kyoto-city", "hiroshima-city"]);
    const ctx: ToolContext = { store: h.wrapped, today: "2026-09-15", proposal: null };
    const run = runTool("plan_days", {}, ctx);
    await settle();
    h.release();
    await expect(run).rejects.toThrow("kyoto-city failed to load");
    expect(ctx.proposal).toBeNull();
  });
});

describe("suggest_route loads the ready-made trips' cities together", () => {
  const days5 = { trip: { startDate: "2026-11-20", endDate: "2026-11-24" }, prefs };

  it("asks for every city before the first one has answered, and offers the same", async () => {
    const expected = await runTool("suggest_route", {}, { store: new MemoryStore(days5), today: "2026-09-15", proposal: null });
    const h = held(new MemoryStore(days5), "osaka-city");
    const run = runTool("suggest_route", {}, { store: h.wrapped, today: "2026-09-15", proposal: null });
    await settle();
    expect(h.asked).toEqual(["osaka-city", "kyoto-city", "nara-city"]);
    h.release();
    expect(await run).toEqual(expected);
  });

  it("fails with the first failing city's error, as before", async () => {
    const h = held(new MemoryStore(days5), "osaka-city", ["nara-city", "kyoto-city"]);
    const run = runTool("suggest_route", {}, { store: h.wrapped, today: "2026-09-15", proposal: null });
    await settle();
    h.release();
    await expect(run).rejects.toThrow("kyoto-city failed to load");
  });
});
