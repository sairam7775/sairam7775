import type { User } from "@supabase/supabase-js";

/** The authenticator app an account signs in with, if it has finished
 *  setting one up. Supabase then refuses a new password from a session
 *  without the second factor, so whoever sets one asks for a code. */
export function authenticatorId(user: Pick<User, "factors">): string | null {
  return user.factors?.find((f) => f.factor_type === "totp" && f.status === "verified")?.id ?? null;
}

/** The six digits as typed, spaces aside; null for anything else. */
export function sixDigits(typed: unknown): string | null {
  const code = String(typed ?? "").replace(/\s/g, "");
  return /^\d{6}$/.test(code) ? code : null;
}
