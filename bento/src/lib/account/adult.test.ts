import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ADULT_AGE, adultStatus, askedAt, mayUseAi } from "./adult";
import { copy } from "@/copy";

/** A client whose user_preferences read answers `answer`, recording the query. */
function db(answer: { data: unknown; error: unknown }) {
  const calls: unknown[][] = [];
  const query = {
    select: (...a: unknown[]) => (calls.push(["select", ...a]), query),
    eq: (...a: unknown[]) => (calls.push(["eq", ...a]), query),
    maybeSingle: async () => answer,
  };
  const client = { from: (table: string) => (calls.push(["from", table]), query) };
  return { client: client as unknown as SupabaseClient, calls };
}

describe("adultStatus", () => {
  it("reads only the account's own confirmation time", async () => {
    const { client, calls } = db({ data: { adult_confirmed_at: "2026-12-31T00:00:00Z" }, error: null });
    expect(await adultStatus(client, "u1")).toBe("confirmed");
    expect(calls).toEqual([["from", "user_preferences"], ["select", "adult_confirmed_at"], ["eq", "user_id", "u1"]]);
  });

  it("is unconfirmed with no time on record, or no row at all", async () => {
    expect(await adultStatus(db({ data: { adult_confirmed_at: null }, error: null }).client, "u1")).toBe("unconfirmed");
    expect(await adultStatus(db({ data: null, error: null }).client, "u1")).toBe("unconfirmed");
  });

  it("knows a database without the column yet (the minutes between deploy and migration)", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const missing = { code: "42703", message: "column user_preferences.adult_confirmed_at does not exist" };
    expect(await adultStatus(db({ data: null, error: missing }).client, "u1")).toBe("not-ready");
    // Said loudly, so a migration left unapplied doesn't go unnoticed.
    expect(log).toHaveBeenCalledWith(expect.stringContaining("0057"));
    log.mockRestore();
  });

  it("calls a missing column other than this one an error, not a reason to let everyone through", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const other = { code: "42703", message: "column user_preferences.onboarded does not exist" };
    expect(await adultStatus(db({ data: null, error: other }).client, "u1")).toBe("error");
    expect(await adultStatus(db({ data: null, error: { code: "42703", message: undefined } }).client, "u1")).toBe("error");
    log.mockRestore();
  });

  it("calls any other failure an error, not a yes", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await adultStatus(db({ data: null, error: { code: "57014", message: "timeout" } }).client, "u1")).toBe("error");
    log.mockRestore();
  });
});

describe("mayUseAi", () => {
  it("lets a confirmed account through, and a database that can't record it yet", () => {
    expect(mayUseAi("confirmed")).toBe(true);
    expect(mayUseAi("not-ready")).toBe(true);
  });
  it("refuses an account with no confirmation, and a check that failed", () => {
    expect(mayUseAi("unconfirmed")).toBe(false);
    expect(mayUseAi("error")).toBe(false);
  });
});

describe("askedAt", () => {
  it("asks on every signed-in area", () => {
    for (const path of ["/trips", "/trips/abc", "/trips/abc/vault", "/trips/plan", "/settings", "/settings/personal", "/admin", "/admin/review"]) {
      expect(askedAt(path), path).toBe(true);
    }
  });
  it("never on public pages, sign-in, the question itself, or deleting the account", () => {
    for (const path of ["/", "/guides", "/shared/abc", "/privacy", "/terms", "/cookies", "/sign-in", "/sign-up", "/auth/callback", "/auth/confirm", "/auth/age", "/settings/delete", "/api/chat"]) {
      expect(askedAt(path), path).toBe(false);
    }
  });
});

describe("the age Bento states", () => {
  it("is 18, on the privacy page and in the terms alike", () => {
    expect(ADULT_AGE).toBe(18);
    expect(copy.privacy.sections.children.body).toContain(`aged ${ADULT_AGE} and over`);
    expect(copy.terms.sections.account.body).toContain(`be ${ADULT_AGE} or older`);
  });
  // "I'm under 18" signs out and keeps the account until it's deleted, so
  // the pages say that, not that nothing is ever kept.
  it("says truthfully what happens when someone says they're under 18", () => {
    for (const body of [copy.privacy.sections.children.body, copy.terms.sections.account.body]) {
      expect(body).toContain(`isn't meant for anyone under ${ADULT_AGE}`);
      expect(body).toContain(`If you tell us you're under ${ADULT_AGE}, we sign you out and show you how to delete your account`);
      expect(body).not.toMatch(/knowingly/);
    }
  });

  it("never asks for or keeps a date of birth", () => {
    const words = JSON.stringify(copy).toLowerCase();
    expect(words).not.toMatch(/date of birth[^"]*(is asked|enter)/);
    expect(copy.privacy.sections.account.body).toMatch(/never asks for your date of birth/);
  });
});
