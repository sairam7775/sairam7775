/** After "I'm under 18" the home page says, kindly, what happened and how
 *  to delete the account, which stays open to it (lib/account/adult.ts). */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { copy } from "@/copy";

vi.mock("next/headers", () => ({ cookies: async () => ({ getAll: () => [], get: () => undefined }), headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({ usePathname: () => "/", useRouter: () => ({}), redirect: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/components/analytics/analytics", () => ({ AnalyticsSignedOut: () => null, AnalyticsUser: () => null }));
vi.mock("@/lib/fonts/hero-preload", () => ({ preloadHeroFonts: () => {} }));

import Home from "../page";

const render = async (sp: Record<string, string>) => renderToStaticMarkup(await Home({ params: Promise.resolve({}), searchParams: Promise.resolve(sp) } as never));
const esc = (s: string) => s.replace(/'/g, "&#x27;");

describe("the home page after “I'm under 18”", () => {
  it("says they're signed out, nothing is deleted, and links to deleting it", async () => {
    const page = await render({ under18: "1" });
    const t = copy.auth.adult;
    expect(page).toContain(esc(t.signedOut));
    expect(page).toContain(esc(t.deleteHow));
    expect(page).toMatch(new RegExp(`<a[^>]*href="/settings/delete"[^>]*>${t.deleteLink}</a>`));
  });
  it("says nothing of it otherwise", async () => {
    expect(await render({})).not.toContain(esc(copy.auth.adult.signedOut));
  });
});
