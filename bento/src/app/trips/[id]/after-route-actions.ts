"use server";

import { refuseWhilePaused } from "@/lib/maintenance/guard";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { dbErrorMessage } from "@/lib/friendly-errors";
import { clearError } from "@/lib/clear-error";
import { BOOKINGS_ASKED_KEY } from "@/lib/trips/after-route";
import { copy } from "@/copy";

const Answer = z.object({ tripId: z.string().uuid(), answer: z.enum(["add", "skip"]) });

/** The chat's one question after a first route, "Have you booked anything
 *  yet?" (lib/trips/after-route.ts). Either answer is kept for the trip, so
 *  it is never asked again: "Add a booking" then opens the form on
 *  Bookings (its Back to planning your days leads back, where the chat
 *  goes on to the places), and "Not yet" stays on the plan. The key is
 *  fixed here, never taken from the page. */
export async function answerBookingsAsk(formData: FormData) {
  await refuseWhilePaused();
  const parsed = Answer.safeParse({ tripId: formData.get("tripId"), answer: formData.get("answer") });
  const raw = formData.get("tripId");
  if (!parsed.success) redirect(typeof raw === "string" && z.string().uuid().safeParse(raw).success ? `/trips/${raw}` : "/trips");
  const { tripId, answer } = parsed.data;

  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/sign-in");
  // RLS would refuse a trip that isn't theirs; this says where to go instead.
  // A read that failed is said on the plan, never taken for a missing trip.
  const { data: trip, error: readError } = await db.from("trips").select("id").eq("id", tripId).maybeSingle();
  if (readError) redirect(`/trips/${tripId}?error=${encodeURIComponent(dbErrorMessage(readError, copy.chat.afterRoute.doingSave))}`);
  if (!trip) redirect("/trips");

  const { error } = await db.from("gap_dismissals").upsert({ trip_id: tripId, gap_key: BOOKINGS_ASKED_KEY, note: null }, { onConflict: "trip_id,gap_key" });
  if (error) redirect(`/trips/${tripId}?error=${encodeURIComponent(dbErrorMessage(error, copy.chat.afterRoute.doingSave))}`);
  revalidatePath(`/trips/${tripId}`);
  if (answer === "add") redirect(`/trips/${tripId}/vault?add=flight#add-booking`);
  await clearError(`/trips/${tripId}`);
}
