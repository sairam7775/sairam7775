import { describe, expect, it } from "vitest";
import nextConfig from "../../../next.config";
import { buildCsp, makeNonce, parseCspMode, strictCspHeader } from "./csp";

describe("buildCsp", () => {
  it("includes the policy directives for Bento's local assets and forms", () => {
    const policy = buildCsp({
      supabaseUrl: "https://project.supabase.co",
      isDevelopment: false,
    });

    expect(policy).toContain("default-src 'self'");
    expect(policy).toContain("script-src 'self' 'unsafe-inline'");
    expect(policy).toContain("style-src 'self' 'unsafe-inline'");
    expect(policy).toContain("connect-src 'self' https://project.supabase.co");
    expect(policy).toContain("img-src 'self' data:");
    expect(policy).toContain("font-src 'self'");
    expect(policy).toContain("object-src 'none'");
    expect(policy).toContain("base-uri 'self'");
    expect(policy).toContain("frame-ancestors 'none'");
    // Google sign-in before hydration: a real form post, redirected to Supabase
    // auth and on to Google, and form-action covers each hop.
    expect(policy).toContain("form-action 'self' https://project.supabase.co https://accounts.google.com");
    expect(policy).toContain("report-uri /api/csp-report");
  });

  it("uses only the Supabase origin, with or without a trailing slash", () => {
    const withoutSlash = buildCsp({
      supabaseUrl: "https://project.supabase.co",
      isDevelopment: false,
    });
    const withSlash = buildCsp({
      supabaseUrl: "https://project.supabase.co/",
      isDevelopment: false,
    });

    expect(withSlash).toBe(withoutSlash);
    expect(withSlash).toContain("connect-src 'self' https://project.supabase.co;");
  });

  it("allows unsafe-eval only in development", () => {
    const development = buildCsp({
      supabaseUrl: "https://project.supabase.co",
      isDevelopment: true,
    });
    const production = buildCsp({
      supabaseUrl: "https://project.supabase.co",
      isDevelopment: false,
    });

    expect(development).toContain("'unsafe-eval'");
    expect(production).not.toContain("'unsafe-eval'");
  });

  it("is enforced on every page, not only reported", async () => {
    const [{ source, headers }] = await nextConfig.headers!();
    expect(source).toBe("/:path*");
    const csp = headers.filter((h) => h.key.toLowerCase().startsWith("content-security-policy"));
    expect(csp.map((h) => h.key)).toEqual(["Content-Security-Policy"]);
    expect(csp[0].value).toContain("script-src");
    expect(csp[0].value).toContain("frame-ancestors 'none'");
  });
});

const OPTS = { supabaseUrl: "https://project.supabase.co", isDevelopment: false };
const scriptSrc = (policy: string) => policy.split("; ").find((d) => d.startsWith("script-src ")) ?? "";

describe("today's policy, which the switch leaves alone when off", () => {
  it("is exactly the policy served before the switch existed", () => {
    expect(buildCsp(OPTS)).toBe(
      "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; " +
        "connect-src 'self' https://project.supabase.co; img-src 'self' data:; font-src 'self'; object-src 'none'; " +
        "base-uri 'self'; frame-ancestors 'none'; form-action 'self' https://project.supabase.co https://accounts.google.com; " +
        "report-uri /api/csp-report",
    );
  });
});

describe("the stricter script policy", () => {
  const nonce = "bm9uY2Utb25lLXR3by10aHJlZQ==";

  it("allows scripts only with this request's nonce, and what they load", () => {
    const policy = buildCsp({ ...OPTS, nonce });
    expect(scriptSrc(policy)).toBe(`script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`);
    expect(scriptSrc(policy)).not.toContain("'unsafe-inline'");
    expect(policy).not.toContain("'unsafe-eval'");
  });

  it("keeps every other directive as today's policy has it, styles included", () => {
    const strict = buildCsp({ ...OPTS, nonce }).split("; ");
    const today = buildCsp(OPTS).split("; ");
    const others = (ds: string[]) => ds.filter((d) => !d.startsWith("script-src ") && !d.startsWith("report-uri "));
    expect(others(strict)).toEqual(others(today));
    expect(strict).toContain("style-src 'self' 'unsafe-inline'");
  });

  it("reports to the same endpoint, marked as the stricter policy", () => {
    expect(buildCsp({ ...OPTS, nonce })).toContain("report-uri /api/csp-report?policy=strict");
  });

  it("still allows eval in development only", () => {
    expect(scriptSrc(buildCsp({ ...OPTS, isDevelopment: true, nonce }))).toBe(`script-src 'self' 'nonce-${nonce}' 'strict-dynamic' 'unsafe-eval'`);
  });

  it("refuses a nonce that could break out of the header", () => {
    for (const bad of ["", "abc'; script-src *", "a b", "a;b"]) {
      expect(() => buildCsp({ ...OPTS, nonce: bad }), bad).toThrow();
    }
  });
});

describe("makeNonce", () => {
  it("is base64 of 16 random bytes, new every time", () => {
    const seen = new Set(Array.from({ length: 50 }, () => makeNonce()));
    expect(seen.size).toBe(50);
    for (const n of seen) {
      expect(n).toMatch(/^[A-Za-z0-9+/]{22}==$/);
      expect(atob(n)).toHaveLength(16);
    }
  });
});

describe("parseCspMode", () => {
  it("is off unless the switch says report-only or enforce", () => {
    for (const value of [undefined, "", "on", "true", "1", "strict", "report", "enforced"]) {
      expect(parseCspMode(value), String(value)).toBe("off");
    }
    expect(parseCspMode("report-only")).toBe("report-only");
    expect(parseCspMode(" Report-Only ")).toBe("report-only");
    expect(parseCspMode("enforce")).toBe("enforce");
    expect(parseCspMode("ENFORCE")).toBe("enforce");
  });
});

describe("strictCspHeader", () => {
  const nonce = "bm9uY2Utb25lLXR3by10aHJlZQ==";

  it("adds nothing when off", () => {
    expect(strictCspHeader("off", { ...OPTS, nonce })).toBeNull();
  });

  it("only reports in report-only mode, beside today's enforced policy", () => {
    const header = strictCspHeader("report-only", { ...OPTS, nonce });
    expect(header?.name).toBe("Content-Security-Policy-Report-Only");
    expect(header?.value).toBe(buildCsp({ ...OPTS, nonce }));
  });

  it("enforces in enforce mode", () => {
    const header = strictCspHeader("enforce", { ...OPTS, nonce });
    expect(header?.name).toBe("Content-Security-Policy");
    expect(header?.value).toBe(buildCsp({ ...OPTS, nonce }));
  });
});
