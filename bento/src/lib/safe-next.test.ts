import { describe, expect, it } from "vitest";
import { safeNext, withNext } from "./safe-next";

describe("safeNext", () => {
  it("keeps paths on this site", () => {
    expect(safeNext("/trips")).toBe("/trips");
    expect(safeNext("/trips/abc?day=2026-11-20")).toBe("/trips/abc?day=2026-11-20");
    expect(safeNext("/admin")).toBe("/admin");
  });
  it("refuses anything that leaves the site", () => {
    for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "evil.example", "javascript:alert(1)", "/\t/evil.example", "",
      // Harmless until the dots are worked out, as the router and browsers do.
      "/.//evil.example", "/a/..//evil.example", "/trips/..//evil.example/x", "/%2e//evil.example", "/trips/%2E%2e//evil.example", "/.\\/evil.example", "/./\\evil.example"]) {
      expect(safeNext(bad), bad).toBe("/trips");
    }
  });
  it("returns the address as worked out, never the raw one it was sent", () => {
    expect(safeNext("/trips/abc/../def?day=2026-11-20#d2")).toBe("/trips/def?day=2026-11-20#d2");
    expect(safeNext("/trips/./abc")).toBe("/trips/abc");
    expect(safeNext("/trips/../../../admin")).toBe("/admin");
    expect(safeNext("/%2e%2E/trips/abc")).toBe("/trips/abc");
    expect(safeNext("/trips\\abc")).toBe("/trips/abc");
    expect(safeNext("/trips/a b")).toBe("/trips/a%20b");
  });
  it("still refuses an address that only leaves the site once it is worked out", () => {
    for (const bad of ["/trips/./..//evil.example", "/a/b/../..//evil.example", "/.//evil.example/trips", "/%2e//evil.example", "/trips/..\\/evil.example"]) {
      expect(safeNext(bad), bad).toBe("/trips");
    }
  });
  it("carries the page through sign-in and sign-up, and only a page of ours", () => {
    expect(withNext("/sign-in", "/trips/abc?day=2026-11-20&x=1")).toBe("/sign-in?next=%2Ftrips%2Fabc%3Fday%3D2026-11-20%26x%3D1");
    expect(withNext("/sign-up", "//evil.example")).toBe("/sign-up");
    expect(withNext("/sign-up", "/trips")).toBe("/sign-up");
  });
  it("falls back when missing", () => {
    expect(safeNext(null)).toBe("/trips");
    expect(safeNext(undefined, "/")).toBe("/");
  });
});
