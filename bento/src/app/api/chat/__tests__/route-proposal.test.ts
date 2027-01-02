import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

const proposal = {
  summary: "1 day",
  days: [{
    kind: "day", date: "2026-11-21", cityId: "kyoto-city",
    base: [{ placeId: "a", sortOrder: 0, locked: false, startMin: 540, durationMin: 60, arriveMode: null, arriveMinutes: null, arriveDetail: null }],
    after: [], removed: [], summary: "s", considered: [], warnings: [], budgetMin: 480, activeMin: 0, costJpy: 0, fareKind: "exact",
  }],
};

// A confirmed adult (the refusal itself: api/__tests__/adults-only.test.ts).
vi.mock("@/lib/account/adult", async (original) => ({ ...(await original<object>()), adultStatus: async () => "confirmed" }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: "user-id" } } }) } }) }));
vi.mock("@/lib/guards/rate-limit", () => ({ rateLimit: async () => ({ allowed: true }) }));
vi.mock("@/lib/guards/spend", () => ({ reserveSpend: vi.fn(async () => ({ settle: vi.fn() })), SpendCapExceeded: class extends Error {} }));
vi.mock("@/lib/bento-man/store.supabase", () => ({ SupabaseStore: class {} }));
vi.mock("@/lib/bento-man/chat", () => ({
  TURN_DEADLINE_MS: 75_000,
  firstHoldThen: () => ({ hold: vi.fn() }),
  runBentoMan: vi.fn(async () => ({ assistantMessageId: "m1", text: "Here", proposal: structuredClone(proposal) })),
}));
import { POST } from "../route";
import { runBentoMan } from "@/lib/bento-man/chat";
import { TripNotFoundError } from "@/lib/bento-man/store";
import { copy } from "@/copy";

afterEach(() => { vi.unstubAllEnvs(); });

describe("chat API done event", () => {
  it("sends the proposal without the days' base snapshots", async () => {
    vi.stubEnv("BENTO_MAN_MOCK", "1");
    const request = new Request("http://localhost/api/chat", { method: "POST", body: JSON.stringify({ tripId: "b8ca68c7-0e71-41b6-9e4c-3c244dc2e135", message: "plan" }) }) as NextRequest;
    const response = await POST(request);
    const events = (await response.text()).split("\n\n").filter(Boolean).map((l) => JSON.parse(l.replace(/^data: /, "")));
    const done = events.find((e) => e.type === "done");
    expect(done.proposal.days[0]).toMatchObject({ date: "2026-11-21", cityId: "kyoto-city" });
    expect(done.proposal.days[0]).not.toHaveProperty("base");
  });

  it("says first which ids the turn's messages are saved under", async () => {
    vi.stubEnv("BENTO_MAN_MOCK", "1");
    const request = new Request("http://localhost/api/chat", { method: "POST", body: JSON.stringify({ tripId: "b8ca68c7-0e71-41b6-9e4c-3c244dc2e135", message: "plan" }) }) as NextRequest;
    const [first] = (await (await POST(request)).text()).split("\n\n").filter(Boolean).map((l) => JSON.parse(l.replace(/^data: /, "")));
    const { ids } = vi.mocked(runBentoMan).mock.calls.at(-1)![0];
    expect(first).toEqual({ type: "start", ...ids });
    expect(ids!.messageId).toMatch(/^[0-9a-f-]{36}$/);
    expect(ids!.replyId).toMatch(/^[0-9a-f-]{36}$/);
    expect(ids!.replyId).not.toBe(ids!.messageId);
  });

  it("gives the turn a deadline counted from the request's start", async () => {
    vi.stubEnv("BENTO_MAN_MOCK", "1");
    const before = Date.now();
    const request = new Request("http://localhost/api/chat", { method: "POST", body: JSON.stringify({ tripId: "b8ca68c7-0e71-41b6-9e4c-3c244dc2e135", message: "plan" }) }) as NextRequest;
    await (await POST(request)).text();
    const { deadline } = vi.mocked(runBentoMan).mock.calls.at(-1)![0];
    expect(deadline).toBeGreaterThanOrEqual(before + 75_000);
    expect(deadline).toBeLessThanOrEqual(Date.now() + 75_000);
  });

  it("calls a trip not theirs only when it isn't there, never for a failed read", async () => {
    vi.stubEnv("BENTO_MAN_MOCK", "1");
    vi.spyOn(console, "error").mockImplementation(() => {});
    const said = async (e: unknown) => {
      vi.mocked(runBentoMan).mockRejectedValueOnce(e);
      const request = new Request("http://localhost/api/chat", { method: "POST", body: JSON.stringify({ tripId: "b8ca68c7-0e71-41b6-9e4c-3c244dc2e135", message: "plan" }) }) as NextRequest;
      // After the turn's ids, the one thing said.
      return JSON.parse((await (await POST(request)).text()).trim().split("\n\n").at(-1)!.replace(/^data: /, ""));
    };
    expect(await said(new TripNotFoundError())).toEqual({ type: "error", message: copy.server.notYourTrip });
    expect(await said(new Error("database down"))).toEqual({ type: "error", message: copy.server.failed });
  });
});
