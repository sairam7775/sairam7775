/** GET /api/health: whether the database answers, for an uptime check. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ rpc: vi.fn(), made: 0 }));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => { db.made++; return { rpc: db.rpc }; },
}));

import { GET } from "./route";
import { HEALTH_CACHE_MS, HEALTH_TIMEOUT_MS, forgetHealth } from "@/lib/health";

const read = async () => {
  const res = await GET();
  return { status: res.status, body: await res.json(), cache: res.headers.get("cache-control") };
};

beforeEach(() => {
  forgetHealth();
  db.made = 0;
  db.rpc.mockReset();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:9");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("GET /api/health", () => {
  it("is 200 {ok:true} when the database answers, never cached by anyone", async () => {
    db.rpc.mockResolvedValue({ data: null, error: null });
    expect(await read()).toEqual({ status: 200, body: { ok: true }, cache: "no-store, max-age=0" });
    // One cheap read, as the anonymous role, with a token no share has.
    expect(db.rpc).toHaveBeenCalledWith("shared_trip", { p_token: "0".repeat(32) });
  });

  it("is 503 {ok:false} when the database refuses, with nothing about why", async () => {
    db.rpc.mockResolvedValue({ data: null, error: { message: "relation does not exist", code: "42P01" } });
    expect(await read()).toEqual({ status: 503, body: { ok: false }, cache: "no-store, max-age=0" });
  });

  it("is 503 {ok:false} when the call throws", async () => {
    db.rpc.mockRejectedValue(new Error("fetch failed: ECONNREFUSED 10.0.0.1"));
    expect(await read()).toEqual({ status: 503, body: { ok: false }, cache: "no-store, max-age=0" });
  });

  it("is 503 {ok:false} after about two seconds when the database doesn't answer", async () => {
    vi.useFakeTimers();
    db.rpc.mockReturnValue(new Promise(() => {}));
    const pending = read();
    await vi.advanceTimersByTimeAsync(HEALTH_TIMEOUT_MS);
    expect(await pending).toEqual({ status: 503, body: { ok: false }, cache: "no-store, max-age=0" });
    expect(HEALTH_TIMEOUT_MS).toBeLessThanOrEqual(2_000);
  });

  it("asks the database at most once every few seconds, however often it is called", async () => {
    vi.useFakeTimers();
    db.rpc.mockResolvedValue({ data: null, error: null });
    for (let i = 0; i < 20; i++) await read();
    expect(db.rpc).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(HEALTH_CACHE_MS + 1);
    await read();
    expect(db.rpc).toHaveBeenCalledTimes(2);
    expect(HEALTH_CACHE_MS).toBeLessThanOrEqual(10_000);
  });

  it("answers 503 {ok:false, maintenance:true} while down, without touching the database", async () => {
    vi.stubEnv("BENTO_MAINTENANCE", "down");
    expect(await read()).toEqual({ status: 503, body: { ok: false, maintenance: true }, cache: "no-store, max-age=0" });
    expect(db.made).toBe(0);
  });

  it("answers as usual while read-only", async () => {
    vi.stubEnv("BENTO_MAINTENANCE", "readonly");
    db.rpc.mockResolvedValue({ data: null, error: null });
    expect((await read()).body).toEqual({ ok: true });
  });
});
