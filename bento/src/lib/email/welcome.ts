import { copy } from "@/copy";
import { wantsNewsletter } from "@/lib/account/newsletter";
import { welcomeEmail } from "./emails";

/** How long after an address is confirmed a landing still counts as the
 *  first. Longer than any page load, short enough that nobody who already
 *  has an account is welcomed. */
const JUST_CONFIRMED_MS = 10 * 60 * 1000;

type NewUser = { id: string; email?: string; email_confirmed_at?: string; user_metadata?: Record<string, unknown> } | null;

/** The welcome email, once, to someone who has just proved an address is
 *  theirs. It is a courtesy: it never throws, and with no key set (previews,
 *  local) it sends nothing. */
export async function sendWelcome(user: NewUser): Promise<void> {
  const key = process.env.BENTO_RESEND_API_KEY;
  if (!key || !user?.email || !user.email_confirmed_at) return;
  // Not a date → NaN → not recent.
  const age = Math.abs(Date.now() - Date.parse(user.email_confirmed_at));
  if (!(age < JUST_CONFIRMED_MS)) return;

  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://bentoman.app").replace(/\/+$/, "");
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        // Resend remembers this for a day, so landing twice sends one email.
        "Idempotency-Key": `welcome/${user.id}`,
      },
      body: JSON.stringify({ from: `${copy.emails.brand} <${copy.legal.contact}>`, to: [user.email], ...welcomeEmail(site, { newsletter: wantsNewsletter(user) }) }),
      signal: AbortSignal.timeout(8000),
    });
    // The reply can repeat the address, so only its status is logged.
    if (!res.ok) console.error("The welcome email wasn't sent: Resend answered", res.status);
  } catch (error) {
    console.error("The welcome email wasn't sent:", error instanceof Error ? error.name : "unknown error");
  }
}
