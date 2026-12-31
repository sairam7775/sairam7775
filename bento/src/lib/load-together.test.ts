import { describe, expect, it } from "vitest";
import { loadTogether } from "./load-together";

/** A load per key that waits until the test lets it go. */
function gated() {
  const started: string[] = [];
  const gates = new Map<string, { resolve: (v: string) => void; reject: (e: Error) => void }>();
  const load = (key: string) => new Promise<string>((resolve, reject) => {
    started.push(key);
    gates.set(key, { resolve, reject });
  });
  return { started, load, open: (key: string) => gates.get(key)!.resolve(`places of ${key}`), fail: (key: string, e: Error) => gates.get(key)!.reject(e) };
}
const settle = () => new Promise((r) => setTimeout(r, 0));

describe("loadTogether", () => {
  it("keeps the order asked for, whatever order the loads finish in", async () => {
    const g = gated();
    const all = loadTogether(["kyoto", "osaka", "nara"], g.load);
    await settle();
    g.open("nara");
    g.open("osaka");
    g.open("kyoto");
    expect(await all).toEqual(["places of kyoto", "places of osaka", "places of nara"]);
  });

  it("a slow first city doesn't hold the others back", async () => {
    const g = gated();
    const all = loadTogether(["kyoto", "osaka", "nara"], g.load);
    await settle();
    expect(g.started).toEqual(["kyoto", "osaka", "nara"]);
    g.open("osaka");
    g.open("nara");
    g.open("kyoto");
    await all;
  });

  it("starts no more than the limit at once, and the next as one finishes", async () => {
    const g = gated();
    const all = loadTogether(["a", "b", "c", "d"], g.load, 2);
    await settle();
    expect(g.started).toEqual(["a", "b"]);
    g.open("b");
    await settle();
    expect(g.started).toEqual(["a", "b", "c"]);
    for (const k of ["a", "c"]) g.open(k);
    await settle();
    g.open("d");
    expect(await all).toHaveLength(4);
  });

  it("fails with the first failing city in the order asked, as loading one at a time did", async () => {
    const g = gated();
    const all = loadTogether(["kyoto", "osaka", "nara"], g.load);
    await settle();
    g.fail("nara", new Error("nara failed"));
    g.fail("osaka", new Error("osaka failed"));
    g.open("kyoto");
    await expect(all).rejects.toThrow("osaka failed");
  });

  it("starts no new load once one has failed: only those already started finish", async () => {
    const g = gated();
    const all = loadTogether(["a", "b", "c", "d"], g.load, 2);
    await settle();
    g.fail("b", new Error("b failed"));
    await settle();
    expect(g.started).toEqual(["a", "b"]);
    g.open("a");
    await expect(all).rejects.toThrow("b failed");
    await settle();
    expect(g.started).toEqual(["a", "b"]);
  });

  it("an empty list loads nothing", async () => {
    expect(await loadTogether([], async () => { throw new Error("never"); })).toEqual([]);
  });
});
