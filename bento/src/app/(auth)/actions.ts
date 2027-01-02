"use server";

import { refuseWhilePaused } from "@/lib/maintenance/guard";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { safeNext, withNext } from "@/lib/safe-next";
import { siteOrigin } from "@/lib/site-origin";
import { authErrorMessage } from "@/lib/friendly-errors";
import { cleanName } from "@/lib/account/name";
import { newsletterAnswer } from "@/lib/account/newsletter";
import { sendWelcome } from "@/lib/email/welcome";
import { googleSignInEnabled, inPasswordReset, PASSWORD_RESET_COOKIE } from "@/lib/auth-config";
import { ADULT_COOKIE, ADULT_GATE_PATH, adultCookieOptions, landingFor } from "@/lib/account/adult";
import { copy } from "@/copy";
import { createAdminClient } from "@/lib/supabase/admin";
import { deleteAccountData, postHogDeleter, type AnalyticsPending } from "@/lib/account/delete";
import { googleOnly } from "@/lib/account/identity";
import { SETTINGS } from "@/app/settings/paths";
import { authGate, clientIp } from "@/lib/guards/auth-limit";
import { linkFailedPath, markLanding } from "@/lib/auth-landing";
import { authenticatorId, sixDigits } from "@/lib/two-factor";
import { openPendingSignIn, PENDING_SIGN_IN_COOKIE, PENDING_SIGN_IN_PATH } from "@/lib/pending-sign-in";

/** The sign-up form's "I'm 18 or older" box: only its own value is a yes. */
const adultTick = z.literal("yes");

const credentials = z.object({
  email: z.email(copy.auth.errors.badEmail),
  password: z.string().min(8, copy.auth.errors.shortPassword),
});

function backTo(page: string, message: string, next?: string) {
  const params = new URLSearchParams({ error: message });
  if (next) params.set("next", next);
  return `${page}?${params.toString()}`;
}

async function origin() {
  return siteOrigin(await headers());
}

/** What a refused attempt is told: too many tries, or that the check
 *  itself failed (the attempt is refused either way). */
function gateMessage(gate: "limited" | "error") {
  return gate === "limited" ? copy.auth.supabase.over_request_rate_limit : copy.auth.serverError;
}

export async function signInWithPassword(formData: FormData) {
  await refuseWhilePaused({ strength: "down" });
  const next = safeNext(formData.get("next"));
  const parsed = credentials.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    redirect(backTo("/sign-in", parsed.error.issues[0].message, next));
  }

  // Counted per visitor and per email before Supabase is asked, so password
  // guessing is refused whichever address it comes from.
  const gate = await authGate([["signin_ip", clientIp(await headers())], ["signin_email", parsed.data.email]]);
  if (gate !== "ok") redirect(backTo("/sign-in", gateMessage(gate), next));

  // A new sign-in is never a password reset, whatever was left in this browser.
  (await cookies()).delete(PASSWORD_RESET_COOKIE);
  const supabase = await createClient();
  const { data: signedIn, error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    // Only reachable with the right password, so it gives nothing away.
    if (error.code === "email_not_confirmed") redirect(backTo("/sign-in", authErrorMessage(error), next));
    if (error.status === 429) redirect(backTo("/sign-in", authErrorMessage(error), next));
    // Deliberately vague: saying which half was wrong tells an attacker
    // whether an address has an account here.
    redirect(backTo("/sign-in", copy.auth.errors.wrongPassword, next));
  }

  // The age question first, if it's unanswered (lib/account/adult.ts).
  redirect(signedIn.user ? await landingFor(supabase, signedIn.user.id, next) : next);
}

export async function signUpWithPassword(formData: FormData) {
  await refuseWhilePaused({ back: "/sign-up", message: copy.maintenance.signUpPaused });
  // Bento is for adults (lib/account/adult.ts): the box is required, and
  // checked here too, for a form posted straight at this action.
  if (!adultTick.safeParse(formData.get("adult")).success) redirect(backTo("/sign-up", copy.auth.errors.adultFirst));

  const parsed = credentials.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    redirect(backTo("/sign-up", parsed.error.issues[0].message));
  }

  const gate = await authGate([["signup_ip", clientIp(await headers())]]);
  if (gate !== "ok") redirect(backTo("/sign-up", gateMessage(gate)));

  // Optional: kept only when given, so a later Google sign-in can still
  // offer its first name (lib/account/name.ts).
  const name = cleanName(formData.get("name"));
  // Only a ticked box is an answer; an empty one records nothing.
  const newsletter = formData.get("newsletter") === "yes" ? newsletterAnswer(true, "sign-up", new Date()) : null;
  // adult_confirmed: the database sets the account's confirmation time as
  // it makes the account (handle_new_user, 0057). No date of birth.
  const data = { adult_confirmed: true, ...(name ? { display_name: name } : {}), ...(newsletter ? { newsletter } : {}) };
  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    ...parsed.data,
    options: {
      // A custom email template appends &token_hash=… to this (README), so it
      // always carries a query string.
      emailRedirectTo: `${await origin()}/auth/callback?next=${encodeURIComponent("/trips")}`,
      data,
    },
  });

  if (error) {
    redirect(backTo("/sign-up", authErrorMessage(error)));
  }

  redirect("/sign-up?sent=1");
}

export async function signInWithGoogle(formData: FormData) {
  await refuseWhilePaused({ strength: "down" });
  const next = safeNext(formData.get("next"));
  if (!googleSignInEnabled()) redirect(backTo("/sign-in", copy.auth.errors.googleOff, next));
  // Google sign-in can create an account for a new address. It is asked
  // whether it is 18 or older right after signing in, before any signed-in
  // page (/auth/age, proxy.ts), so it is asked once and never twice.
  const supabase = await createClient();

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${await origin()}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  });

  if (error || !data.url) {
    redirect(backTo("/sign-in", copy.auth.errors.googleDown, next));
  }

  redirect(data.url);
}

/** "Forgot password?": always the same answer, whether or not the address
 *  has an account, so the form can't be used to find out who's signed up. */
export async function requestPasswordReset(formData: FormData) {
  await refuseWhilePaused({ back: "/forgot-password", message: copy.maintenance.resetPaused });
  const parsed = z.email(copy.auth.errors.badEmail).safeParse(formData.get("email"));
  if (!parsed.success) redirect(backTo("/forgot-password", parsed.error.issues[0].message));

  // Counted whether or not the address has an account, so a refusal gives
  // nothing away either. The email's bucket is per visitor too, so nobody
  // else can use up a person's resets: a reset link is their way back in
  // when someone has run their sign-in bucket dry.
  const ip = clientIp(await headers());
  const gate = await authGate([["reset_ip", ip], ["reset_email", `${parsed.data}|${ip}`]]);
  if (gate !== "ok") redirect(backTo("/forgot-password", gateMessage(gate)));

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, {
    redirectTo: `${await origin()}/auth/callback?next=${encodeURIComponent("/settings/password")}`,
  });
  // An unknown address isn't an error (Supabase answers the same either
  // way), so a real failure can be reported without revealing anything.
  if (error) {
    redirect(backTo("/forgot-password", error.status === 429 ? authErrorMessage(error) : copy.auth.errors.resetSendFailed));
  }
  redirect("/forgot-password?sent=1");
}

const newPassword = z
  .object({
    password: z.string().min(8, copy.auth.errors.shortPassword).max(72, copy.auth.errors.longPassword),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: copy.auth.errors.mismatch, path: ["confirm"] });

/** Sets a new password for the signed-in user: from Settings, or at the end
 *  of a reset link (which signs them in first, via /auth/callback). */
export async function updatePassword(formData: FormData) {
  await refuseWhilePaused();
  const jar = await cookies();
  const back = (message: string) => redirect(`/settings/password?${new URLSearchParams({ error: message })}`);

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(backTo("/sign-in", copy.auth.errors.resetExpired, "/settings/password"));
  const reset = inPasswordReset(jar.get(PASSWORD_RESET_COOKIE)?.value, user.id);

  const parsed = newPassword.safeParse({ password: formData.get("password"), confirm: formData.get("confirm") });
  if (!parsed.success) back(parsed.error.issues[0].message);
  const factorId = authenticatorId(user);
  const code = sixDigits(formData.get("code"));
  if (factorId && !code) back(copy.settings.twoFactor.badCode);

  // Changing it from Settings asks for the current one, so a session left
  // open on a shared computer can't be used to take the account over.
  if (!reset) {
    // Checking the current password is a way to guess it, so it is counted.
    const gate = await authGate([["password_user", user.id]]);
    if (gate !== "ok") back(gateMessage(gate));
    const current = String(formData.get("current") ?? "");
    const check = await supabase.auth.signInWithPassword({ email: user.email ?? "", password: current });
    if (check.error) back(check.error.status === 429 ? authErrorMessage(check.error) : copy.auth.errors.wrongCurrent);
  }

  // After the check above, whose sign-in starts a session without the second
  // factor. A reset link's session has none either.
  if (factorId && code) {
    const gate = await authGate([["mfa_user", user.id]]);
    if (gate !== "ok") back(gateMessage(gate));
    const { error: refused } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
    if (refused?.code === "mfa_verification_failed") back(copy.settings.twoFactor.wrongCode);
    if (refused) {
      console.error("Checking a two-factor code failed:", refused.code ?? refused.message);
      back(copy.settings.twoFactor.verifyFailed);
    }
  }

  const { error } = await supabase.auth.updateUser({ password: parsed.data!.password });
  if (error) back(authErrorMessage(error));
  jar.delete(PASSWORD_RESET_COOKIE);
  redirect(`${SETTINGS.personal}?updated=password`);
}

/** "Continue" on /auth/confirm: the email link's held sign-in
 *  (lib/pending-sign-in.ts) becomes this browser's session — but only for
 *  the account that page showed. Another link opened in a second tab
 *  replaces what's held, and must not ride on a Continue meant for the
 *  first; the page is shown again, with the account now waiting. */
export async function confirmSignIn(formData: FormData) {
  await refuseWhilePaused({ strength: "down" });
  const jar = await cookies();
  const pending = openPendingSignIn(jar.get(PENDING_SIGN_IN_COOKIE)?.value);
  if (pending && formData.get("account") !== pending.userId) redirect("/auth/confirm");
  jar.delete({ name: PENDING_SIGN_IN_COOKIE, path: PENDING_SIGN_IN_PATH });
  if (!pending) redirect(backTo("/sign-in", copy.auth.errors.signInLinkUsed));

  const next = safeNext(pending.next);
  const supabase = await createClient();
  const { data, error } = await supabase.auth.refreshSession({ refresh_token: pending.refreshToken });
  if (error || !data.user) redirect(linkFailedPath(next));
  markLanding(jar, next, data.user.id);
  // Only now have they said the account is theirs. It writes to new accounts
  // only, after the page is sent.
  const { user } = data;
  after(() => sendWelcome(user));
  // The age question first, if it's unanswered (lib/account/adult.ts).
  redirect(await landingFor(supabase, user.id, next));
}

/** "That's not me": the held sign-in is dropped, and nothing was signed in. */
export async function cancelSignIn() {
  await refuseWhilePaused({ strength: "down" });
  (await cookies()).delete({ name: PENDING_SIGN_IN_COOKIE, path: PENDING_SIGN_IN_PATH });
  redirect("/sign-in");
}

/** "I'm 18 or older" on /auth/age: recorded once, by the database, at its
 *  own time (confirm_adult, 0057). This browser then remembers it for this
 *  account, so the proxy stops asking. */
export async function confirmAdult(formData: FormData) {
  await refuseWhilePaused({ strength: "down" });
  const next = safeNext(formData.get("next"));
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(withNext("/sign-in", `${ADULT_GATE_PATH}?${new URLSearchParams({ next })}`));
  const { error } = await supabase.rpc("confirm_adult");
  if (error) {
    console.error("Saving the age confirmation failed:", error.code ?? error.message);
    redirect(`${ADULT_GATE_PATH}?${new URLSearchParams({ next, error: copy.auth.adult.saveFailed })}`);
  }
  (await cookies()).set(ADULT_COOKIE, user.id, adultCookieOptions());
  redirect(next);
}

/** "I'm under 18": signed out, nothing deleted. The home page says how to
 *  delete the account (Settings → Delete account stays open to it). */
export async function leaveUnderAge() {
  await refuseWhilePaused({ strength: "down" });
  const jar = await cookies();
  jar.delete(PASSWORD_RESET_COOKIE);
  jar.delete(ADULT_COOKIE);
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/?under18=1");
}

export async function signOut() {
  await refuseWhilePaused({ strength: "down" });
  (await cookies()).delete(PASSWORD_RESET_COOKIE);
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

/** Settings → Privacy & data → Delete account. Confirmed with the password
 *  (or, for a Google-only account, the email address typed out), so a
 *  session left open on someone else's computer can't erase an account.
 *  Admins are refused, so curation is never left without one by accident. */
export async function deleteAccount(formData: FormData) {
  await refuseWhilePaused({ message: copy.maintenance.deletePaused });
  const t = copy.settings.deleteAccount;
  const back = (message: string) => redirect(`${SETTINGS.deleteAccount}?${new URLSearchParams({ error: message })}`);

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/sign-in?next=${SETTINGS.deleteAccount}`);

  const { data: isAdmin } = await supabase.from("app_admins").select("user_id").eq("user_id", user.id).maybeSingle();
  if (isAdmin) back(t.admin);

  if (googleOnly(user)) {
    const typed = String(formData.get("email") ?? "").trim().toLowerCase();
    if (!typed || typed !== (user.email ?? "").toLowerCase()) back(t.emailMismatch);
  } else {
    const gate = await authGate([["password_user", user.id]]);
    if (gate !== "ok") back(gateMessage(gate));
    const check = await supabase.auth.signInWithPassword({ email: user.email ?? "", password: String(formData.get("password") ?? "") });
    if (check.error) back(check.error.status === 429 ? authErrorMessage(check.error) : copy.auth.errors.wrongCurrent);
  }

  let analyticsPending: AnalyticsPending | null = null;
  try {
    ({ analyticsPending } = await deleteAccountData(createAdminClient(), user.id, postHogDeleter()));
  } catch (e) {
    console.error("Account deletion failed:", e instanceof Error ? e.message : e);
    back(t.failed);
  }

  // The user is gone; clear this browser's session cookies too. If their
  // analytics couldn't be deleted yet, the home page says so, rather than
  // implying it was all done.
  (await cookies()).delete(PASSWORD_RESET_COOKIE);
  await supabase.auth.signOut().catch(() => undefined);
  redirect(analyticsPending ? `/?deleted=1&analytics=${analyticsPending}` : "/?deleted=1");
}
