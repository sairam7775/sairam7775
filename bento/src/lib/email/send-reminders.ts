import type { SupabaseClient } from "@supabase/supabase-js";
import { copy } from "@/copy";
import { stopLink, stopToken } from "./reminder-link";
import { reminderEmail, type ReminderFacts, type ReminderKind } from "./trip-reminder";
import { loadReminderFacts } from "./trip-reminder-load";

/** Sends the trip reminders due today (the cron route, /api/cron/trip-reminders).
 *
 *  Nothing is sent unless BENTO_TRIP_REMINDERS is "on" (`remindersOn`), which
 *  the route checks first. Each reminder is read, then claimed
 *  (`claim_trip_reminder`, 0062: one row per trip and kind, so a retry or a
 *  second run at once sends nothing), then sent once through Resend. A
 *  failed send is recorded as failed and never retried, as the welcome
 *  isn't; a trip whose plan couldn't be read isn't claimed, so a later run
 *  may still send it while it is due. Logs carry counts and status codes
 *  only: never an address, a name, a trip or an account. */

/** A day's share of Resend's free 100 emails, leaving the rest for sign-ups
 *  and resets (docs/bento/50-operations/email-smtp.md). */
export const MAX_PER_RUN = 30;
/** Resend allows a few requests a second. */
const PAUSE_MS = 600;
const TIME_BUDGET_MS = 45_000;

export type DueReminder = { trip_id: string; user_id: string; email: string; kind: ReminderKind; start_date: string };
export type SendCounts = { due: number; sent: number; skipped: number; failed: number; left: number };

export function remindersOn(): boolean {
  return process.env.BENTO_TRIP_REMINDERS === "on";
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function sendTripReminders(deps: {
  /** The service-role client. */
  db: SupabaseClient;
  /** Today in Japan, "YYYY-MM-DD". */
  today: string;
  site: string;
  apiKey: string;
  loadFacts?: (db: SupabaseClient, due: DueReminder, today: string) => Promise<ReminderFacts>;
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
  const counts: SendCounts = { due: 0, sent: 0, skipped: 0, failed: 0, left: 0 };

  const { data, error } = await db.rpc("due_trip_reminders", { p_today: today, p_limit: MAX_PER_RUN });
  if (error) throw new Error(`due_trip_reminders: ${error.message}`);
  const rows = (data ?? []) as DueReminder[];
  counts.due = rows.length;

  const finish = async (d: DueReminder, status: "sent" | "failed") => {
    const { error: e } = await db.from("trip_reminder_sends").update({ status, finished_at: new Date().toISOString() }).eq("trip_id", d.trip_id).eq("kind", d.kind);
    if (e) console.error("A trip reminder's outcome couldn't be recorded:", status);
  };

  for (const [i, d] of rows.entries()) {
    if (now() - started > budget) {
      counts.left = rows.length - i;
      console.error("Trip reminders ran out of time; the rest wait for the next run:", counts.left);
      break;
    }
    const token = stopToken(d.user_id);
    const stop = stopLink(site, d.user_id);
    if (!token || !stop) {
      counts.left = rows.length - i;
      console.error("Trip reminders need a key to sign their stop link (BENTO_AUTH_SECRET or SUPABASE_SERVICE_ROLE_KEY); none were sent.");
      break;
    }

    let facts: ReminderFacts;
    try {
      facts = await load(db, d, today);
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
    if (claim.data !== true) {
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
            "List-Unsubscribe": `<${site}/api/reminders/stop?t=${encodeURIComponent(token)}>`,
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          },
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (res.ok) {
        counts.sent += 1;
        await finish(d, "sent");
      } else {
        counts.failed += 1;
        // The reply can repeat the address, so only its status is logged.
        console.error("A trip reminder wasn't sent: Resend answered", res.status);
        await finish(d, "failed");
      }
    } catch (e) {
      counts.failed += 1;
      console.error("A trip reminder wasn't sent:", e instanceof Error ? e.name : "unknown error");
      await finish(d, "failed");
    }
    if (i < rows.length - 1) await sleep(deps.pauseMs ?? PAUSE_MS);
  }
  return counts;
}
