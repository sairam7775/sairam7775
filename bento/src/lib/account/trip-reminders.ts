import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays } from "@/lib/vault/gaps";

/** Whether an account wants trip reminder emails (0062): a switch in
 *  Settings → Privacy & data, off until the traveller turns it on there or
 *  through the offer on a trip page. Kept in `trip_reminder_choices`, written
 *  only through `set_trip_reminders()`, which records when (the database's
 *  time), where and the words shown (`copy.tripReminders.consent`), and
 *  keeps the last yes after it is turned off. Sending is
 *  lib/email/send-reminders.ts. */

/** The offer's "No thanks", kept with the trip's other dismissals, as the
 *  arrival list's ticks are: never a gap. */
export const REMINDER_OFFER_KEY = "reminders:offer";

export type TripReminders = { on: boolean };

/** The account's answer; null when it can't be read, including before 0062
 *  is applied, so nothing is shown or offered. */
export async function readTripReminders(db: SupabaseClient, userId: string): Promise<TripReminders | null> {
  const { data, error } = await db.from("trip_reminder_choices").select("enabled").eq("user_id", userId).maybeSingle();
  if (error) {
    console.warn("Trip reminder choice couldn't be read:", error.code ?? "unknown");
    return null;
  }
  return { on: data?.enabled === true };
}

/** Whether a trip page offers them: reminders off (and readable), the trip
 *  dated and starting after tomorrow, the offer not waved away. */
export function reminderOfferShown(input: { reminders: TripReminders | null; start: string | null; today: string; dismissed: ReadonlySet<string> }): boolean {
  if (!input.reminders || input.reminders.on || !input.start) return false;
  if (input.dismissed.has(REMINDER_OFFER_KEY)) return false;
  return input.start > addDays(input.today, 1);
}
