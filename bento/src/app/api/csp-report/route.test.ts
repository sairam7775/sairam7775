import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cspReportKeyCount, resetCspReportLog } from "@/lib/security/csp-report-log";
import { POST } from "./route";

const report = (body: Record<string, unknown>) => [{ type: "csp-violation", body }];
const send = (payload: unknown, query = "") =>
  POST(new Request(`https://bento.test/api/csp-report${query}`, { method: "POST", body: JSON.stringify(payload) }));

describe("POST /api/csp-report", () => {
  beforeEach(() => {
    resetCspReportLog();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("accepts a report and logs only the directive and blocked origin", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const privateUrl = "https://blocked.example/assets.js?share=secret-token";
    const request = new Request("https://bento.test/api/csp-report", {
      method: "POST",
      headers: { "Content-Type": "application/reports+json" },
      body: JSON.stringify([
        {
          type: "csp-violation",
          body: {
            effectiveDirective: "script-src-elem",
            blockedURL: privateUrl,
            documentURL: "https://bento.test/shared/private-token",
          },
        },
      ]),
    });

    const response = await POST(request);

    expect(response.status).toBe(204);
    expect(warn).toHaveBeenCalledExactlyOnceWith("CSP violation", {
      policy: "current",
      directive: "script-src-elem",
      blockedOrigin: "https://blocked.example",
      blockedKind: "url",
      count: 1,
    });
    expect(JSON.stringify(warn.mock.calls)).not.toContain("secret-token");
    expect(JSON.stringify(warn.mock.calls)).not.toContain("private-token");
  });

  it("logs at most a few reports from one request, however many it carries", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const many = Array.from({ length: 500 }, () => ({ type: "csp-violation", body: { effectiveDirective: "img-src", blockedURL: "https://x.example/a.png" } }));
    const response = await POST(new Request("https://bento.test/api/csp-report", { method: "POST", body: JSON.stringify(many) }));
    expect(response.status).toBe(204);
    expect(warn).toHaveBeenCalledTimes(5);
  });

  it("accepts legacy CSP reports", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const request = new Request("https://bento.test/api/csp-report", {
      method: "POST",
      headers: { "Content-Type": "application/csp-report" },
      body: JSON.stringify({
        "csp-report": {
          "violated-directive": "img-src",
          // Browsers send the scheme's word alone, never the data itself.
          "blocked-uri": "data",
        },
      }),
    });

    const response = await POST(request);

    expect(response.status).toBe(204);
    expect(warn).toHaveBeenCalledExactlyOnceWith("CSP violation", {
      policy: "current",
      directive: "img-src",
      blockedOrigin: null,
      blockedKind: "data",
      count: 1,
    });
  });

  it("rejects a report larger than 64 KB", async () => {
    const request = new Request("https://bento.test/api/csp-report", {
      method: "POST",
      body: "x".repeat(64 * 1024 + 1),
    });

    const response = await POST(request);

    expect(response.status).toBe(413);
  });

  it("marks reports of the stricter policy, and names an inline script without its text", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await send(report({ effectiveDirective: "script-src-elem", blockedURL: "inline", sample: "alert('private')" }), "?policy=strict");
    expect(warn).toHaveBeenCalledExactlyOnceWith("CSP violation", {
      policy: "strict",
      directive: "script-src-elem",
      blockedOrigin: null,
      blockedKind: "inline",
      count: 1,
    });
    expect(JSON.stringify(warn.mock.calls)).not.toContain("private");
  });

  it("treats any other policy name as today's policy, and never logs it", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await send(report({ effectiveDirective: "img-src", blockedURL: "https://x.example/a.png" }), "?policy=secret-token");
    expect(warn.mock.calls[0][1]).toMatchObject({ policy: "current" });
    expect(JSON.stringify(warn.mock.calls)).not.toContain("secret-token");
  });

  it("names only known kinds of blocked thing", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    // What browsers send: a scheme's or a keyword's word alone; the address
    // forms are kept too.
    const sent = ["inline", "eval", "wasm-eval", "self", "data", "blob", "data:image/png;base64,private", "blob:https://bento.test/123", "chrome-extension://abc/x.js", "something private"];
    for (const blockedURL of sent) await send(report({ effectiveDirective: "script-src", blockedURL }));
    expect(warn.mock.calls.map((c) => (c[1] as { blockedKind: string }).blockedKind)).toEqual(["inline", "eval", "wasm-eval", "self", "data", "blob", "data", "blob", "other", "other"]);
    expect(JSON.stringify(warn.mock.calls)).not.toContain("private");
    expect(JSON.stringify(warn.mock.calls)).not.toContain("chrome-extension");
  });

  it("counts each directive and blocked origin on this server", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const blocked = report({ effectiveDirective: "img-src", blockedURL: "https://x.example/a.png?u=1" });
    await send(blocked);
    await send(blocked);
    await send(report({ effectiveDirective: "img-src", blockedURL: "https://y.example/b.png" }));
    await send(blocked, "?policy=strict");
    expect(warn.mock.calls.map((c) => (c[1] as { count: number }).count)).toEqual([1, 2, 1, 1]);
  });

  it("logs at most 30 lines a minute, then says how many it left out", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2027-01-01T00:00:00Z"));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    for (let i = 0; i < 40; i++) await send(report({ effectiveDirective: "img-src", blockedURL: `https://x${i}.example/a.png` }));
    expect(warn).toHaveBeenCalledTimes(30);
    // Still counted while quiet.
    vi.setSystemTime(new Date("2027-01-01T00:01:00Z"));
    await send(report({ effectiveDirective: "img-src", blockedURL: "https://x0.example/a.png" }));
    expect(warn).toHaveBeenCalledTimes(32);
    expect(warn.mock.calls[30]).toEqual(["CSP reports not logged", { dropped: 10 }]);
    expect(warn.mock.calls[31][1]).toMatchObject({ blockedOrigin: "https://x0.example", count: 2 });
  });

  it("keeps a bounded number of counters, however many origins are reported", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    for (let i = 0; i < 1000; i++) await send(report({ effectiveDirective: "img-src", blockedURL: `https://x${i}.example/a.png` }));
    expect(cspReportKeyCount()).toBeLessThanOrEqual(200);
  });

  it("logs at most 200 characters of an origin", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await send(report({ effectiveDirective: "img-src", blockedURL: `https://${"a".repeat(60)}.${"b".repeat(60)}.${"c".repeat(60)}.${"d".repeat(60)}.example/x.png` }));
    const origin = (warn.mock.calls[0][1] as { blockedOrigin: string }).blockedOrigin;
    expect(origin.length).toBeLessThanOrEqual(200);
    expect(origin.startsWith("https://aaa")).toBe(true);
  });
});
