/** Both routes that reach an AI provider (Bento Man's chat, and "Read it"
 *  on the Bookings page) refuse an account with no "I'm 18 or older" on
 *  record, before the throttle, any spend hold or model call. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

const state = vi.hoisted(() => ({ answer: { data: null as unknown, error: null as unknown }, reads: [] as string[] }));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: "user-id" } } }) },
    from: (table: string) => {
      state.reads.push(table);
      const q = { select: () => q, eq: () => q, maybeSingle: async () => state.answer };
      return q;
    },
  }),
}));
vi.mock("@/lib/guards/rate-limit", () => ({ rateLimit: vi.fn(async () => ({ allowed: true })) }));
vi.mock("@/lib/guards/spend", () => ({ reserveSpend: vi.fn(async () => { throw new Error("spend reached"); }), SpendCapExceeded: class extends Error {} }));

import { POST as chat } from "../chat/route";
import { POST as parse } from "../parse-booking/route";
import { rateLimit } from "@/lib/guards/rate-limit";
import { reserveSpend } from "@/lib/guards/spend";
import { copy } from "@/copy";

const routes = {
  chat: () => chat(new Request("http://localhost/api/chat", { method: "POST", body: JSON.stringify({ tripId: "b8ca68c7-0e71-41b6-9e4c-3c244dc2e135", message: "hello" }) }) as NextRequest),
  "parse-booking": () => parse(new Request("http://localhost/api/parse-booking", { method: "POST", body: JSON.stringify({ text: "Booking ref ABC123 at Hotel Kyoto" }) }) as NextRequest),
};

beforeEach(() => {
  vi.stubEnv("BENTO_MAN_MOCK", "1");
  state.reads = [];
});
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });

describe.each(Object.entries(routes))("POST /api/%s", (_name, call) => {
  it("refuses an account with no confirmation, before the throttle or any spend", async () => {
    state.answer = { data: { adult_confirmed_at: null }, error: null };
    const res = await call();
    expect(res.status).toBe(403);
    expect((await res.json()).error).toBe(copy.server.adultsOnly);
    expect(state.reads).toEqual(["user_preferences"]);
    expect(rateLimit).not.toHaveBeenCalled();
    expect(reserveSpend).not.toHaveBeenCalled();
  });

  it("refuses when the check itself fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    state.answer = { data: null, error: { code: "57014", message: "canceling statement due to statement timeout" } };
    const res = await call();
    expect(res.status).toBe(403);
    expect(reserveSpend).not.toHaveBeenCalled();
  });

  it("goes on to the spend hold for a confirmed account", async () => {
    state.answer = { data: { adult_confirmed_at: "2026-12-31T00:00:00Z" }, error: null };
    await expect(call()).rejects.toThrow("spend reached");
    expect(reserveSpend).toHaveBeenCalledOnce();
  });

  it("goes on while the database doesn't have the column yet", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    state.answer = { data: null, error: { code: "42703", message: "column user_preferences.adult_confirmed_at does not exist" } };
    await expect(call()).rejects.toThrow("spend reached");
    expect(reserveSpend).toHaveBeenCalledOnce();
  });
});
