/** Whether an account wants Bento's newsletter. Asked at sign-up (a box that
 *  starts empty) and in Settings, kept in the account's own metadata like the
 *  name, and never sent to Bento Man or analytics.
 *
 *  Japan's rules on promotional email ask for a record of each yes, so the
 *  answer carries when and where it was given, and the last yes stays on
 *  record after it's taken back (docs/bento/50-operations/email-smtp.md). */

type Place = "sign-up" | "settings";
type Yes = { at: string; from: Place };
export type NewsletterAnswer = Yes & { on: boolean; yes?: Yes };

type Account = { user_metadata?: Record<string, unknown> } | null | undefined;

/** Metadata can be written by the account itself, so nothing about its
 *  shape is assumed. */
function saved(user: Account): Partial<NewsletterAnswer> | null {
  const raw = user?.user_metadata?.newsletter;
  return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : null;
}

export function wantsNewsletter(user: Account): boolean {
  return saved(user)?.on === true;
}

export function newsletterAnswer(on: boolean, from: Place, now: Date, before?: Account): NewsletterAnswer {
  const given: Yes = { at: now.toISOString(), from };
  const yes = on ? given : saved(before)?.yes;
  return { on, ...given, ...(yes ? { yes } : {}) };
}
