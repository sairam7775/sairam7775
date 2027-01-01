import { pausedRoute } from "@/lib/maintenance/guard";
import { NextResponse } from "next/server";
import { remindersOn, sendTripReminders } from "@/lib/email/send-reminders";
import { tokyoToday } from "@/lib/japan-date";
import { bearerMatches } from "@/lib/security/bearer";
import { createAdminClient } from "@/lib/supabase/admin";

export const maxDuration = 60;

/** Daily: the trip reminders due today, by Japan's date (vercel.json).
 *  Does nothing, and reads nothing, unless BENTO_TRIP_REMINDERS is "on"
 *  (docs/bento/50-operations/email-smtp.md). */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({}, { status: 503 });
  if (!bearerMatches(request.headers.get("authorization"), secret)) return NextResponse.json({}, { status: 401 });
  // Paused by the emergency switch: nothing is read, claimed or sent. A
  // week-before reminder is sent on a later day (its window is 3 to 7 days
  // before); a day-before reminder due today is not sent.
  const paused = pausedRoute("/api/cron/trip-reminders");
  if (paused) return paused;
  if (!remindersOn()) return NextResponse.json({ off: true });

  const apiKey = process.env.BENTO_RESEND_API_KEY;
  if (!apiKey) {
    console.error("Trip reminders are on but BENTO_RESEND_API_KEY is not set; none were sent.");
    return NextResponse.json({}, { status: 503 });
  }
  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://bentoman.app").replace(/\/+$/, "");
  try {
    const counts = await sendTripReminders({ db: createAdminClient(), today: tokyoToday(), site, apiKey });
    return NextResponse.json(counts);
  } catch (error) {
    console.error("The trip reminder run failed.", error instanceof Error ? error.message : "unknown error");
    return NextResponse.json({}, { status: 500 });
  }
}
