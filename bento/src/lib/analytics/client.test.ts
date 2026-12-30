/** What Bento tells PostHog, and in what order, when the answer changes. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const calls: [string, unknown?][] = [];
// Any method or setting, recorded. Not `then`, or awaiting it would never end.
const posthog = new Proxy({}, { get: (_, name: string) => name === "then" ? undefined : (arg: unknown) => { calls.push([name, name === "set_config" ? arg : undefined]); }, set: (_, name: string, value) => { calls.push([name, value]); return true; } });
vi.mock("posthog-js", () => ({ default: posthog }));

const store = { removeItem: () => {} };
const reload = vi.fn();
/** What this tab told the others, and a word from another tab. */
const told: string[] = [];
let hear: (data: string) => void = () => {};
const names = () => calls.map(([n]) => n);
const configs = () => calls.filter(([n]) => n === "set_config").map(([, c]) => c);

beforeEach(() => {
  calls.length = 0;
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "phc_test");
  vi.stubGlobal("window", { BroadcastChannel: true, localStorage: store, sessionStorage: store, location: { reload }, addEventListener: () => {} });
  vi.stubGlobal("document", { cookie: "" });
  told.length = 0;
  vi.stubGlobal("BroadcastChannel", class {
    addEventListener(_: string, on: (e: { data: string }) => void) { hear = (data) => on({ data }); }
    postMessage(data: string) { told.push(data); }
  });
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

/** `start` runs once the SDK has been "downloaded". */
async function yes(client: typeof import("./client"), times: number) {
  client.start();
  await vi.waitFor(() => expect(names().filter((n) => n === "opt_in_capturing")).toHaveLength(times));
}

describe("changing the answer", () => {
  it("turns PostHog's own requests off before the reset that would send one", async () => {
    const client = await import("./client");
    await yes(client, 1);
    client.stop();
    expect(configs()).toEqual([
      { disable_persistence: true, advanced_disable_flags: true },
      // Else leaving the page sends what is still waiting.
      { request_batching: false },
    ]);
    expect(names().lastIndexOf("set_config")).toBeGreaterThan(names().indexOf("stopSessionRecording"));
    expect(names().indexOf("set_config")).toBeLessThan(names().indexOf("reset"));
    expect(reload).toHaveBeenCalled();
  });

  it("drops what is waiting, however long the reload takes, until the answer is yes again", async () => {
    // PostHog sends its queue every 3 seconds and retries later still. It
    // sends nothing at all while `__loaded` is false.
    const client = await import("./client");
    await yes(client, 1);
    client.stop();
    expect(calls.at(-1)).toEqual(["__loaded", false]);
    calls.length = 0;
    await yes(client, 1);
    expect(calls[0]).toEqual(["__loaded", true]);
  });

  it("doesn't start on this tab's old yes after another tab said no", async () => {
    // A shared plan, where nothing runs, then a link into Bento: the page
    // still holds the answer it was loaded with.
    const client = await import("./client");
    hear("stop");
    client.start();
    await new Promise((done) => setTimeout(done, 20));
    expect(calls).toEqual([]);
    // Someone says yes again here.
    client.start(true);
    await vi.waitFor(() => expect(names()).toContain("opt_in_capturing"));
  });

  it("turns them on again when the answer is yes again on the same page", async () => {
    const client = await import("./client");
    await yes(client, 1);
    client.stop();
    await yes(client, 2);
    expect(configs().at(-1)).toEqual({ disable_persistence: false, advanced_disable_flags: false, request_batching: true });
    expect(names().lastIndexOf("set_config")).toBeLessThan(names().lastIndexOf("opt_in_capturing"));
  });

  it("stops a tab that is still downloading PostHog when another tab says no", async () => {
    const client = await import("./client");
    client.start();
    hear("stop");
    await new Promise((done) => setTimeout(done, 20));
    expect(calls).toEqual([]);
    expect(reload).not.toHaveBeenCalled();
  });

  it("tells the other tabs even when PostHog never ran in this one", async () => {
    const client = await import("./client");
    client.stop(true);
    expect(told).toEqual(["stop"]);
    expect(reload).not.toHaveBeenCalled();
  });

  it("says nothing to them where nobody has answered", async () => {
    const client = await import("./client");
    client.stop();
    expect(told).toEqual([]);
  });
});
