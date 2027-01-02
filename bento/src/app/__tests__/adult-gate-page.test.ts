/** /auth/age, the one-time question: who sees it, and that it is
 *  labelled, in a sensible keyboard order, with errors announced. */
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/copy";

const state = vi.hoisted(() => ({ user: null as { id: string } | null, answer: { data: null as unknown, error: null as unknown } }));
vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw new Error(`redirect:${path}`); }, usePathname: () => "/", useRouter: () => ({}) }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined, set: vi.fn(), delete: vi.fn() }), headers: async () => new Headers() }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: state.user } }) },
    from: () => {
      const q = { select: () => q, eq: () => q, maybeSingle: async () => state.answer };
      return q;
    },
  }),
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/components/analytics/analytics", () => ({ AnalyticsSignedOut: () => null, AnalyticsUser: () => null }));

import AdultGate from "../auth/age/page";

const render = async (params: Record<string, string> = {}) =>
  renderToStaticMarkup(await AdultGate({ params: Promise.resolve({}), searchParams: Promise.resolve(params) } as never));
const esc = (s: string) => s.replace(/'/g, "&#x27;");

beforeEach(() => {
  state.user = { id: "00000000-0000-4000-8000-0000000000aa" };
  state.answer = { data: { adult_confirmed_at: null }, error: null };
});

describe("the age question", () => {
  it("sends a signed-out visitor to sign in, and back here after", async () => {
    state.user = null;
    await expect(render({ next: "/trips/abc" })).rejects.toThrow(`redirect:/sign-in?${new URLSearchParams({ next: `/auth/age?${new URLSearchParams({ next: "/trips/abc" })}` })}`);
  });

  it("isn't asked again once answered, or while it can't be recorded", async () => {
    state.answer = { data: { adult_confirmed_at: "2026-12-31T00:00:00Z" }, error: null };
    await expect(render({ next: "/trips/abc" })).rejects.toThrow("redirect:/trips/abc");
    vi.spyOn(console, "error").mockImplementation(() => {});
    state.answer = { data: null, error: { code: "42703", message: "column user_preferences.adult_confirmed_at does not exist" } };
    await expect(render({ next: "//evil.example" })).rejects.toThrow("redirect:/trips");
  });

  it("says why in plain words, then offers the yes before the no", async () => {
    const page = await render({ next: "/trips/abc" });
    const t = copy.auth.adult;
    expect(page).toContain(`<h1 class="text-[2rem] font-bold leading-tight">${t.title}</h1>`);
    expect(page).toContain(t.subtitle);
    expect(page).toContain(esc(t.body));
    const yes = page.indexOf(`>${esc(t.confirm)}</button>`);
    const no = page.indexOf(`>${esc(t.under)}</button>`);
    expect(yes).toBeGreaterThan(-1);
    expect(no).toBeGreaterThan(yes);
    // Both buttons are read with the explanation.
    expect(page.match(/<button[^>]*aria-describedby="adult-why"/g)).toHaveLength(2);
    expect(page).toContain('id="adult-why"');
    // The yes carries the page to return to.
    expect(page).toMatch(/<input type="hidden" name="next" value="\/trips\/abc"\/>/);
    expect(page).not.toMatch(/role="alert"/);
  });

  it("announces a failed save", async () => {
    const page = await render({ next: "/trips", error: copy.auth.adult.saveFailed });
    expect(page).toContain(`<p role="alert"`);
    expect(page).toContain(esc(copy.auth.adult.saveFailed));
  });
});
