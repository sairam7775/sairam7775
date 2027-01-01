import { NextResponse } from "next/server";
import { copy } from "@/copy";
import { readStopToken } from "@/lib/email/reminder-link";
import { createAdminClient } from "@/lib/supabase/admin";

/** The stop link in every trip reminder, signed out: turns off that
 *  account's trip reminders and nothing else (`stop_trip_reminders`, 0062,
 *  recorded as given from "email"). Two ways in, both POST, so a mail
 *  scanner opening links changes nothing:
 *  - the button on /reminders/stop (the token in the form), which then
 *    shows how it went there;
 *  - a mail app's one-click unsubscribe (RFC 8058: the token in the
 *    address, the body `List-Unsubscribe=One-Click`), answered in place.
 *  The token is the only key (lib/email/reminder-link.ts); it is never
 *  logged. */
export async function POST(request: Request) {
  const url = new URL(request.url);
  const form = await request.formData().catch(() => null);
  const oneClick = form?.get("List-Unsubscribe") === "One-Click";
  const token = (oneClick ? url.searchParams.get("t") : form?.get("t")) ?? null;
  const userId = readStopToken(typeof token === "string" ? token : null);

  let state: "done" | "bad" | "failed" = "bad";
  if (userId) {
    const { error } = await createAdminClient().rpc("stop_trip_reminders", { p_user: userId, p_wording: copy.tripReminders.stop.recorded });
    if (error) console.error("Turning trip reminders off from an email link failed.");
    state = error ? "failed" : "done";
  }

  if (oneClick) return new NextResponse(null, { status: state === "done" ? 200 : state === "bad" ? 400 : 500 });
  return NextResponse.redirect(new URL(`/reminders/stop?state=${state}`, url), 303);
}
