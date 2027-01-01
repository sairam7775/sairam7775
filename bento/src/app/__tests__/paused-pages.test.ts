/** Pages still served while Bento is paused (lib/maintenance): they ask
 *  Supabase nothing while down, and show the notice where a form can't
 *  work. */
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/copy";

const mocks = vi.hoisted(() => ({ createClient: vi.fn() }));
vi.mock("next/headers", () => ({
  // A session cookie is present: without the switch, the home page would ask who it is.
  cookies: async () => ({ getAll: () => [{ name: "sb-127-auth-token", value: "x" }], get: () => undefined }),
  headers: async () => new Headers(),
}));
vi.mock("next/navigation", () => ({ usePathname: () => "/", useRouter: () => ({}), redirect: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));
vi.mock("@/components/analytics/analytics", () => ({ AnalyticsSignedOut: () => null, AnalyticsUser: () => null }));
vi.mock("@/lib/fonts/hero-preload", () => ({ preloadHeroFonts: () => {} }));
vi.mock("@/app/trips/[id]/actions", () => ({ saveTripReview: async () => {} }));

import Home from "../page";
import SignIn from "../(auth)/sign-in/page";
import SignUp from "../(auth)/sign-up/page";
import ForgotPassword from "../(auth)/forgot-password/page";
import StopTripReminders from "../reminders/stop/page";
import ChangePassword from "../settings/password/page";
import { createElement } from "react";
import { TripReviewCard } from "../trips/[id]/trip-review";

const props = (sp: Record<string, string> = {}) => ({ params: Promise.resolve({}), searchParams: Promise.resolve(sp) }) as never;
const esc = (s: string) => s.replace(/'/g, "&#x27;");

beforeEach(() => {
  mocks.createClient.mockReset();
  mocks.createClient.mockImplementation(async () => { throw new Error("asked Supabase"); });
});
afterEach(() => vi.unstubAllEnvs());

describe("while down", () => {
  beforeEach(() => vi.stubEnv("BENTO_MAINTENANCE", "down"));

  it("the home page is drawn signed out, without asking Supabase", async () => {
    const html = renderToStaticMarkup(await Home(props()));
    expect(html).toContain(esc(copy.home.hero.title));
    expect(mocks.createClient).not.toHaveBeenCalled();
  });
  it("a reminder's stop page says to come back later, with no button", async () => {
    const html = renderToStaticMarkup(await StopTripReminders(props({ t: "token" })));
    expect(html).toContain(esc(copy.maintenance.stopPaused));
    expect(html).not.toContain("<form");
  });
  it("sign-in shows the notice in place of the form, without asking Supabase", async () => {
    const html = renderToStaticMarkup(await SignIn(props()));
    expect(html).toContain(esc(copy.maintenance.signInPaused));
    expect(html).not.toContain('type="password"');
    expect(mocks.createClient).not.toHaveBeenCalled();
  });
});

describe("while read-only", () => {
  beforeEach(() => vi.stubEnv("BENTO_MAINTENANCE", "readonly"));

  it("sign-up and password reset show their notices, not forms", async () => {
    const up = renderToStaticMarkup(await SignUp(props()));
    expect(up).toContain(esc(copy.maintenance.signUpPaused));
    expect(up).not.toContain('type="password"');
    const reset = renderToStaticMarkup(await ForgotPassword(props()));
    expect(reset).toContain(esc(copy.maintenance.resetPaused));
    expect(reset).not.toContain('type="email"');
  });
  it("a reminder's stop page still offers its button: stopping withdraws consent", async () => {
    const html = renderToStaticMarkup(await StopTripReminders(props({ t: "token" })));
    expect(html).not.toContain(esc(copy.maintenance.stopPaused));
  });
  it("the new-password page says it can't be saved yet, in place of the form (a reset link still signs in)", async () => {
    mocks.createClient.mockImplementation(async () => ({ auth: { getUser: async () => ({ data: { user: { id: "u1", factors: [] } } }) } }));
    const html = renderToStaticMarkup(await ChangePassword(props()));
    expect(html).toContain(esc(copy.maintenance.passwordPaused));
    expect(html).not.toContain('name="password"');
  });
  it("a form that would lose its note on a refusal has its button off, and says why", () => {
    const html = renderToStaticMarkup(createElement(TripReviewCard, { tripId: "t", review: null, days: [] }));
    expect(html).toContain(esc(copy.maintenance.formPaused));
    expect(html).toMatch(/<button type="submit" disabled=""[^>]*aria-describedby="review-paused"/);
    // Off, not busy: a plain not-allowed look, never the waiting one.
    const button = html.match(/<button type="submit" disabled=""[^>]*>/)![0];
    expect(button).toContain("cursor-not-allowed");
    expect(button).not.toContain("cursor-wait");
  });
  it("the stop page still says a stop that went through went through", async () => {
    expect(renderToStaticMarkup(await StopTripReminders(props({ state: "done" })))).toContain(esc(copy.tripReminders.stop.done));
  });
});

describe("with no switch set", () => {
  it("the review form's button is on", () => {
    const html = renderToStaticMarkup(createElement(TripReviewCard, { tripId: "t", review: null, days: [] }));
    expect(html).not.toContain(esc(copy.maintenance.formPaused));
    expect(html).not.toMatch(/<button type="submit" disabled=""/);
  });
});
