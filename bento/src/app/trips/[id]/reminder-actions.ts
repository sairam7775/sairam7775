"use server";

import { refuseWhilePaused } from "@/lib/maintenance/guard";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { copy } from "@/copy";
import { createClient } from "@/lib/supabase/server";
import { withNext } from "@/lib/safe-next";
import { REMINDER_CONSENT_KEY, remindersOn } from "@/lib/account/trip-reminders";

/** The trip page's offer: turns trip reminders on for the account (all its
 *  trips), recorded as given on a trip page with the words shown
 *  (set_trip_reminders, 0062). Only ever from the traveller's own press.
 *  "No thanks" is the arrival list's dismissal (`dismissGap`). */
export async function turnOnTripReminders(formData: FormData) {
  await refuseWhilePaused();
  const parsed = z.object({
    tripId: z.string().uuid(),
    day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined),
  }).safeParse({ tripId: formData.get("tripId"), day: formData.get("day") ?? undefined });
  if (!parsed.success) redirect("/trips");
  const { tripId, day } = parsed.data;
  const page = `/trips/${tripId}`;
  // Only while sending is on: nobody can say yes to emails that never come.
  if (!remindersOn()) redirect(`${page}?${new URLSearchParams({ error: copy.tripReminders.failed, ...(day ? { day } : {}) })}`);
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect(withNext("/sign-in", page));
  const { error } = await db.rpc("set_trip_reminders", { p_on: true, p_from: "trip", p_wording_key: REMINDER_CONSENT_KEY });
  if (error) {
    console.error("Turning trip reminders on from a trip failed:", error.message);
    redirect(`${page}?${new URLSearchParams({ error: copy.tripReminders.failed, ...(day ? { day } : {}) })}`);
  }
  revalidatePath(page);
  redirect(`${page}?${new URLSearchParams({ ...(day ? { day } : {}), note: "reminders-on" })}`);
}
