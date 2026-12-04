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
