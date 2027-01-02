---
type: non-functional
status: accepted
implementation: shipped
code:
  - bento/src/lib/analytics/
  - bento/src/lib/account/
  - bento/src/app/auth/age/
  - bento/src/copy/en.ts
last_reviewed: 2027-01-03
---

# Privacy

Bento is run from Japan and stores its data in Japan (Tokyo); Japan's Act on the Protection of Personal Information (APPI) applies. The words travellers read are the privacy, terms and cookies pages (`copy.privacy`, `copy.terms`, `copy.cookies`). **Those pages must stay true to the code**, and this note says how.

## Target

| # | Requirement |
|---|---|
| P1 | **Where data lives** is stated truthfully: account and trips in Japan (Tokyo), usage analytics (if allowed) in the EU |
| P2 | **Analytics only with consent, never content.** Analytics start only when the consent cookie says yes; "no" clears their storage and stops their requests, in every open Bento tab. Bento sends names of events, counts, durations, ids, true/false values and copy keys, never chat text, booking titles or references, emails, names or birth dates. Autocapture keeps no element text; replays mask all text and inputs. Errors leave with a known type and their stack's frames only, never their message: `trackError` sends `safeError` (`lib/analytics/safe-error.ts`: a new Error, the name from a known list or "Error", the message replaced with "(message removed)", only frames in Bento's built files `/_next/static/` with no function names, and none at all when the stack's header doesn't match the error exactly, no cause), PostHog's own `capture_exceptions` is off and Bento's window listeners send uncaught errors the same way, and `scrubEvent` (`lib/analytics/scrub.ts`, in `before_send`) checks again, drops `$exception_values` and `$exception_steps`, and cuts addresses to their path at any depth, heatmap keys included (recordings only at the top level; the recorder masks them), and drops the page title and values lifted out of an address. `init` turns off console capture (recordings and the logs pipeline, which skips `before_send`), PostHog's own page-speed capture, dead clicks, campaign parameters and network recording, so project settings can't turn them on. The copy promises no flat "never what you type": the recorder and other features PostHog loads from its settings can't be audited from this repo. PostHog also sends heatmap data (click positions and scroll depth). Every place that asks for a yes (the banner, Settings, the cookies page) names the screen recordings, heatmaps and browser and device details, and the privacy page explains them (`copy/analytics-disclosure.test.ts`). Page speed (`web_vital`) is the metric's name (LCP, INP or CLS), its value and the browser's rating, nothing from the page, once per page load, measured only when the answer is yes and never from a page loaded as a shared plan |
| P3 | **Account deletion removes everything of theirs:** every user table cascades. Spend records (`api_usage`) are kept but unlinked, because the spending cap sums them. Analytics data is deleted too when configured, retried daily up to ten times if it fails, and the person is told the truth about it |
| P4 | **18 and over**, because Bento Man's provider (Google's Gemini API) doesn't allow apps likely to be used by under-18s: every account confirms it once (the sign-up box, or `/auth/age` after signing in). What is kept is only the time it confirmed (`user_preferences.adult_confirmed_at`, 0057, set by the database); no date of birth is ever asked or kept. The `bento_adult` cookie remembers on that browser that the account has answered |
| P5 | **Stored booking references** are never shown in lists, logged or put in a model prompt. Pasted confirmations are redacted (labelled references, emails, phone and card numbers) before a model reads them, as a best effort; text typed into the chat isn't redacted |
| P6 | **Names** are optional, used only for greetings, and never sent to Bento Man, analytics or admin pages |
| P7 | **Shared links** start no analytics, send no referrer, and show nothing about the owner except their pace ([trip sharing](../10-product/trip-sharing.md)) |
| P8 | **Map links** send nothing to Google until the traveller opens one |
| P9 | **A new company that handles data** is named on the privacy page, and **anything newly collected** gets a line there |
| P10 | **Open data is credited** on `/about` as its licence asks, and the privacy page says these sources learn nothing about the traveller: the data is collected ahead of time and Bento keeps its own copy |

## How it's checked

- `bento/src/copy/policy-pages.test.ts`: every `bento_` cookie the code names in a `*_COOKIE` constant is on the cookies page, the privacy page says what the password-guessing limits keep, and the terms leave open data to its own licences.
- Tests on the rules (see Evidence); the privacy copy is reviewed in every PR that collects something new (the Docs impact section).
- After a region move, the "where" wording is updated in the same change ([region move](../50-operations/supabase-region-move.md)).

## Evidence

- P2: `bento/src/lib/analytics/client.ts`, `consent.ts` and `url.test.ts` (addresses scrubbed); `web-vitals.test.ts` (only name, value and rating).
- P3: `bento/src/lib/account/__tests__/` and `delete.test.ts`; migration 0029 for `api_usage`; the daily retry `api/cron/analytics-deletions`.
- P4: `bento/src/lib/account/adult.test.ts` keeps the privacy page, the terms and `ADULT_AGE` equal and checks no copy asks for a date of birth; `app/__tests__/newsletter-forms.test.ts` (no date field on sign-up); `supabase/race-tests/adult-confirmation.test.ts` (only the database's time, set once). Privacy, terms and cookies pages updated 31 December 2026.
- P5: `bento/src/lib/vault/__tests__/redact.test.ts`, `crypto.test.ts`.
- AI notices: `bento/src/copy/ai-notices.test.ts` keeps the note beside "Read it" and the line under Bento Man's box saying what the privacy page says (the companies, what is taken out first, names still sent, "Bento saves nothing until you press Save"; each names its company and no other), `src/app/privacy/page.test.ts` checks the page still opens, naming no company for Bento Man, when `BENTO_MAN_PROVIDER` is a value Bento doesn't know, and `src/app/trips/[id]/ai-notices.test.ts` checks both show before anything is sent.
- P6: `bento/src/lib/account/name.test.ts`.
- P10: `bento/src/copy/data-credits.test.ts` compares the credits with the sources the seeds name, and keeps what /about says of Bento's pictures to the art made for it (the logo, Bento Man, the seasonal illustrations) and no stock photos, never a wider claim.
- P1: the privacy page's "where" section, updated for Tokyo in PR #65 (12 November 2026).

## Known gaps

- **Email:** Resend sends Bento's emails and keeps them for 30 days in the United States; Cloudflare forwards what people write to `hello@bentoman.app` to the operator's Gmail inbox, which Google runs under its own terms. The privacy page names all three (26 December 2026). Change it with the provider ([email](../50-operations/email-smtp.md)).
- **Newsletter:** a traveller's yes or no is kept in their account's metadata, with when and where it was given. It goes with the account when that is deleted, and is never sent to Bento Man or analytics. Nothing sends a newsletter yet ([email](../50-operations/email-smtp.md)).
- **Trip reminders** (0062): off until the traveller turns them on. Their answer is kept in `trip_reminder_choices` with the database's time, where it was given and the words shown, and the last yes stays after it is turned off; which reminders were sent for each trip is kept in `trip_reminder_sends`. Both go with the account (and the sends with the trip). A reminder is built from the trip as the trip page shows it and goes to the account's confirmed address through Resend; nothing of it reaches Bento Man or analytics. The privacy page says so, in a paragraph shown only while reminders can be turned on. Nothing is shown, read or sent until `BENTO_TRIP_REMINDERS` is on ([email](../50-operations/email-smtp.md#trip-reminders)).
- **Bento Man's messages and Google:** production runs on Gemini's paid service (since 3 January 2027), where Google's terms say prompts and replies aren't used to improve its products; it logs them for a limited time to detect misuse and for legal duties ([terms](https://ai.google.dev/gemini-api/terms)). The privacy page says so, so **change the page before the project ever goes back to the free service**, where Google may use them. The booking reader stays on Anthropic ([Bento Man (software)](../30-software/bento-man.md)).
- The operator's full name and address are given on request until the business is registered.

Agent rules: [bento/CLAUDE.md](../../../bento/CLAUDE.md), "Invariants" and "Legal pages".
