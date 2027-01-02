/** The emergency switch in the proxy: what each level answers, before any
 *  call to Supabase. */
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { proxy } from "@/proxy";
import { copy } from "@/copy";

const calls = vi.hoisted(() => ({ getUser: 0, user: null as { id: string } | null }));
vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({
    auth: { getUser: async () => { calls.getUser++; return { data: { user: calls.user } }; } },
    from: () => { const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: { adult_confirmed_at: "2026-01-01" }, error: null }) }; return q; },
  }),
}));

const go = (path: string, init?: { method?: string; headers?: Record<string, string> }) =>
  proxy(new NextRequest(`https://bento.example${path}`, init));

beforeEach(() => {
  calls.getUser = 0;
  calls.user = null;
});
afterEach(() => vi.unstubAllEnvs());

function expectMaintenanceHeaders(res: Response, level: string) {
  expect(res.status).toBe(503);
  expect(res.headers.get("retry-after")).toMatch(/^\d+$/);
  expect(res.headers.get("cache-control")).toContain("no-store");
  expect(res.headers.get("cdn-cache-control")).toBe("no-store");
  expect(res.headers.get("x-robots-tag")).toContain("noindex");
  expect(res.headers.get("x-bento-maintenance")).toBe(level);
}

describe("with no switch set", () => {
  it("answers as before: signed-in areas ask who you are", async () => {
    const res = await go("/trips");
    expect(res.status).toBe(307);
    expect(res.headers.get("x-bento-maintenance")).toBeNull();
    expect(calls.getUser).toBe(1);
  });
  it("lets writing API calls through to their routes", async () => {
    const res = await go("/api/chat", { method: "POST" });
    expect(res.headers.get("x-middleware-next")).toBe("1");
  });
});

describe("BENTO_MAINTENANCE=down", () => {
  beforeEach(() => vi.stubEnv("BENTO_MAINTENANCE", "down"));

  it("answers a trip page with the maintenance page, without asking Supabase", async () => {
    const res = await go("/trips/00000000-0000-4000-8000-000000000001");
    expectMaintenanceHeaders(res, "down");
    expect(res.headers.get("content-type")).toContain("text/html");
    expect(res.headers.get("content-security-policy")).toContain("default-src 'none'");
    const html = await res.text();
    expect(html).toContain(copy.maintenance.downTitle);
    expect(html).toContain('<meta name="robots" content="noindex, nofollow">');
    expect(html).not.toContain("<script");
    expect(calls.getUser).toBe(0);
  });

  it("answers every page that needs the database", async () => {
    for (const p of ["/trips", "/trips/plan", "/settings", "/settings/delete", "/admin", "/shared/abc", "/auth/age", "/auth/confirm", "/auth/callback?code=x", "/trips/x/print"]) {
      const res = await go(p);
      expect(res.status, p).toBe(503);
    }
    expect(calls.getUser).toBe(0);
  });

  it("answers API routes, crons included, with JSON", async () => {
    for (const [p, method] of [["/api/chat", "POST"], ["/api/parse-booking", "POST"], ["/api/transit?from=a&to=b", "GET"], ["/api/cron/trip-reminders", "GET"], ["/api/cron/analytics-deletions", "GET"]] as const) {
      const res = await go(p, { method });
      expectMaintenanceHeaders(res, "down");
      expect(res.headers.get("content-type"), p).toContain("application/json");
      const body = await res.json();
      expect(body.error, p).toBe("maintenance");
      expect(body.level).toBe("down");
      expect(typeof body.message).toBe("string");
    }
    expect(calls.getUser).toBe(0);
  });

  it("says the chat's own line to the chat", async () => {
    const body = await (await go("/api/chat", { method: "POST" })).json();
    expect(body.message).toBe(copy.maintenance.chatPausedDown);
  });

  it("still serves the home page, the guides, the policy pages and the sign-in pages, without asking Supabase", async () => {
    for (const p of ["/", "/guides", "/guides/luggage", "/privacy", "/terms", "/cookies", "/about", "/sign-in", "/sign-up", "/forgot-password", "/reminders/stop?t=x"]) {
      const res = await go(p);
      expect(res.headers.get("x-middleware-next"), p).toBe("1");
    }
    expect(calls.getUser).toBe(0);
  });

  it("lets the health check answer for itself, without asking Supabase", async () => {
    expect((await go("/api/health")).headers.get("x-middleware-next")).toBe("1");
    expect(calls.getUser).toBe(0);
  });

  it("doesn't take a look-alike address for a guide", async () => {
    expect((await go("/guidesx")).status).toBe(503);
  });

  it("lets a server action through to its own guard, without asking Supabase", async () => {
    const res = await go("/trips/x", { method: "POST", headers: { "next-action": "abc" } });
    expect(res.headers.get("x-middleware-next")).toBe("1");
    expect(calls.getUser).toBe(0);
  });

  it("never lets a GET or HEAD past for carrying the server-action header, whoever is signed in", async () => {
    calls.user = { id: "00000000-0000-4000-8000-0000000000aa" };
    for (const p of ["/trips/00000000-0000-4000-8000-000000000001", "/trips/00000000-0000-4000-8000-000000000001/vault", "/trips/x/print", "/shared/abc", "/settings", "/settings/delete", "/admin", "/trips"]) {
      for (const method of ["GET", "HEAD"]) {
        const res = await go(p, { method, headers: { "next-action": "x", cookie: "bento_adult=00000000-0000-4000-8000-0000000000aa" } });
        expect(res.status, `${method} ${p}`).toBe(503);
      }
    }
    expect(calls.getUser).toBe(0);
  });

  it("gives no way past for Next.js's own navigation headers or parameters", async () => {
    for (const headers of <Record<string, string>[]>[{ rsc: "1" }, { "next-router-prefetch": "1" }, { "next-router-state-tree": "%5B%22%22%5D" }, { "next-router-segment-prefetch": "/_tree" }, { "next-url": "/" }, { purpose: "prefetch" }]) {
      expect((await go("/trips/x", { headers })).status, JSON.stringify(headers)).toBe(503);
    }
    expect((await go("/trips/x?_rsc=abc")).status).toBe(503);
    // A form posted without script (no header, the action's id in the body) is a plain POST.
    expect((await go("/trips/x", { method: "POST" })).status).toBe(503);
  });

  it("escapes the note and the time back, and shows them", async () => {
    vi.stubEnv("BENTO_MAINTENANCE_NOTE", "<script>alert(1)</script> the database");
    vi.stubEnv("BENTO_MAINTENANCE_UNTIL", "about 15:00 <i>Japan</i>");
    const html = await (await go("/trips")).text();
    expect(html).not.toContain("<script>alert");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt; the database");
    expect(html).toContain("about 15:00 &lt;i&gt;Japan&lt;/i&gt;");
  });

  it("follows the traveller's chosen theme", async () => {
    const res = await go("/trips", { headers: { cookie: "bento_theme=dark" } });
    expect(await res.text()).toContain('<html lang="en" data-theme="dark">');
  });

  it("answers HEAD without a body", async () => {
    const res = await go("/trips", { method: "HEAD" });
    expect(res.status).toBe(503);
    expect(await res.text()).toBe("");
  });

  it("keeps the stricter script policy on pages it still serves", async () => {
    vi.stubEnv("BENTO_CSP_STRICT", "enforce");
    const res = await go("/");
    expect(res.headers.get("content-security-policy")).toContain("'nonce-");
  });
});

describe("BENTO_MAINTENANCE=readonly", () => {
  beforeEach(() => vi.stubEnv("BENTO_MAINTENANCE", "readonly"));

  it("refuses API calls that write, with JSON", async () => {
    for (const [p, method] of [["/api/chat", "POST"], ["/api/parse-booking", "POST"], ["/api/chat", "PUT"], ["/api/anything-new", "DELETE"]] as const) {
      const res = await go(p, { method });
      expectMaintenanceHeaders(res, "readonly");
      expect((await res.json()).error, p).toBe("maintenance");
    }
  });

  it("lets reading API calls, the policy reports and the reminder stop link through", async () => {
    for (const [p, method] of [["/api/transit?from=a&to=b", "GET"], ["/api/csp-report", "POST"], ["/api/reminders/stop", "POST"], ["/api/cron/trip-reminders", "GET"]] as const) {
      const res = await go(p, { method });
      expect(res.status, p).not.toBe(503);
    }
  });

  it("still keeps signed-out visitors out of the signed-in areas, and serves pages to the signed in", async () => {
    expect((await go("/trips/x")).status).toBe(307);
    calls.user = { id: "00000000-0000-4000-8000-0000000000aa" };
    const res = await go("/trips/x", { headers: { cookie: "bento_adult=00000000-0000-4000-8000-0000000000aa" } });
    expect(res.headers.get("x-middleware-next")).toBe("1");
  });

  it("lets server actions through to their guard", async () => {
    const res = await go("/trips/x", { method: "POST", headers: { "next-action": "abc" } });
    expect(res.status).not.toBe(503);
  });

  it("says the chat's read-only line to the chat", async () => {
    expect((await (await go("/api/chat", { method: "POST" })).json()).message).toBe(copy.maintenance.chatPausedReadonly);
  });
});
