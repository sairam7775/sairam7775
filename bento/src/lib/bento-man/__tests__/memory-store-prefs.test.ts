import { afterEach, describe, expect, it } from "vitest";
import { MemoryStore } from "../store.memory";
import { DEFAULT_PREFS } from "../store";

const pristine = structuredClone(DEFAULT_PREFS);

// In SupabaseStore the stored answers are a database row: nothing a caller
// does to a returned list can change them or reach another request's store.
// The memory store keeps its answers in memory, so it must copy them.
describe("memory store preferences are never shared", () => {
  afterEach(() => {
    // Undo any leak so one failure doesn't spread to other tests.
    Object.assign(DEFAULT_PREFS, structuredClone(pristine));
  });

  it("keeps the defaults untouched when a store's own lists change", () => {
    const store = new MemoryStore();
    store.prefs.excludes.push("beaches");
    store.prefs.interestTags.push("shrines");
    expect(DEFAULT_PREFS).toEqual(pristine);
    expect(new MemoryStore().prefs.excludes).toEqual([]);
  });

  it("returns copies from state(), not the stored lists", async () => {
    const store = new MemoryStore({ prefs: { excludes: ["hiking"] } });
    (await store.state()).prefs.excludes.push("beaches");
    expect(store.prefs.excludes).toEqual(["hiking"]);
  });

  it("returns copies from savePreferences, and keeps none of the caller's lists", async () => {
    const store = new MemoryStore();
    const mine = ["hiking"];
    const saved = await store.savePreferences({ excludes: mine });
    saved.excludes.push("beaches");
    mine.push("nightlife");
    expect(store.prefs.excludes).toEqual(["hiking"]);
  });

  it("keeps none of the setup's lists", () => {
    const setup = { prefs: { mobility: ["no-stairs"] } };
    const store = new MemoryStore(setup);
    setup.prefs.mobility.push("wheelchair");
    expect(store.prefs.mobility).toEqual(["no-stairs"]);
  });
});

describe("set_preferences does what its description says", () => {
  it("keeps a field left out, and replaces a list that is sent (so the saved items must be sent with new ones)", async () => {
    const { MemoryStore: Store } = await import("../store.memory");
    const { runTool: run, TOOLS: tools } = await import("../tools");
    const store = new Store({ prefs: { interestTags: ["shrines", "history"] } });
    const ctx = { store, today: "2026-11-01", proposal: null } as never;
    await run("set_preferences", { pace: "relaxed" }, ctx);
    expect((await store.state()).prefs.interestTags).toEqual(["shrines", "history"]);
    await run("set_preferences", { interest_tags: ["food"] }, ctx);
    expect((await store.state()).prefs.interestTags).toEqual(["food"]);
    const description = tools.find((t: { name: string }) => t.name === "set_preferences")!.description;
    expect(description).toMatch(/leave out keeps its saved value/);
    expect(description).toMatch(/replaces the saved list/);
    expect(description).not.toMatch(/later calls merge/);
  });
});
