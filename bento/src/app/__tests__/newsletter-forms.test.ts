import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/copy";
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

describe("the boxes on the sign-up page", () => {
  const boxes = async () => {
    const page = renderToStaticMarkup(await SignUp({ params: Promise.resolve({}), searchParams: Promise.resolve({}) }));
    return { page, boxes: page.match(/<input[^>]*type="checkbox"[^>]*>/g) ?? [] };
  };

  it("asks for no date of birth, only the tick", async () => {
    const { page } = await boxes();
    expect(page).not.toMatch(/type="date"|bday|name="birthdate"/i);
  });

  it("the newsletter box starts empty, isn't required, and carries the name and value the action reads", async () => {
    const news = (await boxes()).boxes.filter((b) => b.includes('name="newsletter"'));
    expect(news).toHaveLength(1);
    expect(news[0]).toContain('value="yes"');
    expect(news[0]).not.toMatch(/checked|required/);
  });

  it("the age box starts empty, is required, is labelled, and has its hint read with it", async () => {
    const { page, boxes: all } = await boxes();
    const adult = all.filter((b) => b.includes('name="adult"'));
    expect(adult).toHaveLength(1);
    expect(adult[0]).toContain('value="yes"');
    expect(adult[0]).toContain("required");
    expect(adult[0]).not.toMatch(/checked/);
    expect(adult[0]).toMatch(/aria-describedby="adult-hint"/);
    const label = copy.auth.signUp.adult.label.replace("'", "&#x27;");
    // The box sits inside its own label, with its hint.
    expect(page).toMatch(new RegExp(`<label[^>]*><input[^>]*name="adult"[^>]*/?><span><span[^>]*>${label}</span><span id="adult-hint"`));
    // Two boxes, the required one first.
    expect(all.map((b) => b.match(/name="(\w+)"/)?.[1])).toEqual(["adult", "newsletter"]);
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
