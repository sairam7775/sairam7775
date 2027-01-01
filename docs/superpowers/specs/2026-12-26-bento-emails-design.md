# Bento's emails and newsletter choice

Approved by the owner on 26 December 2026 (steps 1 and 2 of 4).

## Why

New travellers should feel looked after and start a first trip. Today's confirm and reset emails are Supabase's plain defaults, and their links only work in the browser that asked. Travellers also need a way to say yes to a newsletter before Bento can ever send one.

## What gets built

1. **Three emails in one design**: confirm your email, reset your password, welcome. Logo, rice background, one salmon button, dark mode, no tracking.
   - Confirm and reset are Supabase templates, pasted in by the owner. They use token-hash links, so they work in any browser.
   - The welcome is sent by Bento through Resend, once, to a new account (after Continue on an email link, or on a first Google sign-in).
2. **A newsletter choice**: an unticked box at sign-up and a switch in Settings → Privacy & data. It records the answer, when, and where it was given. People who join with Google find it in Settings. (Review: the welcome was going to invite them, but an email asking for a yes is itself promotional under Japan's rules.) The welcome and "Is this your account?" do tell someone whose sign-up ticked the box, in case it wasn't them.

The privacy page changes with each.

## Rules

- The welcome isn't advertising. A failed welcome never affects sign-up. No key, no email. People with existing accounts don't get one.
- The box starts empty, and leaving it empty changes nothing.
- Nothing sends a newsletter yet.

## Approaches

- **Welcome:** a database trigger or webhook fires before the address is confirmed, so Bento could write to someone else's address. Supabase's email hook would make Bento responsible for every sign-in email. Chosen: send once the person has said the account is theirs. (Review: sending when the link is merely opened would also write after a mail scanner or "That's not me".)
- **"Only once":** a database column needs a live change. Chosen: only within fifteen minutes of the address being confirmed, with Resend's idempotency key (kept 24 hours) to stop a repeat.
- **The newsletter answer:** a table needs a live change and isn't needed for a yes or no. Chosen: the account's own metadata, where the name already lives.

## Later, each with its own approval

- Trip reminders, on a switch of their own. (Step 3: built for the owner to preview, sending off behind `BENTO_TRIP_REMINDERS`; see `docs/bento/50-operations/email-smtp.md`.)
- The first newsletter. Japan's rules on promotional email ask for consent and a record of it, the sender's official name in the email, a way to unsubscribe, and a postal address and complaints contact (a linked page will do). It also needs an unsubscribe link that works signed out.
