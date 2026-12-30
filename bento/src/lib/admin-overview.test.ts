import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adminOverview } from "./admin-overview";
import { copy } from "@/copy";

/** A stand-in for the service-role client: counts, the two spend reads and
 *  an empty admin list. `holds` is what unsettled_spend_holds answers. */
function fakeDb(holds: { data: unknown; error: { message: string; code?: string } | null }) {
  const rpcs: string[] = [];
  const query = (result: unknown) => {
    const q = { select: () => q, eq: () => q, order: () => q, then: (ok: (v: unknown) => unknown) => Promise.resolve(result).then(ok) };
    return q;
  };
  const db = {
    from: (table: string) => query(table === "app_admins" ? { data: [], error: null } : { count: 4, error: null }),
    rpc: async (fn: string) => {
      rpcs.push(fn);
      if (fn === "spend_since_month_start") return { data: "3.5", error: null };
      if (fn === "unsettled_spend_holds") return holds;
      return { data: null, error: { message: `unknown ${fn}` } };
    },
    auth: { admin: { getUserById: async () => ({ data: { user: null } }) } },
  } as unknown as SupabaseClient;
  return { db, rpcs };
}

describe("adminOverview: holds left unsettled", () => {
  it("shows how many holds were never settled this month and what they hold", async () => {
    const { db, rpcs } = fakeDb({ data: [{ holds: 3, held_usd: "0.72" }], error: null });
    const o = await adminOverview(db);
    expect(rpcs).toContain("unsettled_spend_holds");
    expect(o.unsettled).toEqual({ holds: 3, heldUsd: 0.72 });
    expect(o.spentUsd).toBe(3.5);
  });

  it("none is a real zero", async () => {
    const { db } = fakeDb({ data: [{ holds: 0, held_usd: "0" }], error: null });
    expect((await adminOverview(db)).unsettled).toEqual({ holds: 0, heldUsd: 0 });
  });

  it("before the database change (no such function) it is unknown, never zero, and the rest still shows", async () => {
    const { db } = fakeDb({ data: null, error: { code: "PGRST202", message: "Could not find the function public.unsettled_spend_holds" } });
    const o = await adminOverview(db);
    expect(o.unsettled).toBeNull();
    expect(o.spentUsd).toBe(3.5);
    expect(o.toCheck).toBe(4);
  });

  it("an answer without a row is unknown too", async () => {
    const { db } = fakeDb({ data: [], error: null });
    expect((await adminOverview(db)).unsettled).toBeNull();
  });

  it("the admin page says it in plain words: none, one, several, or couldn't be read", () => {
    const t = copy.settings.admin.spend;
    expect(t.unsettled(0, "0.00")).toBe("Every AI call this month has recorded what it cost.");
    expect(t.unsettled(1, "0.24")).toBe("1 AI call this month never recorded what it cost, so the $0.24 set aside for it counts in full until the month ends.");
    expect(t.unsettled(3, "0.72")).toBe("3 AI calls this month never recorded what they cost, so the $0.72 set aside for them counts in full until the month ends.");
    expect(t.unsettledUnavailable).not.toMatch(/\b0\b|none/i);
  });
});
