---
type: feature
status: accepted
implementation: shipped
code:
  - bento/src/app/(auth)/
  - bento/src/app/auth/
  - bento/src/app/settings/
  - bento/src/lib/account/
  - bento/src/lib/admin.ts
last_reviewed: 2027-01-03
---

# Accounts, settings and admins

## Summary

Travellers sign up with email and password or with Google, must be 18 or over (Bento Man's provider, Google's Gemini API, requires it), and manage everything about their account in **Settings**: their name, password, appearance, privacy and data, and deleting the account. Admins (the people who curate places) have an extra Admin area protected by a second factor.

## User journey

1. **Sign up** with email (a confirmation email follows) or **Continue with Google**. The email form has a required, unticked **I'm 18 or older** box; the account's confirmation time is set by the database as the account is made. No date of birth is ever asked or kept. Sign-up names the terms and the privacy policy. Once they've confirmed the account is theirs, one welcome email follows, whichever way they joined ([email](../50-operations/email-smtp.md)). The email form also has an unticked **newsletter** box; people who join with Google find the same choice in Settings.
2. **Sign in.** An email sign-in link opens an "Is this your account?" page showing the address, with **Continue** and **That's not me**, so a forwarded link can't sign someone into the wrong account. Google sign-in goes straight in. An account with no 18-or-older answer on record (every Google sign-up, and accounts made before the question) meets **One question before you start** (`/auth/age`) once, before any signed-in page: **I'm 18 or older** records the time and goes on to the page asked for; **I'm under 18** signs them out, deletes nothing, and the home page says how to delete the account (Settings → Delete account stays open without an answer). The privacy page and the terms say exactly that. Someone could sign in again and answer differently; for a self-declaration that is accepted. A page that needs an account comes back after sign-in, its address whole; "Create an account" carries it too, except through the confirmation email, which opens the trips page.
3. **Settings** is a short list, each row opening its own page:
   - Personal information (email, an optional name, password);
   - Appearance (theme, background);
   - Privacy & data (analytics consent, the newsletter, trip reminders, Delete account on its own page);
   - "Show the tour again";
   - Admin, for admins only.
4. **Admins** reach curation tools, this month's AI spend (with how many AI calls never recorded their cost, and what they still hold) and the live model, and the admin list. Admin pages need a second factor this session (an authenticator app, set up once).

## Acceptance criteria

- The home page (signed out) and the sign-up page say that an account is free and needs no card, as the terms and "Who runs Bento" do (`free-wording.test.ts` keeps the four together).
- Every account says it is 18 or older once before any signed-in page or AI feature: email sign-up by the required box, everything else on `/auth/age`. A deep link (an address ending like a file, `/trips/x.json`, included), a sign-in's landing or a server action posted to a signed-in page all meet the question first; only Delete account and public pages don't. Every route that reaches an AI provider refuses an account with no answer (403, `copy.server.adultsOnly`) before the throttle and any spend hold. The time is set by the database only, once, never cleared or moved. A test keeps the privacy page, the terms and `ADULT_AGE` equal.
- Every password, reset and two-factor attempt is rate-limited per visitor, per email and per account **before** Supabase is asked; when the limiter can't answer, the attempt is refused ([security](../40-non-functional/security.md)).
- An account with two-factor sign-in also gives a six-digit code to set a new password, from a reset link or from Settings; Supabase refuses the change without it. The code is checked after the current password, because that check starts a session without the second factor.
- The newsletter is off until the traveller says yes: the box starts empty, and an empty box records nothing. A yes is kept with when and where it was given, and that record stays after they turn it off.
- Trip reminders are off until the traveller turns them on, in Settings or from the offer on a dated trip; one answer covers all their trips. Neither is shown until the owner switches sending on (`BENTO_TRIP_REMINDERS`). The database keeps when, where and the words shown, and the last yes. Each reminder has a link that turns them off without signing in ([email](../50-operations/email-smtp.md#trip-reminders)).
- A name is optional, cleaned on the way out, used only for greetings, and never sent to Bento Man, analytics or admin pages. A name saved as empty stays empty, so Google's first name doesn't come back.
- Every admin page and action calls `requireAdmin()`, which also needs the second factor. Adding or removing an admin goes through two locked database functions: they re-check that the person acting is still an admin, and refuse to remove yourself or the last admin.
- Each settings action returns the traveller to the page they were on, saying what happened.

## What it doesn't do

- Admins can't delete themselves from the interface.
- No Apple sign-in yet (deferred until there's an iPhone app; see [mobile](../60-direction/mobile.md)).

## Failure behaviour

- Too many attempts: the form says to wait; nothing reaches Supabase.
- The welcome email can't be sent: it's logged and skipped; the sign-in isn't affected.
- An admin who loses their phone is recovered by removing their factor in the Supabase dashboard (Authentication → Users → the user → MFA).
- Deleting an account: see [privacy](../40-non-functional/privacy.md), including what happens if analytics deletion fails.

## Code and tests

- Sign-in and sign-up actions: `bento/src/app/(auth)/actions.ts`; the email confirm page: `bento/src/app/auth/confirm/`; the held sign-in: `bento/src/lib/pending-sign-in.ts`.
- Rate limiting: `bento/src/lib/guards/auth-limit.ts`.
- Settings pages: `bento/src/app/settings/`; the name: `bento/src/lib/account/name.ts`; the newsletter answer: `bento/src/lib/account/newsletter.ts`; trip reminders: `bento/src/lib/account/trip-reminders.ts`; deletion: `bento/src/lib/account/delete.ts`.
- Admins: `bento/src/lib/admin.ts`; the age question: `bento/src/lib/account/adult.ts`, `bento/src/app/auth/age/page.tsx`, `bento/src/proxy.ts` and migration `0057_adult_confirmation.sql`. Tests: `lib/account/adult.test.ts`, `proxy.test.ts`, `app/__tests__/adult-*.test.ts`, `app/api/__tests__/adults-only.test.ts`, `supabase/race-tests/adult-confirmation.test.ts`, and the browser journey (`e2e/journey.ts`).
- Agent rules: [bento/CLAUDE.md](../../../bento/CLAUDE.md), "Invariants" and "Names and admins".
