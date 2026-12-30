import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { copy } from "@/copy";

/** Risk E2 — an uncapped model bill on a personal card is the fastest way
 *  this project hurts its owner, and it is trivially preventable.
 *
 *  Two caps, both enforced server-side with a service-role client so a
 *  caller cannot talk its way past them: one per user, and one for the
 *  whole project (the owner's card is what is actually on the line).
 *
 *  A call RESERVES an estimate before it runs (`reserve_spend`, 0014), in
 *  a transaction that serialises every reservation, so parallel requests
 *  see each other's holds instead of all reading the same total. When the
 *  call ends, `settle()` swaps the estimate for the real cost. */

const DEFAULT_CAP_USD = 20;
const DEFAULT_GLOBAL_CAP_USD = 50;

function positiveEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  const parsed = raw ? Number(raw) : NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/** Per user, per calendar month. */
export function monthlyCapUsd(): number {
  return positiveEnv("BENTO_MONTHLY_SPEND_CAP_USD", DEFAULT_CAP_USD);
}

/** Everyone together, per calendar month. */
export function globalMonthlyCapUsd(): number {
  return positiveEnv("BENTO_GLOBAL_MONTHLY_SPEND_CAP_USD", DEFAULT_GLOBAL_CAP_USD);
}

export type SpendKind = "chat" | "parse" | "draft" | "eval";

export interface SpendStatus {
  spentUsd: number;
  capUsd: number;
}

export class SpendCapExceeded extends Error {
  constructor(readonly scope: "user" | "global", readonly status: SpendStatus) {
    // No sums of money: the traveller pays nothing for Bento Man. No date
    // either: a refusal may be another request's hold, gone in minutes.
    super(scope === "user" ? copy.server.capUser : copy.server.capGlobal);
    this.name = "SpendCapExceeded";
  }
}

export interface Settlement {
  model: string;
  inputTokens: number;
  outputTokens: number;
  cachedTokens?: number;
  costUsd: number;
}

/** How a settlement is retried. A try that fails fast (a dropped
 *  connection, a busy API) is tried again after a short pause; no new try
 *  starts once the window has passed, so with the last try's write limit
 *  (15 s, lib/supabase/timeout.ts) a settlement takes at most about 20 s,
 *  which the chat turn's deadline leaves room for (chat.ts). */
export const SETTLE_TRIES = 3;
export const SETTLE_PAUSES_MS = [250, 1_000];
export const SETTLE_RETRY_WINDOW_MS = 5_000;

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** A hold on the cap for one in-flight call. Settle it once: the first
 *  call's figures are the settlement, and later calls never change them.
 *  It counts as done only once the database has taken it; until then a
 *  later call tries the same figures again (a retry is safe because
 *  settle_spend only touches a hold that is still live). A call that never
 *  reached the model settles with zero tokens and leaves no trace. */
export class SpendReservation {
  private done = false;
  private wanted: Settlement | null | undefined;
  private running: Promise<void> | null = null;

  constructor(private readonly id: number, private readonly admin: SupabaseClient) {}

  async settle(usage: Settlement | null): Promise<void> {
    if (this.done) return;
    if (this.wanted === undefined) this.wanted = usage;
    this.running ??= this.send(this.wanted).finally(() => {
      this.running = null;
    });
    return this.running;
  }

  private async send(usage: Settlement | null): Promise<void> {
    const started = Date.now();
    let failure = "";
    for (let tryNo = 0; tryNo < SETTLE_TRIES; tryNo++) {
      if (tryNo > 0) {
        const wait = SETTLE_PAUSES_MS[tryNo - 1] ?? 0;
        if (Date.now() - started + wait > SETTLE_RETRY_WINDOW_MS) break;
        await pause(wait);
      }
      try {
        const { error } = await this.admin.rpc("settle_spend", {
          p_id: this.id,
          p_model: usage?.model ?? "none",
          p_input_tokens: usage?.inputTokens ?? 0,
          p_output_tokens: usage?.outputTokens ?? 0,
          p_cached_tokens: usage?.cachedTokens ?? 0,
          p_cost: usage?.costUsd ?? 0,
        });
        if (!error) {
          this.done = true;
          return;
        }
        failure = error.message;
      } catch (e) {
        failure = e instanceof Error ? e.message : String(e);
      }
    }
    // Unsettled, the estimate stays on the books until the month ends
    // (0052): the safe direction to fail in. Never let it break the response.
    console.error("settle_spend failed", failure);
  }
}

/** Call before every model request, with the most that one request can
 *  cost (`callBoundUsd`). The hold is granted only if the user's total AND
 *  the project's total, plus this hold, stay within their caps. Throws
 *  `SpendCapExceeded` rather than returning a flag, so a forgotten check
 *  cannot silently spend money. */
export async function reserveSpend(
  userId: string,
  kind: SpendKind,
  estimateUsd: number,
  admin: SupabaseClient = createAdminClient(),
): Promise<SpendReservation> {
  return reserve(userId, kind, estimateUsd, monthlyCapUsd(), admin);
}

/** The same hold for a call no traveller makes (an admin script drafting
 *  place backgrounds): it counts against the project's cap alone. With no
 *  user, reserve_spend's user total is the project total, so both caps are
 *  the project's and any refusal is the shared budget's. */
export async function reserveProjectSpend(
  kind: SpendKind,
  estimateUsd: number,
  admin: SupabaseClient = createAdminClient(),
): Promise<SpendReservation> {
  return reserve(null, kind, estimateUsd, globalMonthlyCapUsd(), admin);
}

async function reserve(
  userId: string | null,
  kind: SpendKind,
  estimateUsd: number,
  userCapUsd: number,
  admin: SupabaseClient,
): Promise<SpendReservation> {
  const { data, error } = await admin.rpc("reserve_spend", {
    p_user: userId,
    p_kind: kind,
    p_estimate: estimateUsd,
    p_user_cap: userCapUsd,
    p_global_cap: globalMonthlyCapUsd(),
  });
  // Fail closed, like the rate limiter.
  if (error) throw error;
  const row = (Array.isArray(data) ? data[0] : data) as
    | { reservation_id: number | null; refused: "user" | "global" | null; user_spent: number | string; global_spent: number | string }
    | undefined;
  if (!row) throw new Error("reserve_spend returned no row");

  if (row.refused && userId === null) throw new SpendCapExceeded("global", { spentUsd: Number(row.global_spent), capUsd: globalMonthlyCapUsd() });
  if (row.refused === "user") throw new SpendCapExceeded("user", { spentUsd: Number(row.user_spent), capUsd: monthlyCapUsd() });
  if (row.refused === "global") throw new SpendCapExceeded("global", { spentUsd: Number(row.global_spent), capUsd: globalMonthlyCapUsd() });
  if (row.reservation_id == null) throw new Error("reserve_spend neither reserved nor refused");

  return new SpendReservation(row.reservation_id, admin);
}
