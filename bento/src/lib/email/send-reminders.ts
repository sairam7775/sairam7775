import type { SupabaseClient } from "@supabase/supabase-js";
import { copy } from "@/copy";
import { stopLink, stopToken } from "./reminder-link";
import { reminderEmail, type ReminderFacts, type ReminderKind } from "./trip-reminder";
import { loadReminderFacts } from "./trip-reminder-load";
import type { Graph } from "@/lib/transit/graph";
import { readGraphWith } from "@/lib/transit/load";

/** Sends the trip reminders due today (the cron route, /api/cron/trip-reminders).
 *
 *  Nothing is sent unless BENTO_TRIP_REMINDERS is "on" (`remindersOn`), which
 *  the route checks first. Each reminder is read, then claimed
 *  (`claim_trip_reminder`, 0062: one row per trip and kind, so a retry or a
 *  second run at once sends nothing), marked as posting with the claim's
 *  token (`mark_trip_reminder`; if another run took the claim over, it
 *  isn't sent), then sent once through Resend. At most once matters more
 *  than arriving: only a 429 (Resend took nothing) is marked 'retry', and
 *  a later run may try it again while it is due, up to three tries; a 5xx,
 *  a refusal, or a request that got no answer (any of which may follow an
 *  email that went) is 'failed' and never sent again. A trip whose plan couldn't be read isn't
 *  claimed, so a later run may still send it. A reminder is started only
 *  while a whole one still fits in the time budget. Logs carry counts and
 *  status codes only: never an address, a name, a trip or an account. */

/** A day's share of Resend's free 100 emails, leaving the rest for sign-ups
 *  and resets (docs/bento/50-operations/email-smtp.md). */
export const MAX_PER_RUN = 30;
/** Resend allows a few requests a second. */
const PAUSE_MS = 600;
/** Every step has a limit of its own, so one run can't pass the route's 60
 *  seconds: reading a plan, each database call (the admin client would wait
 *  up to 15 s), and Resend. A reminder is started only while a whole one
 *  (ITEM_MAX_MS) fits in the budget; the list read comes first, inside it. A
 *  call cut off may still land in the database: a claim then waits 30
 *  minutes to be taken over, and a posting mark leaves it unsent, never
 *  sent twice. */
export const LOAD_MAX_MS = 7_000;
export const CALL_MAX_MS = 3_000;
export const SEND_MAX_MS = 8_000;
export const ITEM_MAX_MS = LOAD_MAX_MS + 3 * CALL_MAX_MS + SEND_MAX_MS;
export const TIME_BUDGET_MS = 50_000;

export type DueReminder = { trip_id: string; user_id: string; email: string; kind: ReminderKind; start_date: string };
export type SendCounts = { due: number; sent: number; skipped: number; failed: number; retry: number; left: number };

export { remindersOn } from "@/lib/account/trip-reminders";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function sendTripReminders(deps: {
  /** The service-role client. */
  db: SupabaseClient;
  /** Today in Japan, "YYYY-MM-DD". */
  today: string;
  site: string;
  apiKey: string;
  loadFacts?: (db: SupabaseClient, due: DueReminder, today: string, graphSource: () => Promise<Graph>) => Promise<ReminderFacts>;
  fetch?: typeof fetch;
  pauseMs?: number;
  now?: () => number;
  budgetMs?: number;
  /** The limit on each database call (tests make it short). */
  callMaxMs?: number;
}): Promise<SendCounts> {
  const { db, today, site } = deps;
  const load = deps.loadFacts ?? loadReminderFacts;
  const send = deps.fetch ?? fetch;
  const now = deps.now ?? Date.now;
  const started = now();
  const budget = deps.budgetMs ?? TIME_BUDGET_MS;
  const callMax = deps.callMaxMs ?? CALL_MAX_MS;
  /** A database call's answer, or a failure once its limit passes. */
  const call = <T>(p: PromiseLike<T>, ms = callMax): Promise<T> => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    return Promise.race([
      Promise.resolve(p),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("TimeoutError")), ms); }),
    ]).finally(() => clearTimeout(timer));
  };
  const counts: SendCounts = { due: 0, sent: 0, skipped: 0, failed: 0, retry: 0, left: 0 };
  // The train network, read once this run with the service-role client.
  let network: Promise<Graph> | null = null;
  const graphSource = () => (network ??= readGraphWith(db).catch((e: unknown) => { network = null; throw e; }));

  const { data, error } = await call(db.rpc("due_trip_reminders", { p_today: today, p_limit: MAX_PER_RUN }), 2 * callMax);
  if (error) throw new Error(`due_trip_reminders: ${error.message}`);
  const rows = (data ?? []) as DueReminder[];
  counts.due = rows.length;

  const mark = async (d: DueReminder, claim: string, status: "posting" | "sent" | "failed" | "retry"): Promise<boolean> => {
    const res = await call(db.rpc("mark_trip_reminder", { p_trip: d.trip_id, p_kind: d.kind, p_claim: claim, p_status: status })).catch(() => null);
    if (!res || res.error) console.error("A trip reminder's step couldn't be recorded:", status);
    return !!res && !res.error && res.data === true;
  };

  for (const [i, d] of rows.entries()) {
    if (now() - started + ITEM_MAX_MS >= budget) {
      counts.left = rows.length - i;
      console.error("Trip reminders ran out of time; the rest wait for the next run:", counts.left);
      break;
    }
    const stopTokenValue = stopToken(d.user_id);
    const stop = stopLink(site, d.user_id);
    if (!stopTokenValue || !stop) {
      counts.left = rows.length - i;
      console.error("Trip reminders need a key to sign their stop link (BENTO_AUTH_SECRET or SUPABASE_SERVICE_ROLE_KEY); none were sent.");
      break;
    }

    let facts: ReminderFacts;
    try {
      facts = await call(load(db, d, today, graphSource), LOAD_MAX_MS);
    } catch (e) {
      counts.failed += 1;
      console.error("A trip reminder's plan couldn't be read; it isn't claimed:", e instanceof Error ? e.name : "unknown error");
      continue;
    }
    if (facts.start !== d.start_date) {
      counts.skipped += 1;
      continue;
    }

    const claim = await call(db.rpc("claim_trip_reminder", { p_trip: d.trip_id, p_kind: d.kind, p_start: d.start_date, p_today: today })).catch(() => ({ data: null, error: { message: "timed out" } }));
    if (claim.error) {
      counts.failed += 1;
      counts.left = rows.length - i - 1;
      console.error("A trip reminder couldn't be claimed; stopping this run.");
      break;
    }
    const token = typeof claim.data === "string" ? claim.data : null;
    if (!token) {
      counts.skipped += 1;
      continue;
    }
    // After this the reminder is never claimed again, so it goes at most once.
    if (!(await mark(d, token, "posting"))) {
      counts.skipped += 1;
      continue;
    }

    const email = reminderEmail(site, d.kind, facts, stop);
    try {
      const res = await send("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${deps.apiKey}`,
          "Content-Type": "application/json",
          "Idempotency-Key": `trip-reminder/${d.trip_id}/${d.kind}`,
        },
        body: JSON.stringify({
          from: `${copy.emails.brand} <${copy.legal.contact}>`,
          to: [d.email],
          ...email,
          headers: {
            "List-Unsubscribe": `<${site}/api/reminders/stop?t=${encodeURIComponent(stopTokenValue)}>`,
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          },
        }),
        signal: AbortSignal.timeout(SEND_MAX_MS),
      });
      if (res.ok) {
        counts.sent += 1;
        await mark(d, token, "sent");
      } else {
        // Only a 429 says Resend took nothing: a later run may try again. A
        // 5xx may follow an email that went (its idempotency key lasts about
        // a day, and the next run can be later), so it is never tried again.
        const later = res.status === 429;
        if (later) counts.retry += 1;
        else counts.failed += 1;
        // The reply can repeat the address, so only its status is logged.
        console.error("A trip reminder wasn't sent: Resend answered", res.status);
        await mark(d, token, later ? "retry" : "failed");
      }
    } catch (e) {
      // No answer: it may have gone, so it is never tried again.
      counts.failed += 1;
      console.error("A trip reminder got no answer from Resend:", e instanceof Error ? e.name : "unknown error");
      await mark(d, token, "failed");
    }
    if (i < rows.length - 1) await sleep(deps.pauseMs ?? PAUSE_MS);
  }
  return counts;
}
