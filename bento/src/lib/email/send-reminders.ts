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
 *  than arriving: a send Resend refused for now (429, 5xx) is marked
 *  'retry' and a later run may try it again while it is due, up to three
 *  tries; a refusal, or a request that got no answer (it may have gone), is
 *  'failed' and never sent again. A trip whose plan couldn't be read isn't
 *  claimed, so a later run may still send it. A reminder is started only
 *  while a whole one still fits in the time budget. Logs carry counts and
 *  status codes only: never an address, a name, a trip or an account. */

/** A day's share of Resend's free 100 emails, leaving the rest for sign-ups
 *  and resets (docs/bento/50-operations/email-smtp.md). */
export const MAX_PER_RUN = 30;
/** Resend allows a few requests a second. */
const PAUSE_MS = 600;
/** The run's budget, inside the route's 60-second limit, and the most one
 *  reminder can take (reading its plan, at most LOAD_MAX_MS, then Resend's
 *  8-second limit): a reminder is started only while a whole one fits. */
export const TIME_BUDGET_MS = 45_000;
export const ITEM_MAX_MS = 15_000;
const LOAD_MAX_MS = 7_000;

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
}): Promise<SendCounts> {
  const { db, today, site } = deps;
  const load = deps.loadFacts ?? loadReminderFacts;
  const send = deps.fetch ?? fetch;
  const now = deps.now ?? Date.now;
  const started = now();
  const budget = deps.budgetMs ?? TIME_BUDGET_MS;
  const counts: SendCounts = { due: 0, sent: 0, skipped: 0, failed: 0, retry: 0, left: 0 };
  // The train network, read once this run with the service-role client.
  let network: Promise<Graph> | null = null;
  const graphSource = () => (network ??= readGraphWith(db).catch((e: unknown) => { network = null; throw e; }));

  const { data, error } = await db.rpc("due_trip_reminders", { p_today: today, p_limit: MAX_PER_RUN });
  if (error) throw new Error(`due_trip_reminders: ${error.message}`);
  const rows = (data ?? []) as DueReminder[];
  counts.due = rows.length;

  const mark = async (d: DueReminder, claim: string, status: "posting" | "sent" | "failed" | "retry"): Promise<boolean> => {
    const { data: ok, error: e } = await db.rpc("mark_trip_reminder", { p_trip: d.trip_id, p_kind: d.kind, p_claim: claim, p_status: status });
    if (e) console.error("A trip reminder's step couldn't be recorded:", status);
    return !e && ok === true;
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
      let timer: ReturnType<typeof setTimeout> | undefined;
      facts = await Promise.race([
        load(db, d, today, graphSource),
        new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("TimeoutError")), LOAD_MAX_MS); }),
      ]).finally(() => clearTimeout(timer));
    } catch (e) {
      counts.failed += 1;
      console.error("A trip reminder's plan couldn't be read; it isn't claimed:", e instanceof Error ? e.name : "unknown error");
      continue;
    }
    if (facts.start !== d.start_date) {
      counts.skipped += 1;
      continue;
    }

    const claim = await db.rpc("claim_trip_reminder", { p_trip: d.trip_id, p_kind: d.kind, p_start: d.start_date, p_today: today });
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
        signal: AbortSignal.timeout(8000),
      });
      if (res.ok) {
        counts.sent += 1;
        await mark(d, token, "sent");
      } else {
        // Refused for now (too many, or Resend's own trouble): a later run may try again.
        const later = res.status === 429 || res.status >= 500;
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
