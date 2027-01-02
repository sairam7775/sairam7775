/** The chat with this month's AI budget used up, per traveller or for
 *  everyone: it says so in plain words, says when it can come back and what
 *  still works, and never answers with a generic failure. The real spend
 *  guard runs, over a database stand-in that refuses the hold. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

const db = vi.hoisted(() => ({ refuse: [] as ("user" | "global" | null)[] }));

// A confirmed adult (the refusal itself: api/__tests__/adults-only.test.ts).
vi.mock("@/lib/account/adult", async (original) => ({ ...(await original<object>()), adultStatus: async () => "confirmed" }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: "user-id" } } }) } }) }));
vi.mock("@/lib/guards/rate-limit", () => ({ rateLimit: async () => ({ allowed: true }) }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    rpc: async (fn: string) => {
      if (fn !== "reserve_spend") return { data: null, error: null };
      const refused = db.refuse.shift() ?? null;
      return { data: [{ reservation_id: refused ? null : 1, refused, user_spent: "20.1", global_spent: "50" }], error: null };
    },
  }),
}));
vi.mock("@/lib/bento-man/store.supabase", () => ({ SupabaseStore: class {} }));
vi.mock("@/lib/bento-man/chat", async (original) => ({
  ...(await original<typeof import("@/lib/bento-man/chat")>()),
  runBentoMan: vi.fn(),
}));
import { POST } from "../route";
import { runBentoMan } from "@/lib/bento-man/chat";
import { copy } from "@/copy";

const ask = () => POST(new Request("http://localhost/api/chat", { method: "POST", body: JSON.stringify({ tripId: "b8ca68c7-0e71-41b6-9e4c-3c244dc2e135", message: "plan" }) }) as NextRequest);
const events = async (res: Response) => (await res.text()).split("\n\n").filter(Boolean).map((l) => JSON.parse(l.replace(/^data: /, "")));
const said = { user: () => copy.server.capUser, global: () => copy.server.capGlobal };

beforeEach(() => { vi.stubEnv("BENTO_MAN_MOCK", "1"); db.refuse = []; });
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });

describe.each(["user", "global"] as const)("the chat with the %s budget used up", (scope) => {
  it("refuses before the turn starts, in the budget's own words", async () => {
    db.refuse = [scope];
    const res = await ask();
    expect(res.status).toBe(402);
    expect((await res.json()).error).toBe(said[scope]());
    expect(runBentoMan).not.toHaveBeenCalled();
  });

  it("says the budget is used up when the turn's first call needs a bigger hold that is refused", async () => {
    // The route's own hold is granted; a long conversation needs a bigger
    // one for the first call, and that is refused inside the turn.
    db.refuse = [null, scope];
    vi.mocked(runBentoMan).mockImplementationOnce(async ({ spend }) => {
      await spend!.hold(1_000_000);
      throw new Error("unreachable");
    });
    const last = (await events(await ask())).at(-1);
    expect(last).toEqual({ type: "error", message: said[scope]() });
    expect(last.message).not.toBe(copy.server.failed);
  });
});
