import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SpendCapExceeded } from "@/lib/guards/spend";
import { callBoundUsd } from "../../cost";
import { MemoryStore } from "../../store.memory";
import { runBentoMan } from "../../chat";
import { evalSpend } from "../spend";

function fakeAdmin(row: Record<string, unknown>) {
  const calls: { fn: string; args: Record<string, unknown> }[] = [];
  const admin = {
    rpc: async (fn: string, args: Record<string, unknown>) => {
      calls.push({ fn, args });
      if (fn === "reserve_spend") return { data: [row], error: null };
      return { data: null, error: null };
    },
  } as unknown as SupabaseClient;
  return { admin, calls };
}
const granted = { reservation_id: 7, refused: null, user_spent: "0", global_spent: "1" };

describe("evalSpend (Q14)", () => {
  it("holds each eval call against the project's cap as kind eval, sized like a chat call", async () => {
    const { admin, calls } = fakeAdmin(granted);
    await evalSpend(admin, "gemini-3.1-flash-lite").hold(5000);
    expect(calls[0].fn).toBe("reserve_spend");
    expect(calls[0].args).toMatchObject({ p_user: null, p_kind: "eval", p_estimate: callBoundUsd("gemini-3.1-flash-lite", "chat", 5000) });
  });

  it("records what an eval turn really cost in api_usage", async () => {
    const { admin, calls } = fakeAdmin(granted);
    const provider = {
      model: "gemini-3.1-flash-lite",
      call: async () => ({
        text: "Hello.",
        toolCalls: [],
        stopReason: "end" as const,
        usage: { inputTokens: 1000, outputTokens: 20, cacheReadTokens: 0, cacheWriteTokens: 0 },
        model: "gemini-3.1-flash-lite",
      }),
    };
    await runBentoMan({ store: new MemoryStore({}), provider, today: "2026-09-15", message: "hi", persist: false, spend: evalSpend(admin, provider.model) });
    const settle = calls.find((c) => c.fn === "settle_spend");
    expect(settle?.args).toMatchObject({ p_id: 7, p_model: "gemini-3.1-flash-lite", p_input_tokens: 1000, p_output_tokens: 20 });
  });

  it("refuses when the shared budget is used up, and remembers it", async () => {
    const { admin } = fakeAdmin({ reservation_id: null, refused: "global", user_spent: "0", global_spent: "50" });
    const spend = evalSpend(admin, "gemini-3.1-flash-lite");
    expect(spend.capped).toBe(false);
    await expect(spend.hold(5000)).rejects.toBeInstanceOf(SpendCapExceeded);
    expect(spend.capped).toBe(true);
  });

  it("remembers a refusal between tool rounds, which the turn absorbs", async () => {
    // The first hold is granted; the second (after a tool round) is refused.
    let n = 0;
    const admin = {
      rpc: async (fn: string) => {
        if (fn !== "reserve_spend") return { data: null, error: null };
        n++;
        return { data: [n === 1 ? granted : { reservation_id: null, refused: "global", user_spent: "0", global_spent: "50" }], error: null };
      },
    } as unknown as SupabaseClient;
    const spend = evalSpend(admin, "gemini-3.1-flash-lite");
    const usage = { inputTokens: 1000, outputTokens: 20, cacheReadTokens: 0, cacheWriteTokens: 0 };
    const provider = {
      model: "gemini-3.1-flash-lite",
      call: async () => ({ text: "", toolCalls: [{ id: "t1", name: "get_trip", input: {} }], stopReason: "tool_use" as const, usage, model: "gemini-3.1-flash-lite" }),
    };
    const r = await runBentoMan({ store: new MemoryStore({}), provider, today: "2026-09-15", message: "hi", persist: false, spend });
    expect(r.text).toBeTruthy();
    expect(spend.capped).toBe(true);
  });
});
