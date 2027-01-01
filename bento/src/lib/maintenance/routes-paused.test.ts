/** Every route handler under the emergency switch, found by listing
 *  src/app, run for real: a guarded one answers 503 JSON at once and
 *  touches nothing (every client here counts when it is made). A handler
 *  that called the guard and ignored its answer would fail here. */
import { readdirSync, statSync } from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/copy";
import { ROUTES_DOWN_ONLY, ROUTES_WITHOUT_GUARD } from "./guard-lists";

const touched = vi.hoisted(() => ({ n: 0 }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => { touched.n++; throw new Error("touched: database"); } }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => { touched.n++; throw new Error("touched: database (service role)"); } }));

const SRC = path.resolve(__dirname, "../..");
function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : name === "route.ts" ? [full] : [];
  });
}
const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;

async function handlers() {
  const out: { key: string; url: string; method: string; fn: (req: NextRequest, ctx: unknown) => Promise<Response> }[] = [];
  for (const f of walk(path.join(SRC, "app"))) {
    const rel = path.relative(SRC, f);
    const url = "https://bento.example/" + path.relative(path.join(SRC, "app"), path.dirname(f)).replace(/\([^)]*\)\/?/g, "").replace(/\[[^\]]+\]/g, "x");
    const mod = (await import(f)) as Record<string, unknown>;
    for (const m of METHODS) if (typeof mod[m] === "function") out.push({ key: `${rel} ${m}`, url, method: m, fn: mod[m] as never });
  }
  return out;
}

const call = (h: Awaited<ReturnType<typeof handlers>>[number], url = h.url, body?: FormData) =>
  h.fn(new NextRequest(url, { method: h.method, headers: { authorization: "Bearer s3cret" }, body: h.method === "GET" ? undefined : (body ?? "{}") }), { params: Promise.resolve({}) });

beforeEach(() => {
  touched.n = 0;
  vi.stubEnv("CRON_SECRET", "s3cret");
  vi.stubEnv("BENTO_TRIP_REMINDERS", "on");
  vi.stubEnv("BENTO_RESEND_API_KEY", "re_test");
  vi.stubEnv("POSTHOG_PERSONAL_API_KEY", "k");
  vi.stubEnv("POSTHOG_PROJECT_ID", "1");
});
afterEach(() => vi.unstubAllEnvs());

describe("every route handler", () => {
  it("is found", async () => {
    expect((await handlers()).length).toBeGreaterThan(6);
  });

  for (const level of ["readonly", "down"] as const) {
    it(`answers 503 JSON and touches nothing while ${level}, unless it is listed`, async () => {
      vi.stubEnv("BENTO_MAINTENANCE", level);
      const wrong: string[] = [];
      for (const h of await handlers()) {
        if (ROUTES_WITHOUT_GUARD[h.key]) continue;
        if (ROUTES_DOWN_ONLY.has(h.key) && level === "readonly") continue;
        touched.n = 0;
        const res = await call(h).catch((e: Error) => new Response(e.message, { status: 599 }));
        const body = res.headers.get("content-type")?.includes("json") ? await res.json() : null;
        const refused = ROUTES_DOWN_ONLY.has(h.key) ? res.status === 303 || res.status === 503 : res.status === 503 && body?.error === "maintenance" && body?.level === level;
        if (!refused || touched.n) wrong.push(`${h.key}: ${res.status} ${JSON.stringify(body)}${touched.n ? " (touched the database)" : ""}`);
      }
      expect(wrong).toEqual([]);
    });
  }

  it("goes on to its work with no switch set (here, a client that throws)", async () => {
    const wrong: string[] = [];
    for (const h of await handlers()) {
      if (ROUTES_WITHOUT_GUARD[h.key]) continue;
      touched.n = 0;
      const res = await call(h).catch(() => null);
      if (res?.headers.get("x-bento-maintenance")) wrong.push(`${h.key}: refused with no switch set`);
    }
    expect(wrong).toEqual([]);
  });
});

describe("the routes' own answers", () => {
  it("the crons still turn away a caller without the secret first", async () => {
    vi.stubEnv("BENTO_MAINTENANCE", "down");
    const { GET } = await import("@/app/api/cron/trip-reminders/route");
    expect((await GET(new Request("https://bento.example/api/cron/trip-reminders"))).status).toBe(401);
  });

  it("the chat says its own line for each level", async () => {
    const { POST } = await import("@/app/api/chat/route");
    for (const [level, message] of [["readonly", copy.maintenance.chatPausedReadonly], ["down", copy.maintenance.chatPausedDown]] as const) {
      vi.stubEnv("BENTO_MAINTENANCE", level);
      const res = await POST(new NextRequest("https://bento.example/api/chat", { method: "POST", body: "{}" }));
      expect(await res.json()).toEqual({ error: "maintenance", level, message });
    }
  });

  describe("the reminder stop link", () => {
    const stop = async (url: string, form: FormData) => (await import("@/app/api/reminders/stop/route")).POST(new Request(url, { method: "POST", body: form }));
    const button = () => { const f = new FormData(); f.set("t", "token"); return f; };
    const oneClick = () => { const f = new FormData(); f.set("List-Unsubscribe", "One-Click"); return f; };

    it("works while read-only: it withdraws consent (here the token is bad, so it says so, not 'paused')", async () => {
      vi.stubEnv("BENTO_MAINTENANCE", "readonly");
      const res = await stop("https://bento.example/api/reminders/stop", button());
      expect(new URL(res.headers.get("location")!).search).toBe("?state=bad");
    });
    it("while down, the button goes back to its page, which says to come back later", async () => {
      vi.stubEnv("BENTO_MAINTENANCE", "down");
      const res = await stop("https://bento.example/api/reminders/stop", button());
      expect(res.status).toBe(303);
      expect(new URL(res.headers.get("location")!).search).toBe("?state=paused");
    });
    it("while down, a mail app's one-click unsubscribe is told to try later", async () => {
      vi.stubEnv("BENTO_MAINTENANCE", "down");
      const res = await stop("https://bento.example/api/reminders/stop?t=token", oneClick());
      expect(res.status).toBe(503);
      expect(res.headers.get("retry-after")).toMatch(/^\d+$/);
    });
  });
});
