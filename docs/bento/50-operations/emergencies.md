---
type: runbook
status: draft
code:
  - bento/src/lib/maintenance/
  - bento/src/proxy.ts
last_reviewed: 2027-01-02
---

# Emergencies

What to do when something goes wrong on the live site, written so the owner can follow it alone. Each step says where to click. The switches it uses are in [deploying → emergency switches](deploying.md#emergency-switches); this page says when to use them.

**Two rules first.** Pause before you fix: a banner or read-only costs travellers little and stops things getting worse. And write down what you see and when (a note on your phone is enough): you'll need it afterwards.

## The first five minutes

1. **Is it us, or them?** Open, on your phone:
   - Vercel's status page, <https://www.vercel-status.com>, and Vercel → the `bento-box` team → the project → **Deployments** (is the top one **Ready**? did it change in the last hour?) and **Logs** (red lines).
   - Supabase's status page, <https://status.supabase.com>, and the Supabase dashboard → the `bento-tokyo` project (does it say **Paused** or show a banner?).
   - If only Bento Man is failing: Vercel → **Logs**, filtered on `/api/chat`, says what Google answered.
2. **Decide how much to pause** (the table below). When in doubt, choose `readonly`: everyone can still open, print and download their plans.

   | What you see | Switch |
   |---|---|
   | Only Bento Man fails, or something small is broken | `BENTO_BANNER` only |
   | Saving could make things worse (a bad migration, wrong data being written, a suspected breach while you look) | `BENTO_MAINTENANCE=readonly` (plus a banner if you like) |
   | Pages error, the database is down or paused, or data could be leaking | `BENTO_MAINTENANCE=down` |

3. **Turn it on.** Vercel → the project → **Settings** → **Environment Variables**. Add the variable (name and value as above) for **Production** only, and Save. Then **Deployments** → the top production deployment → **⋯** → **Redeploy** → Redeploy. A changed variable only reaches a new deployment ([Vercel: environment variables](https://vercel.com/docs/environment-variables): "After changing a variable, redeploy your project in the affected environment"), so the switch is live once that build is **Ready**: a few minutes.

   Optional words: `BENTO_MAINTENANCE_NOTE` (a line for the maintenance page, plain text) and `BENTO_MAINTENANCE_UNTIL` (e.g. `about 15:00 Japan time`). Set them in the same visit, before the one redeploy.

   Previews share the live database ([environments](environments.md)): if saving is the danger, set the same variable for **Preview** too. A variable set for Preview reaches only previews deployed after it; previews already running keep what they had.

4. **Check it from a phone on mobile data** (so you see what travellers see, not a cached page): open `https://bentoman.app/trips`.
   - `down`: "Bento is resting for a bit", with your note. The home page and the guides still open.
   - `readonly`: your trips, with "Changes are paused for a little while…" at the top. Admin (`/admin`) says "Emergency switches: maintenance read-only".
   - A banner: the notice at the top of every page.
   - Seeing the maintenance page when you meant `readonly`? Any value Bento doesn't know counts as `down`: check the spelling in Vercel (`/admin`, which names the value read, isn't served while down).
   - From a computer, `curl -sI https://bentoman.app/trips | grep -i x-bento-maintenance` says `down` or `readonly`.
5. **Tell people** if it will last more than a few minutes, with the words below (in the banner or the note, and wherever you post updates).

**To turn it off:** delete the variables (Settings → Environment Variables → ⋯ → Remove) and redeploy the same way. Check again from the phone.

## Words travellers see

Ready to paste into `BENTO_BANNER` or `BENTO_MAINTENANCE_NOTE` (plain text, up to 160 and 200 characters). They say what works, and promise nothing about saved data: there are no backups, and a switch may be on because data is at risk.

| Case | Words |
|---|---|
| Bento Man down or over quota | `Bento Man is resting for a bit. Your trips, days and bookings all work as usual.` |
| A slow or broken page | `Something on Bento is slower than it should be. We're on it.` |
| Read-only for a fix | `You can still open, print and download your plans. Saving is paused while we fix something.` |
| Down (the maintenance page's note) | `We're fixing a problem. The guides still work, and this page will go away once Bento is back.` |
| Down (the banner, on the pages still served) | `Trips and Bento Man are paused while we fix a problem. The guides still work.` |
| Email not arriving | `Sign-up and password emails are slow right now. If one hasn't come, try again later.` |
| After an incident | `Bento is back. Thank you for waiting.` |

## Switches at a glance

| Name | Values | Effect | On and off | Takes |
|---|---|---|---|---|
| `BENTO_MAINTENANCE` | unset, `readonly`, `down`; `off`, `false`, `0`, `no`, `none` are off; anything else counts as `down` (a misspelt `readonly` too) | Read-only: everything opens; Bento writes none of travellers' data (what still is: [deploying](deploying.md#emergency-switches)). Down: only the home page, guides, policy pages and sign-in notices; the rest is the maintenance page (503) | Vercel → Settings → Environment Variables (Production), then Redeploy | One build, a few minutes |
| `BENTO_MAINTENANCE_NOTE` | plain text, ≤ 200 | "From us: …" on the maintenance page | The same | The same |
| `BENTO_MAINTENANCE_UNTIL` | plain text, ≤ 80 | "Back by: …" on the maintenance page | The same | The same |
| `BENTO_BANNER` | plain text, ≤ 160 | A notice at the top of every page, closable for the visit | The same | The same |
| `BENTO_BANNER_LEVEL` | `info`, `warn` | Grey or yellow | The same | The same |
| Instant Rollback | — | Puts the previous production deployment back | Vercel → Deployments → the previous one → ⋯ → Promote / Instant Rollback | At once ([Vercel: Instant Rollback](https://vercel.com/docs/instant-rollback)); doesn't change variables |
| `BENTO_MONTHLY_SPEND_CAP_USD`, `BENTO_GLOBAL_MONTHLY_SPEND_CAP_USD` | dollars | The AI spend caps ([costs](../40-non-functional/costs.md)) | Variables, then Redeploy | One build |
| `BENTO_TRIP_REMINDERS` | unset, `on` | Trip reminder emails | Variables, then Redeploy | One build |

## A bad app release

**Detect:** it started right after a deployment; pages error or something obvious broke.

**Now:** Vercel → **Deployments** → the deployment before the bad one → **⋯** → **Instant Rollback** (or Promote). It's instant. On the Hobby plan you can roll back to the immediately previous deployment only ([Vercel: Instant Rollback](https://vercel.com/docs/instant-rollback)); an older one means a Redeploy of it (a build).

Two things follow from a rollback:
- **It brings back that deployment's variables**, switches included: if a switch was turned on after it was built, the rolled-back site runs without it. Check from the phone, and set the switch again if needed.
- **Vercel stops giving the production domain to new deployments** until you undo the rollback. A switch turned on by Redeploy while rolled back builds a new deployment that isn't live: open it in Deployments and **Promote** it. New merges to `main` don't go live either; undo the rollback from the same page when the fix is merged.

**Travellers:** usually nothing, it's quick. If it broke saving, a banner: "Something on Bento is slower than it should be…".

**Recover:** fix on a branch, with a test that fails first; merge; check; undo the rollback.

**If a migration went with it:** the previous app may not work with the new database; see the next section first.

## A bad migration

**Detect:** errors naming a column, table or function in Vercel → Logs, right after a migration was run in the Supabase SQL editor.

**Now:**
1. If anything could be writing wrong data, `readonly` first (above). Then think.
2. If the migration has an undo script (`bento/supabase/undo/`, or the runbook section that applied it), run it in the Supabase SQL editor as written, then check with the migration's own probe. Only migrations shipped since 2 January 2027 are promised one ([deploying → undoing a migration](deploying.md#undoing-a-migration)); 0057 and 0062 have theirs in [deploying](deploying.md).
3. If there is none, don't improvise on live: the app from before is usually written to work both ways (each migration's section says). Keep `readonly` on and fix forward with a new, tested migration.

**Travellers:** the read-only strip says it; a banner if it lasts.

**Recover:** turn `readonly` off, redeploy, check a trip opens and a change saves with the test account.

## The database down or paused

**What pausing is:** Supabase pauses a Free-plan project after a week of low activity, emailing the owner a week before and once it's paused. It keeps everything: "The project will return to its previous state, including data and configurations", and it can be resumed "for up to 1 year after it was paused" ([Supabase: free plan pausing](https://supabase.com/docs/guides/platform/free-plan-pausing); [pricing](https://supabase.com/pricing): "Free projects are paused after 1 week of inactivity").

**Detect:** every signed-in page fails; Supabase's dashboard says **Paused**, or its status page shows a problem in `ap-northeast-1`.

**Now:**
- `down` (above), with `BENTO_MAINTENANCE_NOTE` and, if known, `BENTO_MAINTENANCE_UNTIL`.
- Paused: Supabase dashboard → the organisation → the `bento-tokyo` project → **Resume project**, and confirm. It can take a few minutes.
- A Supabase outage: nothing to do but wait and watch their status page.

**Travellers:** "We're fixing a problem. The guides still work, and this page will go away once Bento is back."

**Recover:** once the dashboard shows the project healthy, sign in with the test account and open a trip; then turn `down` off and redeploy.

## The database refusing writes

**What it is:** Supabase itself can stop writes. A Free project's disk is a fixed 2 GB; "When disk usage reaches 95%, Supabase puts your database into read-only mode", and a full disk shuts Postgres down until the project is upgraded. Separately, an organisation over its database size quota (500 MB on Free) "can be placed under a Fair Use service restriction (requests return a `402` status code)" ([Supabase: database size](https://supabase.com/docs/guides/platform/database-size); [pricing](https://supabase.com/pricing)).

**Detect:** Vercel → Logs show `cannot execute INSERT in a read-only transaction` or answers with status 402; Supabase → the project's usage page shows the disk or database size near its limit. `/api/health` stays 200 in disk read-only mode (reads still work) and turns 503 under the 402 restriction.

**What travellers see:** every save fails with Bento's usual "that didn't save" messages, and, because signing in writes too, **signing in fails**: the sign-in limiter refuses when it can't write (it fails closed), and Supabase's session refreshes write. So the `readonly` switch doesn't keep sign-in working here: people already signed in may keep reading until their session needs refreshing.

**Now:**
1. `down` if sign-in is failing for everyone; `readonly` plus a banner if only saving fails.
2. Disk full: Supabase → Database → the largest tables (the Reports page) to see what grew. On Free, getting out means deleting data (the page shows the SQL to let one session write again) or upgrading the plan; deleting travellers' data is not something to do without thinking, and without backups it can't be undone. Upgrading costs money: the owner's decision.
3. The 402 restriction: it is judged on the average size over the billing period, so reducing the size doesn't lift it at once; the way out is the plan, or Supabase's support.

**Travellers:** "We're fixing a problem. The guides still work, and this page will go away once Bento is back."

## Data lost or corrupted

**Be clear about today:** **no backups are taken.** The Free plan has none: Supabase backs up "Pro, Team, and Enterprise Plan projects on a daily basis", the pricing table shows automatic backups as not included on Free (7 days on Pro, 14 on Team), and point-in-time recovery is a paid add-on ([Supabase: database backups](https://supabase.com/docs/guides/platform/backups); [pricing](https://supabase.com/pricing)). So **data that is deleted or overwritten on live cannot be restored**, by Bento or by Supabase. Taking backups is a decision the owner has deferred.

**Detect:** travellers say trips or bookings are missing or wrong; a migration or a script touched more rows than meant.

**Now:**
1. `readonly` at once, so nothing more is written over it.
2. Find out what changed and when: Supabase → **Logs** (the API and database logs for that time), Vercel → **Logs**.
3. What can still be put back: place and train data come from the repo's seed files and migrations, so those can be loaded again ([deploying](deploying.md), "Applying 0060 and the regenerated seeds" shows how). Travellers' own trips, bookings and chats exist only in the live database: if they are gone, they are gone.

**Travellers:** tell those affected plainly, by email from hello@bentoman.app, what was lost and that it can't be brought back; apologise. If personal data reached someone it shouldn't, see "A suspected breach".

**Recover:** turn `readonly` off once nothing is still going wrong. Then decide about backups.

## Google's model down or over quota

**Detect:** Bento Man answers "overloaded", "used up its requests" or "can't sign in to its model"; Vercel → Logs show 429s or 5xx from Google.

**Now:** Bento already copes: busy errors are retried, an overloaded or over-quota model moves to the next one in `BENTO_MAN_FALLBACK_MODELS`, and everything without the model keeps working ([reliability](../40-non-functional/reliability.md) R3). Put up a banner: "Bento Man is resting for a bit. Your trips, days and bookings all work as usual."

**Recover:** remove the banner when Google's status page is clear and a test message gets an answer.

## AI spend

**Detect:** Settings → Admin shows this month's spend near the cap; travellers see "Not enough of Bento Man's shared budget is left this month".

**Now:** the caps already stop spending: `BENTO_GLOBAL_MONTHLY_SPEND_CAP_USD` (default $50) for everyone, `BENTO_MONTHLY_SPEND_CAP_USD` (default $20) each ([costs](../40-non-functional/costs.md)). To stop all spending at once, lower the global cap (e.g. to `1`) and redeploy. If something is running up cost, `readonly` stops every model call too.

**Travellers:** the chat already says the budget is used up and what still works.

## A leaked key or secret

**Detect:** a key was pasted somewhere public, committed, or a provider emails about it.

**Now:** rotate it at its source, put the new value in Vercel (Production, and Preview if it's there), redeploy, then revoke the old one. In this order of harm:

| Variable | Rotate at | Note |
|---|---|---|
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API keys (the secret key): make a new one, then delete the old | Bypasses every row rule: most urgent. Consider `readonly` while you do it. Unless `BENTO_AUTH_SECRET` is set, the keys below it signs with change too: see that row |
| `GEMINI_API_KEY`, `ANTHROPIC_API_KEY` | Google AI Studio → API keys; Anthropic Console → API keys | Spend on the owner's account |
| `BENTO_RESEND_API_KEY` | Resend → API keys (sending access only) | Someone could send mail as Bento |
| `CRON_SECRET` | Any new random value (`openssl rand -hex 32`) | Lets anyone start the daily jobs early |
| `POSTHOG_PERSONAL_API_KEY` | PostHog → personal API keys | Can delete analytics |
| `BENTO_AUTH_SECRET` (or, when it isn't set, the service role key it falls back to) | A new random value (`openssl rand -base64 32`) | Signs the password-reset marker, the held email sign-in and the stop link in trip reminders (`serverKey`, `bento/src/lib/auth-config.ts`). After rotating, resets and email sign-ins in progress must be started again, and **the stop link in reminder emails already sent stops working**: those travellers can turn reminders off in Settings → Privacy & data, or write to hello@bentoman.app |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_POSTHOG_KEY` | — | Public by design; rotate only if Supabase or PostHog asks |
| `BENTO_BOOKING_REF_KEY` | **Don't rotate in a hurry** | Rotating makes every stored booking reference unreadable. If it leaked, the database would have to leak too for it to matter: treat it as part of a breach and get advice first |

**Recover:** check the app with the test account (sign in, open a trip, Bento Man answers); look in the provider's usage page for use you don't recognise.

## A suspected breach of accounts or data

**Now:**
1. Contain: `down` if data may be leaking through the app; `readonly` if you need to look around.
2. Keep the evidence: don't delete logs or deployments. Save what Vercel → Logs and Supabase → Logs show for the time (free plans may keep only a short window, so copy it now).
3. Rotate the keys that could be involved (above).
4. **Get advice.** Under Japan's privacy law (APPI), some leaks must be reported to the Personal Information Protection Commission and told to the people affected: for example sensitive data, data whose misuse could cause money loss, a leak caused by unauthorised access or another malicious act, or over 1,000 people. The PPC asks for a first report promptly on discovery (its page says 3 to 5 days) and a full one within 30 days, or 60 for a malicious act ([PPC: 漏えい等の対応](https://www.ppc.go.jp/personalinfo/legal/leakAction/), in Japanese). This is a prompt to ask someone qualified, not legal advice: whether your case must be reported is their call.

**Travellers:** don't guess in public. Once you know who is affected and what, tell them plainly, with what they should do (change a password, watch for emails).

## Email not sending

**Detect:** sign-up confirmations and password resets don't arrive; Resend's dashboard shows failures; the free plan sends 100 a day ([email](email-smtp.md)).

**Impact:** new accounts can't confirm and nobody can reset a password; everyone signed in is unaffected. Trip reminders wait.

**Now:** a banner: "Sign-up and password emails are slow right now…". Check Resend → Emails and Domains (is the domain still verified? are the Cloudflare DNS records still there?). If the daily limit is the cause, it clears the next day.

## Vercel down

Nothing on our side changes it: Bento's pages come only from Vercel. Watch <https://www.vercel-status.com>. If you post updates elsewhere, say the site is down and that you'll post again when it's back.

## The domain or DNS

**Detect:** `bentoman.app` doesn't load but the Vercel address (Deployments → the deployment's own address) does.

**Now:** Cloudflare → `bentoman.app` → DNS: the A record for the domain and the `www` CNAME must be as Vercel → Settings → Domains shows, "DNS only" ([deploying → the domain](deploying.md#the-domain)). Don't touch the email records. Check the domain hasn't expired (Cloudflare → Domain Registration).

## Wrong travel facts live

**Detect:** a traveller or a check finds a wrong opening time, fare or a closed place.

**Now:** to hide a place at once, open it in Admin → its city → the place (`/admin/places/<id>`) and press **Save** (with the fix, or as it is): saving a verified place puts it back to draft, and drafts are never shown to travellers or Bento Man, so it leaves new plans straight away. Verify it again once fixed. There is no separate "hide" button. (From reading the code, not tried on live: stops already saved in a trip stay in that trip.)

**While `readonly` is on**, there's no need to hide a place: Bento Man and new plans are paused. Turn read-only off, then save the place in Admin. Saving is refused while read-only, and **the admin place editor is not protected**: a refused save loses the edits typed into it, so don't start editing while a switch is on.

Last resort only, if a place must go while read-only stays on: a live change with no backup. In Supabase → SQL editor, with the place's exact id:

```sql
update public.places
   set verification_status = 'draft', verified_by = null, last_verified = null
 where id = 'the-exact-place-id'
returning id, verification_status;
```

This is what the Admin save does (`bento/src/app/admin/actions.ts`, `savePlace`). It should list exactly one row, that id with `draft`; no row or more than one, stop and look. It is undone by verifying the place again in Admin (`/admin/review`) once read-only is off.

Then fix the source: the seed file and a migration for loaded rows, loaded by the runbook in [deploying](deploying.md) (list the rows first, one transaction).

**Travellers:** if people may have planned around the wrong fact, a banner is too broad: email those with the place in a trip, if you can tell who.

## Nobody noticing

Today nothing pages you; you find out from a traveller or by looking. Free ways to hear sooner, none set up yet:

- **Vercel** emails the deployment's creator when a deployment fails, by default, and sends usage warnings; on all plans ([Vercel: notifications](https://vercel.com/docs/notifications)). Check your Vercel notification settings have email on. It has no up-or-down alert.
- **Supabase** emails before pausing a Free project and once it's paused ([free plan pausing](https://supabase.com/docs/guides/platform/free-plan-pausing)).
- **An uptime check** from outside: UptimeRobot's free plan checks a web address every 5 minutes, 50 of them ([pricing](https://uptimerobot.com/pricing/)); Better Stack's free tier has 10 monitors with email alerts ([pricing](https://betterstack.com/pricing)). Point it at **`https://bentoman.app/api/health`**, expecting status 200:
  - **200** `{"ok":true}`: the site is up and the database answered one small read within 2 seconds.
  - **503** `{"ok":false}`: the site is up but the database didn't answer (down, paused, too slow, or the 402 restriction over the size quota, which answers every request). Go to "The database down or paused", or "The database refusing writes" for the 402.
  - **503** `{"ok":false,"maintenance":true}`: the `down` switch is on (the database isn't asked).
  - No answer at all, or another error: the site itself (Vercel, or the domain) is the problem.

  It reads, so it **doesn't notice "The database refusing writes" when Supabase has made the database read-only** for a full disk: reads still work there, so it stays 200 while saving and signing in fail. Vercel → Logs (`read-only transaction`) and Supabase's usage page are the signs for that.

  It needs no sign-in, says nothing about why it failed, is never cached, and asks the database at most once every 5 seconds per server however often it is called, so a check every minute costs nothing that matters (`bento/src/lib/health.ts`). A second check on `https://bentoman.app/` (the home page, no database) tells "the site is down" from "the database is down". A monitor calling it every few minutes is real database activity, so while it runs the free Supabase project is in practice never paused for inactivity, and the pause warning emails stop: a benefit. Nothing has been signed up for: that's the owner's choice.

## After the incident

1. Turn the switches off, redeploy, check from a phone.
2. Post "Bento is back" where you told people.
3. Write down what happened, when, what you did and what travellers saw (a lesson in the knowledge base if it taught something).
4. A test that would have caught it, and a fix, on a branch.
5. Look at this page: was a step wrong or missing? Fix it.

## Not covered yet

- No backups (above). No restore procedure, because there is nothing to restore from.
- No automatic alerting and no uptime target ([reliability](../40-non-functional/reliability.md)).
- A switch needs a redeploy (a few minutes). A switch that acts within seconds would need a runtime store such as Vercel's Edge Config: not set up.
