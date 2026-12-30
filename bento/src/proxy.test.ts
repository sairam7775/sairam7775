/** The proxy asks Supabase who the visitor is (getUser, a network call) on
 *  every request it matches, so it must match the app's pages and routes and
 *  skip static files: the mascot animations, the manifest, icons. */
import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { config, proxy } from "./proxy";

vi.mock("@supabase/ssr", () => ({ createServerClient: () => ({ auth: { getUser: async () => ({ data: { user: null } }) } }) }));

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

describe("proxy matcher", () => {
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
