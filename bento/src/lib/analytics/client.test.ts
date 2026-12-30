/** What Bento tells PostHog, and in what order, when the answer changes. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const calls: [string, unknown?][] = [];
// Any method, recorded. Not `then`, or awaiting it would never end.
const posthog = new Proxy({}, { get: (_, name: string) => name === "then" ? undefined : (arg: unknown) => { calls.push([name, name === "set_config" ? arg : undefined]); } });
vi.mock("posthog-js", () => ({ default: posthog }));

const store = { removeItem: () => {} };
const reload = vi.fn();
const names = () => calls.map(([n]) => n);
const configs = () => calls.filter(([n]) => n === "set_config").map(([, c]) => c);

beforeEach(() => {
  calls.length = 0;
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "phc_test");
  vi.stubGlobal("window", { localStorage: store, sessionStorage: store, location: { reload }, addEventListener: () => {} });
  vi.stubGlobal("document", { cookie: "" });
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
    expect(configs()).toEqual([{ disable_persistence: true, advanced_disable_flags: true }]);
    expect(names().indexOf("set_config")).toBeLessThan(names().indexOf("reset"));
    expect(reload).toHaveBeenCalled();
  });

  it("turns them on again when the answer is yes again on the same page", async () => {
    const client = await import("./client");
    await yes(client, 1);
    client.stop();
    await yes(client, 2);
    expect(configs().at(-1)).toEqual({ disable_persistence: false, advanced_disable_flags: false });
    expect(names().lastIndexOf("set_config")).toBeLessThan(names().lastIndexOf("opt_in_capturing"));
  });
});
