/** "Read it" with this month's AI budget used up, per traveller or for
 *  everyone: the booking reader says it can't read just now and to fill the
 *  form in by hand, not that Bento Man is paused. The real spend guard runs,
 *  over a database stand-in that refuses the hold. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

const db = vi.hoisted(() => ({ refused: "user" as "user" | "global" }));

// A confirmed adult (the refusal itself: api/__tests__/adults-only.test.ts).
vi.mock("@/lib/account/adult", async (original) => ({ ...(await original<object>()), adultStatus: async () => "confirmed" }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: "user-id" } } }) } }) }));
vi.mock("@/lib/guards/rate-limit", () => ({ rateLimit: async () => ({ allowed: true }) }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    rpc: async () => ({ data: [{ reservation_id: null, refused: db.refused, user_spent: "20.1", global_spent: "50" }], error: null }),
  }),
}));
vi.mock("@/lib/vault/parse", async (original) => ({
  ...(await original<typeof import("@/lib/vault/parse")>()),
  parseConfirmation: vi.fn(),
}));
import { POST } from "../route";
import { parseConfirmation } from "@/lib/vault/parse";
import { copy } from "@/copy";

const read = () => POST(new Request("http://localhost/api/parse-booking", { method: "POST", body: JSON.stringify({ text: "Hotel Granvia Kyoto, check-in 21 Nov 2026" }) }) as NextRequest);

beforeEach(() => vi.stubEnv("BENTO_MAN_MOCK", "1"));
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });

describe.each(["user", "global"] as const)("reading a confirmation with the %s budget used up", (scope) => {
  it("says it can't read just now and to fill the form in by hand, and asks no model", async () => {
    db.refused = scope;
    const res = await read();
    expect(res.status).toBe(402);
    const { error } = await res.json();
    expect(error).toBe(copy.server.readerCapped);
    expect(error).toMatch(/can't read this just now: not enough of this month's AI budget is left/);
    expect(error).toMatch(/by hand/);
    expect(error).not.toMatch(/Bento Man/);
    expect(parseConfirmation).not.toHaveBeenCalled();
  });
});
