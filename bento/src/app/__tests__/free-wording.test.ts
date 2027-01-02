/** "It's free" is said in four places, and they have to agree: the home page
 *  and sign-up, where people decide, and the terms and "Who runs Bento",
 *  which explain it. If Bento ever charges for anything, change all
 *  four together. */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { copy } from "@/copy";

vi.mock("next/headers", () => ({ cookies: async () => ({ getAll: () => [], get: () => undefined }), headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({ usePathname: () => "/", useRouter: () => ({}), redirect: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/components/analytics/analytics", () => ({ AnalyticsSignedOut: () => null, AnalyticsUser: () => null }));
vi.mock("@/lib/fonts/hero-preload", () => ({ preloadHeroFonts: () => {} }));

import Home from "../page";

describe("saying Bento is free", () => {
  it("the home page says so under the buttons, signed out", async () => {
    const page = renderToStaticMarkup(await Home({ params: Promise.resolve({}), searchParams: Promise.resolve({}) } as never));
    expect(copy.home.hero.free).toMatch(/free\. No card or subscription needed\.$/);
    expect(page.indexOf(copy.home.hero.free)).toBeGreaterThan(page.indexOf(copy.home.startPlanning));
  });
  it("sign-up says so first", () => {
    expect(copy.auth.signUp.subtitle).toMatch(/^Free to join\. We don’t ask for a card\. /);
  });
  it("the terms and Who runs Bento say the same", () => {
    expect(copy.about.details.rows.price.value).toBe("Free. No fees, subscriptions or paid features.");
    expect(JSON.stringify(copy.terms.sections.refunds)).toContain("Bento is free.");
  });
});
