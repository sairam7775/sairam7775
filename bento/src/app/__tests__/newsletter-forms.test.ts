import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/copy";
import { AGE_OK_COOKIE, AGE_OK_VALUE } from "@/lib/age-gate";
import { sealPendingSignIn } from "@/lib/pending-sign-in";

const mocks = vi.hoisted(() => ({ cookies: {} as Record<string, string> }));
vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw new Error(`redirect:${path}`); }, usePathname: () => "/", useRouter: () => ({}) }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (name: string) => (name in mocks.cookies ? { value: mocks.cookies[name] } : undefined), set: vi.fn(), delete: vi.fn() }),
  headers: async () => new Headers(),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getUser: async () => ({ data: { user: null } }) } }) }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/components/analytics/analytics", () => ({ AnalyticsSignedOut: () => null, AnalyticsUser: () => null }));

import SignUp from "../(auth)/sign-up/page";
import ConfirmSignIn from "../auth/confirm/page";
import { NewsletterForm } from "../settings/privacy/newsletter-form";

beforeEach(() => { mocks.cookies = {}; vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-service-role"); });

describe("the newsletter box on the sign-up page", () => {
  it("starts empty, isn't required, and carries the name and value the action reads", async () => {
    mocks.cookies[AGE_OK_COOKIE] = AGE_OK_VALUE;
    const page = renderToStaticMarkup(await SignUp({ params: Promise.resolve({}), searchParams: Promise.resolve({}) }));
    const boxes = page.match(/<input[^>]*type="checkbox"[^>]*>/g) ?? [];
    expect(boxes).toHaveLength(1);
    expect(boxes[0]).toContain('name="newsletter"');
    expect(boxes[0]).toContain('value="yes"');
    expect(boxes[0]).not.toMatch(/checked|required/);
  });
});

describe("the switch in Settings", () => {
  it.each([[true, "yes"], [false, "no"]])("shows %s as the pressed answer", (on, value) => {
    const pressed = renderToStaticMarkup(createElement(NewsletterForm, { on })).match(/<button[^>]*aria-pressed="true"[^>]*>[^<]*/g) ?? [];
    expect(pressed).toHaveLength(1);
    expect(pressed[0]).toContain(`value="${value}"`);
    expect(pressed[0]!.endsWith(on ? copy.settings.newsletter.on : copy.settings.newsletter.off)).toBe(true);
  });
});

describe("Is this your account?", () => {
  const line = copy.auth.confirm.newsletter.replace("&", "&amp;");
  const page = async (newsletter?: boolean) => {
    mocks.cookies.bento_pending_signin = sealPendingSignIn({ refreshToken: "rt", userId: "u-1", email: "a@example.com", next: "/trips", newsletter })!;
    return renderToStaticMarkup(await ConfirmSignIn());
  };

  // Someone else can sign up with your address and tick the box; Supabase
  // keeps that first sign-up even if you sign up again yourself.
  it("says when the sign-up asked for the newsletter, so the address's owner knows", async () => {
    expect(await page(true)).toContain(line);
    expect(await page(false)).not.toContain(line);
    expect(await page()).not.toContain(line);
  });
});
