import { afterEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { globalMonthlyCapUsd, monthlyCapUsd, reserveProjectSpend, reserveSpend, SpendCapExceeded } from "../spend";
import { reasonOf } from "@/lib/analytics/client";
import { copy } from "@/copy";

/** A stand-in for the service-role client that answers the two RPCs. */
function fakeAdmin(row: Record<string, unknown> | null, settleError: { message: string } | null = null) {
  const calls: { fn: string; args: Record<string, unknown> }[] = [];
  const admin = {
    rpc: async (fn: string, args: Record<string, unknown>) => {
      calls.push({ fn, args });
      if (fn === "reserve_spend") return { data: row ? [row] : [], error: null };
      return { data: null, error: settleError };
    },
  } as unknown as SupabaseClient;
  return { admin, calls };
}

const granted = { reservation_id: 7, refused: null, user_spent: "1.5", global_spent: "9" };

afterEach(() => vi.unstubAllEnvs());

describe("caps", () => {
  it("default to $20 per user and $50 overall, and ignore nonsense", () => {
    expect(monthlyCapUsd()).toBe(20);
    expect(globalMonthlyCapUsd()).toBe(50);
    vi.stubEnv("BENTO_MONTHLY_SPEND_CAP_USD", "-3");
    vi.stubEnv("BENTO_GLOBAL_MONTHLY_SPEND_CAP_USD", "abc");
    expect(monthlyCapUsd()).toBe(20);
    expect(globalMonthlyCapUsd()).toBe(50);
  });
});

describe("reserveSpend", () => {
  it("sends the estimate and both caps to the database, which decides", async () => {
    vi.stubEnv("BENTO_MONTHLY_SPEND_CAP_USD", "8");
    vi.stubEnv("BENTO_GLOBAL_MONTHLY_SPEND_CAP_USD", "30");
    const { admin, calls } = fakeAdmin(granted);
    await reserveSpend("u1", "chat", 0.85, admin);
    expect(calls[0]).toEqual({
      fn: "reserve_spend",
      args: { p_user: "u1", p_kind: "chat", p_estimate: 0.85, p_user_cap: 8, p_global_cap: 30 },
    });
  });

  it("refuses when the user's own cap is reached", async () => {
    const { admin } = fakeAdmin({ reservation_id: null, refused: "user", user_spent: "20.1", global_spent: "25" });
    const err = await reserveSpend("u1", "chat", 0.5, admin).catch((e) => e);
    expect(err).toBeInstanceOf(SpendCapExceeded);
    expect(err.scope).toBe("user");
    expect(err.status).toEqual({ spentUsd: 20.1, capUsd: 20 });
  });

  it("refuses when the shared budget is used up, without blaming the user", async () => {
    const { admin } = fakeAdmin({ reservation_id: null, refused: "global", user_spent: "0.5", global_spent: "50" });
    const err = await reserveSpend("u1", "parse", 0.5, admin).catch((e) => e);
    expect(err).toBeInstanceOf(SpendCapExceeded);
    expect(err.scope).toBe("global");
    expect(err.message).not.toMatch(/\$0\.50/);
  });

  it("fails closed when the database errors or answers nothing", async () => {
    const broken = { rpc: async () => ({ data: null, error: new Error("db down") }) } as unknown as SupabaseClient;
    await expect(reserveSpend("u1", "chat", 0.5, broken)).rejects.toThrow("db down");
    await expect(reserveSpend("u1", "chat", 0.5, fakeAdmin(null).admin)).rejects.toThrow(/no row/);
  });
});

describe("settle", () => {
  it("swaps the estimate for the real usage, once", async () => {
    const { admin, calls } = fakeAdmin(granted);
    const hold = await reserveSpend("u1", "chat", 0.5, admin);
    const usage = { model: "claude-opus-5", inputTokens: 1000, outputTokens: 200, cachedTokens: 50, costUsd: 0.012 };
    await hold.settle(usage);
    await hold.settle(usage);
    const settles = calls.filter((c) => c.fn === "settle_spend");
    expect(settles).toHaveLength(1);
    expect(settles[0].args).toMatchObject({ p_id: 7, p_input_tokens: 1000, p_output_tokens: 200, p_cost: 0.012 });
  });

  it("a call that never reached the model settles with zero tokens, so it leaves nothing", async () => {
    const { admin, calls } = fakeAdmin(granted);
    await (await reserveSpend("u1", "parse", 0.5, admin)).settle(null);
    expect(calls.at(-1)?.args).toMatchObject({ p_id: 7, p_input_tokens: 0, p_output_tokens: 0, p_cost: 0 });
  });

  it("a failed settle doesn't throw into the response", async () => {
    vi.useFakeTimers();
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { admin } = fakeAdmin(granted, { message: "boom" });
    const hold = await reserveSpend("u1", "chat", 0.5, admin);
    const settled = hold.settle(null);
    await vi.runAllTimersAsync();
    await expect(settled).resolves.toBeUndefined();
    spy.mockRestore();
    vi.useRealTimers();
  });
});

describe("settle when the database fails", () => {
  /** settle_spend answers with these errors in turn, then succeeds; each
   *  answer may take `ms` (fake time). */
  function flaky(failures: number, ms = 0) {
    const calls: Record<string, unknown>[] = [];
    let left = failures;
    const admin = {
      rpc: async (fn: string, args: Record<string, unknown>) => {
        if (fn === "reserve_spend") return { data: [granted], error: null };
        calls.push(args);
        if (ms) await new Promise((r) => setTimeout(r, ms));
        if (left > 0) {
          left--;
          return { data: null, error: { message: "connection reset" } };
        }
        return { data: null, error: null };
      },
    } as unknown as SupabaseClient;
    return { admin, calls };
  }
  const usage = { model: "gemini-3.8-flash", inputTokens: 1000, outputTokens: 200, cachedTokens: 0, costUsd: 0.0023 };

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("a settlement that fails twice and then works is sent three times and recorded once", async () => {
    vi.useFakeTimers();
    const { admin, calls } = flaky(2);
    const hold = await reserveSpend("u1", "chat", 0.5, admin);
    const settled = hold.settle(usage);
    await vi.runAllTimersAsync();
    await settled;
    expect(calls).toHaveLength(3);
    // The same figures every time, so whichever try the database applied,
    // the others change nothing (settle_spend only touches a live hold).
    for (const c of calls) expect(c).toMatchObject({ p_id: 7, p_model: "gemini-3.8-flash", p_input_tokens: 1000, p_cost: 0.0023 });
    // Done now: a second call sends nothing.
    await hold.settle(usage);
    expect(calls).toHaveLength(3);
  });

  it("gives up after three tries, says so, and leaves the hold counting", async () => {
    vi.useFakeTimers();
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { admin, calls } = flaky(5);
    const hold = await reserveSpend("u1", "chat", 0.5, admin);
    const settled = hold.settle(usage);
    await vi.runAllTimersAsync();
    await expect(settled).resolves.toBeUndefined();
    expect(calls).toHaveLength(3);
    expect(spy).toHaveBeenCalledWith("settle_spend failed", "connection reset");
  });

  it("after a failed round, a later call sends nothing: no second round, and no wiping the real cost", async () => {
    vi.useFakeTimers();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { admin, calls } = flaky(3);
    const hold = await reserveSpend("u1", "chat", 0.5, admin);
    const first = hold.settle(usage);
    await vi.runAllTimersAsync();
    await first;
    expect(calls).toHaveLength(3);
    // The chat route gives back an unused first hold with null at the end of
    // every turn (route.ts, in its finally). A second round there could take
    // the route past its maxDuration, and null would wipe the real cost: the
    // hold stays counting at its estimate instead.
    const later = hold.settle(null);
    await vi.runAllTimersAsync();
    await expect(later).resolves.toBeUndefined();
    expect(calls).toHaveLength(3);
  });

  it("pauses 250 ms, then 1 s, between tries", async () => {
    vi.useFakeTimers();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { admin, calls } = flaky(5);
    const hold = await reserveSpend("u1", "chat", 0.5, admin);
    const settled = hold.settle(usage);
    await vi.advanceTimersByTimeAsync(0);
    expect(calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(249);
    expect(calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(calls).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(999);
    expect(calls).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(calls).toHaveLength(3);
    await settled;
  });

  it("two calls at once share one settlement", async () => {
    vi.useFakeTimers();
    const { admin, calls } = flaky(1);
    const hold = await reserveSpend("u1", "chat", 0.5, admin);
    const both = Promise.all([hold.settle(usage), hold.settle(null)]);
    await vi.runAllTimersAsync();
    await both;
    expect(calls).toHaveLength(2);
    expect(calls[1]).toMatchObject({ p_input_tokens: 1000 });
  });

  it("starts no new try once a slow one has used the time a settlement may take", async () => {
    vi.useFakeTimers();
    vi.spyOn(console, "error").mockImplementation(() => {});
    // A try that waited out most of the write limit: retrying would push the
    // chat turn past its deadline (chat.ts, TURN_DEADLINE_MS).
    const { admin, calls } = flaky(5, 6_000);
    const hold = await reserveSpend("u1", "chat", 0.5, admin);
    const settled = hold.settle(usage);
    await vi.runAllTimersAsync();
    await settled;
    expect(calls).toHaveLength(1);
  });

  it("a client that throws instead of answering with an error is retried the same way", async () => {
    vi.useFakeTimers();
    let n = 0;
    const admin = {
      rpc: async (fn: string) => {
        if (fn === "reserve_spend") return { data: [granted], error: null };
        if (++n < 3) throw new Error("fetch failed");
        return { data: null, error: null };
      },
    } as unknown as SupabaseClient;
    const hold = await reserveSpend("u1", "chat", 0.5, admin);
    const settled = hold.settle(usage);
    await vi.runAllTimersAsync();
    await expect(settled).resolves.toBeUndefined();
    expect(n).toBe(3);
  });
});

describe("reserveProjectSpend", () => {
  it("holds against the project's cap alone, with no user", async () => {
    vi.stubEnv("BENTO_MONTHLY_SPEND_CAP_USD", "8");
    vi.stubEnv("BENTO_GLOBAL_MONTHLY_SPEND_CAP_USD", "30");
    const { admin, calls } = fakeAdmin(granted);
    await reserveProjectSpend("draft", 0.2, admin);
    expect(calls[0]).toEqual({
      fn: "reserve_spend",
      args: { p_user: null, p_kind: "draft", p_estimate: 0.2, p_user_cap: 30, p_global_cap: 30 },
    });
  });

  it("refuses as the shared budget when it is used up", async () => {
    const { admin } = fakeAdmin({ reservation_id: null, refused: "user", user_spent: "50", global_spent: "50" });
    const err = await reserveProjectSpend("draft", 0.2, admin).catch((e) => e);
    expect(err).toBeInstanceOf(SpendCapExceeded);
    expect(err.scope).toBe("global");
  });
});

describe("what a used-up budget says", () => {
  const MONTHS = /January|February|March|April|May|June|July|August|September|October|November|December/;

  it.each([
    ["user", "capUser", { reservation_id: null, refused: "user", user_spent: "20.1", global_spent: "25" }],
    ["global", "capGlobal", { reservation_id: null, refused: "global", user_spent: "0.5", global_spent: "50" }],
  ] as const)("the %s cap: used up for now, when it can come back, and what still works, in plain words", async (scope, line, row) => {
    const err = await reserveSpend("u1", "chat", 0.5, fakeAdmin(row).admin).catch((e) => e);
    expect(err.scope).toBe(scope);
    // Also true when some is left but not enough for a long conversation's call.
    expect(err.message).toMatch(/^Not enough of .*budget is left this month for this/);
    // A hold still running elsewhere counts until it settles, so it may come
    // back in minutes; otherwise when the budget's month starts again.
    expect(err.message).toContain("It may be back in a few minutes; if not, the budget starts fresh on the 1st of each month, at 09:00 Japan time.");
    // No single date, so none can be a month late at the turn of a month.
    expect(err.message).not.toMatch(MONTHS);
    // Only what needs no model: "Read it" can be refused by the same budget.
    expect(err.message).toContain("These still work:");
    expect(err.message).not.toMatch(/Everything else/);
    expect(err.message).toContain("Add a place");
    expect(err.message).toContain("Download plan");
    // Its route needs Bento Man, so it isn't offered as still working.
    expect(err.message).not.toMatch(/Plan a Japan trip/);
    // No sums of money: the traveller pays nothing for Bento Man.
    expect(err.message).not.toMatch(/\$|cap/);
    // Analytics name the line, never send the sentence.
    expect(reasonOf(err.message, copy.server)).toBe(line);
  });

  it("says the hour the budget's month starts in Japan, true on both sides of that moment", () => {
    // 0052 counts from date_trunc('month', now(), 'UTC'): midnight UTC, whatever the database's timezone.
    for (const at of ["2026-12-31T23:59:59Z", "2027-01-01T00:00:00Z"]) {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date(at));
      expect(new SpendCapExceeded("user", { spentUsd: 20, capUsd: 20 }).message).toBe(copy.server.capUser);
      vi.useRealTimers();
    }
    const start = new Date("2027-01-01T00:00:00Z");
    expect(start.toLocaleString("en-GB", { timeZone: "Asia/Tokyo", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false })).toBe("1, 09:00");
    // An hour before it, in Japan it is already the 1st: "next month" would
    // read as February, so no line says it.
    expect(new Date(start.getTime() - 3_600_000).toLocaleDateString("en-GB", { timeZone: "Asia/Tokyo", day: "numeric", month: "long" })).toBe("1 January");
    for (const line of [copy.server.capUser, copy.server.capGlobal, copy.server.readerCapped]) {
      expect(line).toContain("on the 1st of each month, at 09:00 Japan time");
      expect(line).not.toMatch(/next month|new month/);
    }
  });

  it("the booking reader's line is named for analytics too, and names no month", () => {
    expect(reasonOf(copy.server.readerCapped, copy.server)).toBe("readerCapped");
    expect(copy.server.readerCapped).not.toMatch(MONTHS);
  });
});
