import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays } from "@/lib/vault/gaps";

/** Whether an account wants trip reminder emails (0062): a switch in
 *  Settings → Privacy & data, off until the traveller turns it on there or
 *  through the offer on a trip page. Kept in `trip_reminder_choices`, written
 *  only through `set_trip_reminders()`, which records when (the database's
 *  time), where and the words shown, by key (`REMINDER_CONSENT_KEY`, the
 *  words of `copy.tripReminders.consent`), and keeps the last yes after it
 *  is turned off. Sending is lib/email/send-reminders.ts.
 *
 *  Nothing here is read, shown or offered unless sending is on
 *  (`remindersOn`), so nobody can say yes to emails that never come. */

/** Trip reminders are on only when BENTO_TRIP_REMINDERS is exactly "on". */
export function remindersOn(): boolean {
  return process.env.BENTO_TRIP_REMINDERS === "on";
}

/** The key of the words the switch and the offer show; 0062 maps it to them. */
export const REMINDER_CONSENT_KEY = "consent-v1";

/** The offer's "No thanks", kept with the trip's other dismissals, as the
 *  arrival list's ticks are: never a gap. */
export const REMINDER_OFFER_KEY = "reminders:offer";

export type TripReminders = { on: boolean };

/** A database without 0062 (no such table): said once per server process. */
let saidNotReady = false;

/** The account's answer; null while sending is off, and when it can't be
 *  read (before 0062 is applied too), so nothing is shown or offered. */
export async function readTripReminders(db: SupabaseClient, userId: string): Promise<TripReminders | null> {
  if (!remindersOn()) return null;
  const { data, error } = await db.from("trip_reminder_choices").select("enabled").eq("user_id", userId).maybeSingle();
  if (error) {
    const missing = error.code === "42P01" || error.code === "PGRST205";
    if (!missing) console.warn("Trip reminder choice couldn't be read:", error.code ?? "unknown");
    else if (!saidNotReady) {
      saidNotReady = true;
      console.warn("Trip reminders are on but their table isn't there (migration 0062): no switch or offer is shown.");
    }
    return null;
  }
  return { on: data?.enabled === true };
}

/** What a trip page shows about reminders: the offer (reminders off and
 *  readable, the trip dated and starting after tomorrow, not waved away),
 *  or, right after turning them on and only if they really are on, which
 *  reminders will come for this trip (the week one only if 4 or more days
 *  are left: it is due 7 to 3 days before, and the next daily run may be
 *  tomorrow). */
export function reminderOffer(input: {
  reminders: TripReminders | null;
  start: string | null;
  today: string;
  dismissed: ReadonlySet<string>;
  justTurnedOn: boolean;
}): { show: "offer" } | { show: "done"; coming: "both" | "eve" } | null {
  if (!input.reminders || !input.start) return null;
  if (input.reminders.on) {
    if (!input.justTurnedOn || input.start <= input.today) return null;
    return { show: "done", coming: input.start >= addDays(input.today, 4) ? "both" : "eve" };
  }
  if (input.dismissed.has(REMINDER_OFFER_KEY)) return null;
  return input.start > addDays(input.today, 1) ? { show: "offer" } : null;
}
