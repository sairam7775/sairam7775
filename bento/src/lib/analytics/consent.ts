/** The traveller's answer to "may Bento record how you use it?". Kept in a
 *  cookie so the server can render the right thing (banner or not) with no
 *  flash. No answer means no analytics: nothing loads until "yes". */
export const ANALYTICS_COOKIE = "bento_analytics";

export type Consent = "yes" | "no";

export function parseConsent(value: string | undefined): Consent | null {
  return value === "yes" || value === "no" ? value : null;
}

/** Whether the analytics question is still open: this deployment has
 *  PostHog and this browser hasn't answered. The banner asks it (not on the
 *  pages that explain it, nor on a shared plan), and a first-visit tour
 *  waits for the answer (`PageTour`). */
export function consentAwaited(consent: Consent | null): boolean {
  return Boolean(process.env.NEXT_PUBLIC_POSTHOG_KEY) && consent === null;
}
