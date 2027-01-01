/** GET /api/health: whether the database answers, for an uptime check. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";
import { HEALTH_CACHE_MS, HEALTH_TIMEOUT_MS, forgetHealth } from "@/lib/health";

const fetchMock = vi.fn<typeof fetch>();
const json = (body: string, status = 200, type = "application/json; charset=utf-8") =>
  new Response(body, { status, headers: { "content-type": type } });

const read = async () => {
  const res = await GET();
  return { status: res.status, body: await res.json(), cache: res.headers.get("cache-control") };
};
const UP = { status: 200, body: { ok: true }, cache: "no-store, max-age=0" };
const NOT_UP = { status: 503, body: { ok: false }, cache: "no-store, max-age=0" };

beforeEach(() => {
  forgetHealth();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:9");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("GET /api/health", () => {
  it("is 200 {ok:true} when the database answers the read with JSON null, never cached by anyone", async () => {
    fetchMock.mockResolvedValue(json("null"));
    expect(await read()).toEqual(UP);
    // One cheap read, as the anonymous role, with a token no share has.
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("http://127.0.0.1:9/rest/v1/rpc/shared_trip");
    expect(JSON.parse(String(init?.body))).toEqual({ p_token: "0".repeat(32) });
    expect(new Headers(init?.headers).get("apikey")).toBe("anon");
  });

  it("is 503 when the answer is 200 with an empty body", async () => {
    fetchMock.mockResolvedValue(json(""));
    expect(await read()).toEqual(NOT_UP);
  });

  it("is 503 when the answer is 200 with an error-shaped body", async () => {
    fetchMock.mockResolvedValue(json('{"code":"PGRST202","message":"Could not find the function"}'));
    expect(await read()).toEqual(NOT_UP);
  });

  it("is 503 when the answer isn't JSON", async () => {
    fetchMock.mockResolvedValue(json("null", 200, "text/html"));
    expect(await read()).toEqual(NOT_UP);
  });

  it("is 503 {ok:false} when the database refuses, with nothing about why", async () => {
    fetchMock.mockResolvedValue(json('{"message":"relation does not exist","code":"42P01"}', 400));
    expect(await read()).toEqual(NOT_UP);
  });

  it("is 503 when the restriction over the size quota answers 402", async () => {
    fetchMock.mockResolvedValue(json('{"message":"exceeded"}', 402));
    expect(await read()).toEqual(NOT_UP);
  });

  it("is 503 {ok:false} when the call throws", async () => {
    fetchMock.mockRejectedValue(new Error("fetch failed: ECONNREFUSED 10.0.0.1"));
    expect(await read()).toEqual(NOT_UP);
  });

  it("is 503 {ok:false} after about two seconds when the database doesn't answer", async () => {
    vi.useFakeTimers();
    fetchMock.mockReturnValue(new Promise(() => {}));
    const pending = read();
    await vi.advanceTimersByTimeAsync(HEALTH_TIMEOUT_MS);
    expect(await pending).toEqual(NOT_UP);
    expect(HEALTH_TIMEOUT_MS).toBeLessThanOrEqual(2_000);
  });

  it("asks the database at most once every few seconds, however often it is called", async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation(async () => json("null"));
    for (let i = 0; i < 20; i++) await read();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(HEALTH_CACHE_MS + 1);
    await read();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(HEALTH_CACHE_MS).toBeLessThanOrEqual(10_000);
  });

  it("answers 503 {ok:false, maintenance:true} while down, without touching the database", async () => {
    vi.stubEnv("BENTO_MAINTENANCE", "down");
    expect(await read()).toEqual({ status: 503, body: { ok: false, maintenance: true }, cache: "no-store, max-age=0" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("answers as usual while read-only", async () => {
    vi.stubEnv("BENTO_MAINTENANCE", "readonly");
    fetchMock.mockResolvedValue(json("null"));
    expect((await read()).body).toEqual({ ok: true });
  });
});
