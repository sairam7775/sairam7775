---
type: runbook
status: accepted
last_reviewed: 2026-12-26
---

# Email: receiving and sending as hello@bentoman.app

| Direction | Service | What it does |
|---|---|---|
| **In** | Cloudflare Email Routing (free) | Forwards mail for `hello@bentoman.app` to the operator's own inbox |
| **Out** | Resend (free plan: 100 emails a day) | Sends the sign-in emails Supabase Auth writes (confirmations and password resets), and the welcome and trip reminders Bento writes itself |

The address is on the legal pages (`CONTACT` in `bento/src/copy/contact.ts`), and both services are named on the privacy page, with the Gmail inbox mail is forwarded to. That page also lists every email Bento sends: change it first if security notices are switched on in Supabase.

## When to use it

Setting up email on a new Supabase project or domain, or when emails stop arriving.

## Receiving

1. Cloudflare → Compute → Email Service → Email Routing → Onboard Domain (older menus: `bentoman.app` → Email → Email Routing): enable it for `bentoman.app`. It adds the MX and SPF records of the domain itself.
2. Add the inbox to forward to as a destination, and press the link Cloudflare emails there.
3. Add a custom address, `hello`, that sends to that inbox.
4. Check: write to `hello@bentoman.app` **from another account**. Gmail can hide a message you sent to yourself.

Cloudflare only forwards. **A reply goes out from the operator's own address and shows it**, unless Gmail is set up to send as `hello@bentoman.app`: Gmail → Settings → Accounts → "Send mail as", with the Resend server below and an API key of its own. Then choose `hello@bentoman.app` as the sender in each reply, or set Gmail to reply from the address the message was sent to. It has to go through Resend: with the DMARC policy below, mail as `hello@` from any other server is refused.

## Sending

1. Resend → Domains: add `bentoman.app`, sending region Tokyo. (The region is only where mail leaves from; Resend stores it in the United States either way.)
2. Add the records Resend shows to Cloudflare's DNS, exactly as given and "DNS only" (`send` is a CNAME for this domain; older setups get an MX and a TXT record). They sit under `send` and `resend._domainkey`, so they don't touch the ones Email Routing uses. Wait for "Verified". Leave **Receiving** off (its MX record could take mail meant for Cloudflare) and **click and open tracking** off (click tracking rewrites the reset links).
3. Add a DMARC record if there is none: TXT, name `_dmarc`, value `v=DMARC1; p=none;`, tightened once emails arrive and pass. **`bentoman.app` is on `p=reject` (26 December 2026)**: receiving servers are told to refuse mail that says it is from `@bentoman.app` but fails the check. That stops fakes, but if the Resend records are deleted or changed, sign-up and reset emails are refused too, not just marked as spam.
4. Resend → API keys: create one named "Supabase", with **sending access** to this domain only. It is shown once and is a secret: paste it straight into Supabase, nowhere else.
5. Supabase → Authentication → Emails → SMTP Settings:
   - Sender email `hello@bentoman.app`, sender name `Bento`;
   - Host `smtp.resend.com`, port `465`, username `resend`;
   - Password: the API key. The box always looks empty, so paste it again whenever you save.
6. Supabase allows 30 emails an hour when custom SMTP is first switched on; change it under Authentication → Rate Limits if needed.
7. Once it works, revoke the Gmail app password used before, and keep reading the old inbox for a while: people may still have that address.

## The emails themselves

All of them share one design, in `bento/src/lib/email/emails.ts`, with their words in `bento/src/copy/en.ts` (`emails`). No tracking pictures or links.

| Email | Sent by | When |
|---|---|---|
| Confirm your email | Supabase, from `bento/supabase/templates/confirm-sign-up.html` | Email sign-up |
| Reset your password | Supabase, from `bento/supabase/templates/reset-password.html` | "Forgot password" |
| Welcome | Bento (`bento/src/lib/email/welcome.ts`) | Once, to a new account: after Continue on "Is this your account?", or on a first Google sign-in |
| Trip reminders | Bento (`bento/src/lib/email/send-reminders.ts`) | Only to travellers who turned them on: about a week before each trip and the day before. **Off until the owner sets `BENTO_TRIP_REMINDERS=on`** (below) |

**To change confirm or reset:** edit the words, run `npx tsx scripts/export-email-templates.ts`, merge, wait for the deploy (the pictures come from the live site), then paste each file into Supabase → Authentication → Emails, with its subject line from `en.ts`. A test fails if the files and the words differ. Nothing checks what was pasted into Supabase.

**To turn the welcome on:** Resend → API keys: create one named "Bento site", sending access to this domain only. Put it in Vercel as `BENTO_RESEND_API_KEY`, **Production only**, marked sensitive, and redeploy. To turn it off, remove it and redeploy; nothing else changes.

The welcome is a courtesy: it goes out after the page is sent, and a failure is logged by status only and never retried. It is sent only within fifteen minutes of the address being confirmed, and Resend drops a repeat for a day (the idempotency key), so nobody with an older account gets one.

## Trip reminders

**Built for preview; nothing is sent, shown or read yet.** Two emails per trip, for travellers who switched them on: about a week before the trip starts ("week") and the day before ("eve"). Until `BENTO_TRIP_REMINDERS=on`, the Settings switch, the trip page's offer and the privacy page's paragraph about them are hidden too, so nobody can say yes to emails that never come. To look at them: `npx tsx scripts/export-email-templates.ts <folder>` writes both, for a made-up trip, plus three cases where less can be said (bookings couldn't be checked, everything booked, day one with no plan).

- **What they say:** only what the trip page already works out (`lib/email/trip-reminder.ts`). The week reminder: what is left to book (beds, tickets and a flight the plan takes between cities; a train between cities and "no flights recorded" are worth knowing on the trip page, not things to book), bookings whose stop moved to another day (under their own heading), passes whose verdict is "pays", planned stops shut on their date (all day or in part), the arrival list's steps not ticked, and the first day as the download prints it. The day-before one: the first day, that day's closures, the landing steps and a link to save the plan as a PDF. Lists stop at five with "and N more".
- **Each line says only what was read.** "Here's what your plan says to sort out" appears only over a list of things to sort out. When the booking check couldn't run, the email says the trip page shows what's left to book; when it read only part of the plan, or couldn't read the travel days (so it can't tell which moves fly), that the page may list more; "your bookings cover every night, the flights between cities and the tickets Bento knows your stops need" only when it read everything and found nothing, and the traveller set nothing aside. Something set aside ("Not a problem") isn't covered: then it says only that nothing is left on their list of things to book. Day one without a plan is said to have none, with the trip link; the day-before reminder is still sent for it (the landing steps and closures still help), but never says "here's your first day". The note under the button leads with what is reliable: the plan as saved when it was sent, with the trip page always current.
- **A service message, not an advertisement:** about the traveller's own trip, which they asked for; no offers, no partner links, no invitation to anything else. Every link is Bento's own. It still carries what Japan's law asks of promotional email in case it is read that way: the record of consent, a way to stop and who it is from. The sender's postal address is not in it (none is given yet); that is only needed for promotional email.
- **Who gets one:** the trip's owner only (a shared link's readers have no account), with reminders switched on and a confirmed address, for a trip with a start date and at least one city. Deleted trips, trips already started and travellers who turned them off get nothing.
- **When:** dates are Japan calendar dates, whatever the traveller's own time zone: "week" is due from 7 days before the start down to 3 (so a missed run, or a trip dated late, still gets one), "eve" only on the day before. The cron runs at 00:00 UTC, 09:00 in Japan (the evening before in the Americas). Nothing is scheduled ahead: each run reads the trips' dates as they are then, so a trip moved out of the window gets nothing that day.
- **Reading a trip:** the cron has no traveller session, so it reads with the service role, only the trip the reminder is for, as the download does. That includes the train network: stations and trains are readable only by signed-in accounts, so the shared `loadGraph` (which reads with the request's session) would get none. The cron reads the network once a run with its own client (`readGraphWith`), and nothing it reads goes into the shared cache; `loadGraph` never caches an empty network.
- **At most once:** the cron lists what is due (`due_trip_reminders`, 0062), reads each trip, claims it (`claim_trip_reminder`, checked again in the same statement: same start date, still in the window, still on and confirmed; it returns the claim's time as a token), marks it `posting` with that token (`mark_trip_reminder`) and only then hands it to Resend. A retry or two runs at once find the row and send nothing (race bench: `supabase/race-tests/trip-reminders.test.ts`). Resend's idempotency key (`trip-reminder/<trip>/<kind>`) is a second net.
- **Failures and retries:** a trip whose plan can't be read (or takes over 7 seconds) isn't claimed, so a later run may send it while it's due. Only a 429 (Resend took nothing) is marked `retry`, and a later run may claim it again while it is still due, up to three tries; a claim left in `sending` for over 30 minutes (a run cut off before it posted) can be claimed again the same way. A 5xx (the email may have gone, and Resend's idempotency key lasts only about a day while the next run can be later), an outright refusal, a send that got no answer and a claim left in `posting` are never tried again: at most once matters more than arriving. The day-before reminder has one day in its window, so with a daily cron it gets no second try. Logs carry counts and status codes, never an address, trip, account or title.
- **Limits:** at most 30 a run and a pause between sends. Every step has its own limit: reading a plan 7 seconds, each database call 3 (the list read 6), Resend 8, so one reminder takes at most 24 seconds, and one is started only while a whole one still fits in the 50-second budget, inside the route's 60. A database call cut off may still land: a claim then waits its 30 minutes, a posting mark leaves the reminder unsent; neither sends twice. What isn't reached waits for the next run. That leaves most of the free plan's 100 a day for sign-ups and resets. Watch Resend → Emails once it's on.
- **The switch:** Settings → Privacy & data → Trip reminders, off by default, and an offer on a trip page once the trip has dates more than a day away ("No thanks" hides it for that trip; after turning them on it says which reminders will come for that trip, the week one only with 4 or more days left). Both go through `set_trip_reminders()`, which takes a wording key (`consent-v1`), never text: the database records the words that key stands for (`trip_reminder_wording`, kept equal to `copy.tripReminders.consent` by a test), with its own time and where (`settings` or `trip`), and keeps the last yes after it is turned off. Turning them off is never refused for the daily write allowance (the table has no allowance triggers: one row per account with fixed words, so it can't grow).
- **The stop link:** every reminder's footer links to `/reminders/stop?t=<account>.<signature>` (`lib/email/reminder-link.ts`, a key derived from `BENTO_AUTH_SECRET` or the service-role key under its own label; changing either breaks old links, Settings still works). Opening it changes nothing, since mail scanners open links: its button posts to `/api/reminders/stop`, which turns off trip reminders only (`stop_trip_reminders()`, recorded as `email` with its own fixed words), never the newsletter or anything else. Mail apps get the same by one click (`List-Unsubscribe` and `List-Unsubscribe-Post`, RFC 8058); a mail app that opens that address instead is sent on to the page. The link keeps working if sending is later turned off. No reminder goes without a signed link.

**To turn them on:** see [deploying](deploying.md#trip-reminders-0062-and-turning-them-on). To turn them off, remove `BENTO_TRIP_REMINDERS` and redeploy.

## The newsletter

**Nothing sends one yet.** Bento only collects the yeses: the box at sign-up and the switch in Settings → Privacy & data, kept in the account's metadata (`newsletter`) with when and where each was given.

Before the first one goes out:

- Send only to confirmed addresses whose `newsletter.on` is true at that moment. A yes given at sign-up (`from: "sign-up"`) counts only if the account has been used since, for example if it has a trip: opening the link confirms the address even when the person then says "That's not me", and nothing records whether they pressed Continue.
- Every newsletter needs a link that stops it in one click without signing in. Trip reminders have one (`lib/email/reminder-link.ts`, `/api/reminders/stop`); the newsletter needs its own, stopping only the newsletter.
- Japan's law on promotional email (特定電子メール法) asks for the sender's **official name in the email itself** (for a sole operator, their own name: "Bento" isn't enough), the way to stop, the sender's postal address, and a phone number, email or link for complaints. The address and the complaints contact may be on a linked page ([guideline](https://www.soumu.go.jp/main_sosiki/joho_tsusin/d_syohi/pdf/m_mail_081114_1.pdf)). The record of consent is kept until a month after the last one sent; deleting an account deletes it too, so decide how to handle that first. This is a reading of the guideline's 2011 edition, not legal advice.
- An email that asks people to say yes counts as promotional too, so the welcome doesn't invite anyone. It only tells someone whose sign-up ticked the box, and so does "Is this your account?": somebody else can sign up with their address, and Supabase keeps that first sign-up.

## How to check it worked

- Request "Forgot password" for your own address: it arrives from `hello@bentoman.app` (check spam; a new domain has no reputation yet).
- In Gmail, "Show original" says PASS for SPF, DKIM and DMARC.
- The Auth logs show the request completing with status 200, and Resend → Emails shows it delivered.

## If emails fail

- Search the Auth logs for the SMTP error. A refused login (usually `535`) means the API key is wrong, missing or revoked.
- Resend → Emails shows a bounce or a refusal, and whether the day's 100 are used up.
- The app says it couldn't send only when Supabase reports an error; a message lost later shows nothing.

## How to undo it

Go back to a Gmail account: host `smtp.gmail.com`, port `465`, username and sender the full Gmail address, password an app password without spaces. That account needs 2-Step Verification, or Gmail refuses the login (`534`, `535`). Then name Google in place of Resend on the privacy page, under who handles data, where and how long. Receiving through Cloudflare can stay. Lesson: `knowledge/lessons/2026-11-13-gmail-smtp-needs-2sv.md` (shared knowledge base).

## Limits

An email sign-up uses two (confirm and welcome), a Google one uses one. Trip reminders, once on, use up to 30 a day. 100 emails a day (counted from midnight UTC, 09:00 in Japan) and 3,000 a month on the free plan. Past that, sign-ups and resets stop getting their emails until the count starts again, so move to a paid plan before opening sign-ups widely.
