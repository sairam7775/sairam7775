---
type: runbook
status: accepted
last_reviewed: 2026-12-26
---

# Email: receiving and sending as hello@bentoman.app

| Direction | Service | What it does |
|---|---|---|
| **In** | Cloudflare Email Routing (free) | Forwards mail for `hello@bentoman.app` to the operator's own inbox |
| **Out** | Resend (free plan: 100 emails a day) | Sends the sign-in emails Supabase Auth writes (confirmations and password resets) and the welcome Bento writes itself |

The address is on the legal pages (`CONTACT` in `bento/src/copy/en.ts`), and both services are named on the privacy page, with the Gmail inbox mail is forwarded to. That page also lists every email Bento sends: change it first if security notices are switched on in Supabase.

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

All three share one design, in `bento/src/lib/email/emails.ts`, with their words in `bento/src/copy/en.ts` (`emails`). No tracking pictures or links.

| Email | Sent by | When |
|---|---|---|
| Confirm your email | Supabase, from `bento/supabase/templates/confirm-sign-up.html` | Email sign-up |
| Reset your password | Supabase, from `bento/supabase/templates/reset-password.html` | "Forgot password" |
| Welcome | Bento (`bento/src/lib/email/welcome.ts`) | Once, to a new account: after Continue on "Is this your account?", or on a first Google sign-in |

**To change confirm or reset:** edit the words, run `npx tsx scripts/export-email-templates.ts`, merge, wait for the deploy (the pictures come from the live site), then paste each file into Supabase → Authentication → Emails, with its subject line from `en.ts`. A test fails if the files and the words differ. Nothing checks what was pasted into Supabase.

**To turn the welcome on:** Resend → API keys: create one named "Bento site", sending access to this domain only. Put it in Vercel as `BENTO_RESEND_API_KEY`, **Production only**, marked sensitive, and redeploy. To turn it off, remove it and redeploy; nothing else changes.

The welcome is a courtesy: it goes out after the page is sent, and a failure is logged by status only and never retried. It is sent only within fifteen minutes of the address being confirmed, and Resend drops a repeat for a day (the idempotency key), so nobody with an older account gets one.

## The newsletter

**Nothing sends one yet.** Bento only collects the yeses: the box at sign-up and the switch in Settings → Privacy & data, kept in the account's metadata (`newsletter`) with when and where each was given.

Before the first one goes out:

- Send only to confirmed addresses whose `newsletter.on` is true at that moment. A yes given at sign-up (`from: "sign-up"`) counts only if the account has been used since, for example if it has a trip: opening the link confirms the address even when the person then says "That's not me", and nothing records whether they pressed Continue.
- Every newsletter needs a link that stops it in one click without signing in, which isn't built.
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

An email sign-up uses two (confirm and welcome), a Google one uses one. 100 emails a day (counted from midnight UTC, 09:00 in Japan) and 3,000 a month on the free plan. Past that, sign-ups and resets stop getting their emails until the count starts again, so move to a paid plan before opening sign-ups widely.
