import type { SupabaseClient } from "@supabase/supabase-js";

/** Bento is for adults, 18 and over: Bento Man runs on Google's Gemini API,
 *  whose terms don't allow apps likely to be used by people under 18. The
 *  check is a one-time "I'm 18 or older", never a date of birth. What is
 *  kept is the time it was given, `user_preferences.adult_confirmed_at`
 *  (0057), on the account's own row: set by the database, only from empty
 *  to now(), and never cleared or moved (a trigger enforces it).
 *
 *  Email sign-up asks before the account exists (the time is set when the
 *  account is made, from its sign-up metadata). Every other account (Google,
 *  and accounts from before 0057) is asked once after signing in, on
 *  /auth/age, before any signed-in page (proxy.ts). The AI routes check it
 *  again themselves, before any spend hold or model call. The privacy page
 *  and the terms state the same age; a test keeps them equal. */

export const ADULT_AGE = 18;

/** Where the question is asked. */
export const ADULT_GATE_PATH = "/auth/age";

/** Remembers on this browser that the signed-in account (its id is the
 *  value) has confirmed, so the proxy needn't read it on every page. Only
 *  a cache for the screen: a forged one skips the question for the
 *  account's own self-declaration, never the AI routes, which read the
 *  database every time. */
export const ADULT_COOKIE = "bento_adult";

export type AdultStatus =
  /** A confirmation is on record. */
  | "confirmed"
  /** Signed in, no confirmation yet: ask. */
  | "unconfirmed"
  /** The database doesn't have 0057 yet (the minutes between a deploy and
   *  its migration): nothing can be asked or recorded, so nothing is
   *  refused for it. Logged every time. */
  | "not-ready"
  /** The read failed: never taken as a yes. */
  | "error";

/** Whether the signed-in account `userId` has said it is 18 or older. */
export async function adultStatus(db: SupabaseClient, userId: string): Promise<AdultStatus> {
  const { data, error } = await db.from("user_preferences").select("adult_confirmed_at").eq("user_id", userId).maybeSingle();
  if (error) {
    // 42703 naming this column: the app is newer than the database.
    if (error.code === "42703" && /adult_confirmed_at/.test(error.message ?? "")) {
      console.error("user_preferences.adult_confirmed_at is missing: apply migration 0057. Nobody is asked their age until it is.");
      return "not-ready";
    }
    console.error("Reading the age confirmation failed:", error.code ?? error.message);
    return "error";
  }
  return (data as { adult_confirmed_at?: string | null } | null)?.adult_confirmed_at ? "confirmed" : "unconfirmed";
}

/** Whether a route may go on to an AI provider. */
export function mayUseAi(status: AdultStatus): boolean {
  return status === "confirmed" || status === "not-ready";
}

/** The signed-in areas, the proxy's PROTECTED list. The proxy's matcher
 *  names each of them whole (proxy.ts; a test keeps the two equal). */
export const SIGNED_IN = ["/trips", "/settings", "/admin"];
/** Open without a confirmation: deleting the account must stay reachable
 *  for someone who said they're under 18. */
const ALWAYS_OPEN = ["/settings/delete"];

/** Whether a signed-in visit to `path` waits for the question first. */
export function askedAt(path: string): boolean {
  if (ALWAYS_OPEN.some((p) => path === p || path.startsWith(`${p}/`))) return false;
  return SIGNED_IN.some((p) => path === p || path.startsWith(`${p}/`));
}

/** Where a sign-in that lands on `next` goes: the question first when the
 *  account hasn't answered and `next` would ask it. A server action's
 *  redirect draws its page in the same response, past the proxy, so the
 *  sign-in actions call this themselves. */
export async function landingFor(db: SupabaseClient, userId: string, next: string): Promise<string> {
  if (!askedAt(new URL(next, "https://bento.invalid").pathname)) return next;
  if ((await adultStatus(db, userId)) !== "unconfirmed") return next;
  return `${ADULT_GATE_PATH}?${new URLSearchParams({ next })}`;
}

export function adultCookieOptions() {
  return { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365 } as const;
}
