/** The proxy asks Supabase who the visitor is (getUser, a network call) on
 *  every request it matches, so it must match the app's pages and routes and
 *  skip static files: the mascot animations, the manifest, icons. */
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { config, proxy } from "./proxy";
import { SIGNED_IN } from "@/lib/account/adult";

const visit = vi.hoisted(() => ({
  user: null as { id: string } | null,
  answer: { data: null as unknown, error: null as unknown },
  reads: 0,
  /** Cookies the session refresh sets during getUser(). */
  refreshed: [] as { name: string; value: string }[],
}));
vi.mock("@supabase/ssr", () => ({
  createServerClient: (_url: string, _key: string, opts: { cookies: { setAll(c: { name: string; value: string; options: object }[]): void } }) => ({
    auth: {
      getUser: async () => {
        if (visit.refreshed.length) opts.cookies.setAll(visit.refreshed.map((c) => ({ ...c, options: {} })));
        return { data: { user: visit.user } };
      },
    },
    from: () => {
      visit.reads++;
      const q = { select: () => q, eq: () => q, maybeSingle: async () => visit.answer };
      return q;
    },
  }),
}));

const matches = (url: string) => unstable_doesMiddlewareMatch({ config, url });

describe("a signed-out visit to a signed-in page", () => {
  const to = async (path: string) => {
    const at = (await proxy(new NextRequest(`https://bento.example${path}`))).headers.get("location");
    return at && new URL(at);
  };
  it("comes back to the same page after sign-in, its question mark and all", async () => {
    const at = await to("/trips/abc/vault?type=activity&date=2026-11-20");
    expect(at).toMatchObject({ pathname: "/sign-in" });
    expect([...(at as URL).searchParams]).toEqual([["next", "/trips/abc/vault?type=activity&date=2026-11-20"]]);
  });
  it("leaves public pages alone", async () => {
    expect(await to("/guides?x=1")).toBeNull();
  });
});

describe("a signed-in visit before the age question is answered", () => {
  const ME = "00000000-0000-4000-8000-0000000000aa";
  const go = async (path: string, cookie?: string) => {
    const req = new NextRequest(`https://bento.example${path}`, cookie ? { headers: { cookie } } : undefined);
    return proxy(req);
  };
  const at = (res: Response) => {
    const loc = res.headers.get("location");
    return loc ? new URL(loc) : null;
  };
  beforeEach(() => {
    visit.user = { id: ME };
    visit.reads = 0;
    visit.refreshed = [];
    visit.answer = { data: { adult_confirmed_at: null }, error: null };
  });

  it("is sent to the question from any signed-in page, deep links included, and comes back after", async () => {
    for (const path of ["/trips", "/trips/abc/vault?type=activity", "/trips/plan?tab=blank", "/settings/personal", "/admin/review"]) {
      const to = at(await go(path));
      expect(to, path).toMatchObject({ pathname: "/auth/age" });
      expect([...(to as URL).searchParams], path).toEqual([["next", path]]);
    }
  });

  it("keeps a session the check refreshed, on the way to the question", async () => {
    visit.refreshed = [{ name: "sb-x-auth-token", value: "fresh" }];
    const res = await go("/trips");
    expect(at(res)).toMatchObject({ pathname: "/auth/age" });
    expect(res.headers.get("set-cookie")).toContain("sb-x-auth-token=fresh");
  });

  it("is sent to the question from an address ending like a file, page or posted server action alike", async () => {
    for (const path of ["/trips/x.json", "/admin/places/x.txt", "/admin/cities/x.xml", "/settings/x.png"]) {
      expect(at(await go(path)), path).toMatchObject({ pathname: "/auth/age" });
    }
    const post = new NextRequest("https://bento.example/trips/x.json", { method: "POST", headers: { "next-action": "0123abcd", "content-type": "text/plain" }, body: "[]" });
    expect(at(await proxy(post))).toMatchObject({ pathname: "/auth/age" });
  });

  it("can still reach Delete account, and every public page", async () => {
    for (const path of ["/settings/delete", "/", "/guides", "/shared/abc", "/privacy", "/auth/age", "/api/chat"]) {
      expect(at(await go(path)), path).toBeNull();
    }
    expect(visit.reads).toBe(0);
  });

  it("passes once confirmed, and remembers it for this account on this browser", async () => {
    visit.answer = { data: { adult_confirmed_at: "2026-12-31T00:00:00Z" }, error: null };
    const res = await go("/trips");
    expect(at(res)).toBeNull();
    expect(res.headers.get("set-cookie")).toMatch(new RegExp(`bento_adult=${ME}.*HttpOnly`, "i"));
    // The next page doesn't ask the database again.
    visit.reads = 0;
    expect(at(await go("/trips", `bento_adult=${ME}`))).toBeNull();
    expect(visit.reads).toBe(0);
  });

  it("doesn't take another account's remembered answer", async () => {
    expect(at(await go("/trips", "bento_adult=00000000-0000-4000-8000-0000000000bb"))).toMatchObject({ pathname: "/auth/age" });
    expect(visit.reads).toBe(1);
  });

  it("isn't stopped while the database can't ask yet, or when the read fails (the AI routes check for themselves)", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    visit.answer = { data: null, error: { code: "42703", message: "column user_preferences.adult_confirmed_at does not exist" } };
    const notReady = await go("/trips");
    expect(at(notReady)).toBeNull();
    expect(notReady.headers.get("set-cookie") ?? "").not.toContain("bento_adult");
    visit.answer = { data: null, error: { code: "57014", message: "timeout" } };
    expect(at(await go("/trips"))).toBeNull();
    log.mockRestore();
  });
});

describe("proxy matcher", () => {
  it("names every signed-in area whole, so no address there is skipped for how it ends", () => {
    for (const area of SIGNED_IN) expect(config.matcher).toContain(`${area}/:path*`);
  });

  it.each([
    "/",
    "/trips",
    "/trips/0b7e4c1a-1111-4222-8333-944445555666",
    "/trips/plan",
    "/settings",
    "/settings/account",
    "/admin/review",
    "/sign-in",
    "/auth/callback",
    "/api/chat",
    "/api/transit",
    "/api/parse-booking",
    "/shared/0123456789abcdef0123456789abcdef",
    "/privacy",
    // The signed-in areas take any id, so an address there ending like a
    // file is still a page (or a posted server action), never a static file.
    "/trips/x.json",
    "/trips/x.txt",
    "/trips/abc/vault.xml",
    "/settings/x.png",
    "/admin/places/x.json",
    "/admin/cities/x.webmanifest",
    "/admin/review/x.ico",
  ])("runs for the app route %s", (url) => {
    expect(matches(url)).toBe(true);
  });

  it.each([
    "/mascot/full-hello.json",
    "/mascot/head-think.json",
    "/manifest.webmanifest",
    "/favicon.ico",
    "/icon.svg",
    "/apple-icon.png",
    "/opengraph-image.png",
    "/icons/icon-192.png",
    "/logo/bento-mark.svg",
    "/robots.txt",
    "/sitemap.xml",
    "/_next/static/chunks/main.js",
    "/_next/image?url=%2Ficons%2Ficon-192.png&w=64&q=75",
    "/ingest/e/",
  ])("skips the static file %s", (url) => {
    expect(matches(url)).toBe(false);
  });
});

describe("the stricter script policy switch (BENTO_CSP_STRICT)", () => {
  const page = async (path = "/guides") => proxy(new NextRequest(`https://bento.example${path}`));
  const nonceIn = (policy: string | null) => policy?.match(/'nonce-([A-Za-z0-9+/=]+)'/)?.[1] ?? null;
  beforeEach(() => {
    visit.user = null;
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("adds nothing when unset or off: today's policy comes from next.config alone", async () => {
    for (const value of [undefined, "off", "nonsense"]) {
      if (value === undefined) vi.stubEnv("BENTO_CSP_STRICT", undefined);
      else vi.stubEnv("BENTO_CSP_STRICT", value);
      const res = await page();
      expect(res.headers.get("content-security-policy"), String(value)).toBeNull();
      expect(res.headers.get("content-security-policy-report-only"), String(value)).toBeNull();
      expect(res.headers.get("x-middleware-request-content-security-policy"), String(value)).toBeNull();
    }
  });

  it("report-only: reports the stricter policy and hands its nonce to the page render", async () => {
    vi.stubEnv("BENTO_CSP_STRICT", "report-only");
    const res = await page();
    const reported = res.headers.get("content-security-policy-report-only");
    expect(reported).toContain("'strict-dynamic'");
    expect(res.headers.get("content-security-policy")).toBeNull();
    // Next.js reads the nonce from the request's policy header and puts it
    // on its own scripts.
    const toRender = res.headers.get("x-middleware-request-content-security-policy");
    expect(nonceIn(toRender)).toBe(nonceIn(reported));
    expect(nonceIn(reported)).not.toBeNull();
  });

  it("enforce: enforces it, with a new nonce on every request", async () => {
    vi.stubEnv("BENTO_CSP_STRICT", "enforce");
    const first = await page();
    const second = await page("/trips/plan");
    const policy = first.headers.get("content-security-policy");
    expect(policy).toContain("'strict-dynamic'");
    expect(policy?.split("; ").find((d) => d.startsWith("script-src "))).not.toContain("'unsafe-inline'");
    expect(nonceIn(first.headers.get("x-middleware-request-content-security-policy"))).toBe(nonceIn(policy));
    expect(nonceIn(second.headers.get("content-security-policy"))).not.toBe(nonceIn(policy));
  });

  it("replaces a policy header the visitor sent, so nobody chooses the nonce", async () => {
    for (const mode of ["report-only", "enforce"]) {
      vi.stubEnv("BENTO_CSP_STRICT", mode);
      const res = await proxy(new NextRequest("https://bento.example/guides", { headers: { "content-security-policy": "script-src 'nonce-chosen'" } }));
      expect(res.headers.get("x-middleware-request-content-security-policy"), mode).toMatch(/'nonce-(?!chosen)/);
    }
  });

  it("keeps the session cookies the check refreshed", async () => {
    vi.stubEnv("BENTO_CSP_STRICT", "enforce");
    visit.refreshed = [{ name: "sb-x-auth-token", value: "fresh" }];
    const res = await page();
    visit.refreshed = [];
    expect(res.headers.get("set-cookie")).toContain("sb-x-auth-token=fresh");
    expect(nonceIn(res.headers.get("content-security-policy"))).not.toBeNull();
    expect(nonceIn(res.headers.get("x-middleware-request-content-security-policy"))).toBe(nonceIn(res.headers.get("content-security-policy")));
  });
});
