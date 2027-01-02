---
type: runbook
status: accepted
code:
  - bento/vercel.json
  - bento/next.config.ts
  - bento/src/proxy.ts
  - bento/src/lib/maintenance/
last_reviewed: 2027-01-03
---

# Deploying

## When to use it

Setting up or changing the Vercel deployment. Day to day, **merging to `main` deploys production**, and each PR gets a preview.

## Before you start

Access to the Vercel team `bento-box` and the Supabase project.

## Settings that must be right

- **Root directory: `bento`.** The repo also holds docs and design files; without this setting, Vercel finds no `package.json`.
- **Production branch:** `main`.
- **Region:** `bento/vercel.json` pins the functions to `hnd1` (Tokyo), next to the database in `ap-northeast-1`. One chat turn makes several database round trips, so **move both together or neither** ([region move](supabase-region-move.md)).
- Security headers live in `next.config.ts`, so they apply on any host.
- **Skipping unchanged builds:** `ignoreCommand` in `bento/vercel.json` skips a deployment when nothing under `bento/` changed since the branch's last deployed commit. If that commit is gone (the branch was rewritten) or git fails, it builds rather than failing the deployment. Tested in `src/lib/vercel-config.test.ts`. A redeploy of the version that's already live always builds, so a changed variable goes live with a redeploy.

## Environment variables

| Variable | Where it comes from | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → Data API | Production and Preview each have their own copy |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → API keys (publishable) | Safe in the browser |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → API keys (secret) | **Server only**: it bypasses every RLS policy |
| `BENTO_BOOKING_REF_KEY` | `openssl rand -base64 32` | Encrypts booking references. **Don't lose it:** rotating it makes every stored reference unreadable |
| `BENTO_MAN_PROVIDER`, `BENTO_MAN_MODEL`, `BENTO_MAN_EFFORT`, a model API key | The model provider | See [Bento Man (software)](../30-software/bento-man.md) |
| `BENTO_MONTHLY_SPEND_CAP_USD` | Owner's choice | AI spend per user per month; defaults to 20 ([costs](../40-non-functional/costs.md)) |
| `BENTO_GLOBAL_MONTHLY_SPEND_CAP_USD` | Owner's choice | AI spend for everyone together per month; defaults to 50 |
| `BENTO_RESEND_API_KEY` | Resend → API keys, sending access only | Production only. Sends the welcome email; unset, none is sent ([email](email-smtp.md)) |
| `BENTO_GOOGLE_SIGN_IN` | `1` to show "Continue with Google" | Only after the Google provider is set up in Supabase |
| `NEXT_PUBLIC_SITE_URL` | The live address, `https://bentoman.app` | Production. Built in: a change needs a new build |
| `NEXT_PUBLIC_POSTHOG_KEY`, `POSTHOG_PERSONAL_API_KEY`, `POSTHOG_PROJECT_ID` | PostHog (EU) | Analytics and its deletion ([privacy](../40-non-functional/privacy.md)) |
| `CRON_SECRET` | Random | Protects the daily crons: the analytics-deletion retry and trip reminders |
| `BENTO_TRIP_REMINDERS` | Unset (off) or `on` | Trip reminder emails. Unset, the daily cron reads and sends nothing. `on` only after the owner's OK, with 0062 applied and `BENTO_RESEND_API_KEY` set; see below |
| `BENTO_CSP_STRICT` | Unset (off), `report-only` or `enforce` | The stricter script policy ([security](../40-non-functional/security.md)); see below. Read on each request, so a change goes live with a redeploy |
| `BENTO_MAINTENANCE`, `BENTO_MAINTENANCE_NOTE`, `BENTO_MAINTENANCE_UNTIL` | Unset (off), `readonly` or `down`; optional plain text | The emergency switch: see "Emergency switches" below |
| `BENTO_BANNER`, `BENTO_BANNER_LEVEL` | Unset, or plain text; `info` or `warn` | A thin notice on every page: see "Emergency switches" below |

Production and Preview each hold their own copy of a variable; change both when switching projects.

## Emergency switches

When to use them, step by step: [emergencies](emergencies.md).

Four variables let the owner pause Bento or say something to every visitor without a code change. They are read from the server's environment on every request, never from the database (which may be what is down), and cost nothing to run. Code: `bento/src/lib/maintenance/`, `bento/src/proxy.ts`, `bento/src/components/notices/`.

| Variable | Values | What travellers get | To turn on or off | How long it takes |
|---|---|---|---|---|
| `BENTO_MAINTENANCE` | unset (off) | Bento as usual | — | — |
| | `readonly` | Everything opens, prints and downloads as usual, with a strip at the top: "Changes are paused for a little while…". Every save (a new share link too), Bento Man's chat, "Read it", new accounts, password resets and Delete account are refused with one message (Delete account says to write to hello@bentoman.app: there is no queue for it). Edit trip's and the trip review's Save buttons are off, with a line saying why, because a refusal would lose what was typed. Signing in, the one-time age question, an admin's second factor and a trip reminder's stop link still work (the stop link withdraws consent, so it must never fail quietly). The daily crons do nothing. See "What read-only still writes" below | Vercel → the project → Settings → Environment Variables → Production: add or edit `BENTO_MAINTENANCE`, Save, then Deployments → the current production deployment → ⋯ → Redeploy. To turn off, delete the variable and redeploy the same way | One build (the redeploy): a few minutes. Instant Rollback is quicker but doesn't change variables |
| | `down` | Only the home page (signed out), the guides, the policy pages, the sign-in pages (with a notice in place of the form) and a reminder's stop page (which says to come back later) are served; Supabase isn't asked anything. Every other page answers 503 with the maintenance page (Bento Man's still drawing, "Bento is resting for a bit", the note and time back if set, links to try again, the guides and the home page); every `/api` route and cron answers 503 JSON `{"error":"maintenance","level":"down","message":…}` | The same | The same |
| | `off`, `false`, `0`, `no`, `none` | Off, like unset | — | — |
| | any other value | Counts as `down`: a switch turned on in a hurry must never quietly do nothing (a misspelt `readonly` too). The admin page names the value it read, but it isn't served while down: check the spelling in Vercel | — | — |
| `BENTO_MAINTENANCE_NOTE` | plain text, up to 200 characters | A line under "From us:" on the maintenance page | The same as above | The same |
| `BENTO_MAINTENANCE_UNTIL` | plain text, up to 80 characters, e.g. `about 15:00 Japan time` | "Back by: …" on the maintenance page | The same | The same |
| `BENTO_BANNER` | plain text, up to 160 characters | A thin notice at the top of every page, with a close button; closed, it stays closed until the browser closes (the `bento_banner` cookie), and a new text shows again | The same | The same |
| `BENTO_BANNER_LEVEL` | `info` (default) or `warn` | Grey, or the yellow "worth knowing" tint | The same | The same |

Every answer of the switch carries `Cache-Control: no-store`, `CDN-Cache-Control: no-store`, `Retry-After: 300`, `X-Robots-Tag: noindex, nofollow` and `x-bento-maintenance: readonly|down`, so no cache keeps the maintenance page after the switch is off and search engines don't take it in. Text from the variables is one plain line: control characters are removed, it is cut at its limit on a word, and it is escaped wherever it is drawn.

**Check it took effect:** from a phone on mobile data (not your home network), open `https://bentoman.app/trips`: `down` shows the maintenance page; `readonly` shows your trips with the strip at the top. Or `curl -sI https://bentoman.app/trips | grep -i x-bento-maintenance`. While Bento is up, Admin (`/admin`) has a line saying what the running site reads: "Emergency switches: maintenance read-only · banner on (info)". While down, that page isn't served: the header is the check.

**What a paused write does:** every server action and every route handler that writes meets one guard first, before it reads or writes anything (`lib/maintenance/guard.ts`): a form goes back to its page with the message as `?error`, and a form that hands its answers back (Plan a Japan trip's blank trip and ready-made trips, Bookings' form) keeps what was typed. While down, a form goes to the home page instead, because a server action's redirect draws its page past the proxy. The chat puts the traveller's words back in the box. `guard-coverage.test.ts` fails on a new action or route without the guard (or exported in any other shape), and `actions-paused.test.ts` and `routes-paused.test.ts` run every action and every route handler under both levels with a database that throws if touched.

**What read-only still writes.** Read-only stops Bento's own writes to travellers' data. It is not write-free: signing in writes a row to the sign-in limiter (`take_auth_token`) and Supabase Auth writes sessions and token refreshes and uses up one-time email-link tokens; the one-time age question writes its answer; a reminder's stop link writes the stop. "Continue with Google" with an address that has no account yet makes one at Google's return, in Supabase, before Bento can tell it is new, so read-only doesn't stop it (the new account then can't save anything). A password-reset link still signs the person in; the new-password page then says a new password can't be saved yet, in place of its form.

**A request is a server action only when it is a POST with Next.js's `Next-Action` header.** Only those pass the proxy while down (to meet their guard): a GET or HEAD with the header is answered like any other page, and no other header or parameter (`RSC`, `Next-Router-*`, `_rsc`, a prefetch) lets anything past. A form posted without script (the action's id in the body, no header) is a plain POST and gets the maintenance page.

**The crons while paused:** Vercel doesn't retry a cron call that fails ([Vercel: managing cron jobs](https://vercel.com/docs/cron-jobs/manage-cron-jobs)), so a paused day's run is simply skipped. The analytics-deletion retry loses nothing: its rows stay queued and no try is counted, so the next day's run picks them up. A week-before trip reminder is sent on a later day (it may go 3 to 7 days before the trip); a day-before reminder that fell due on a paused day is not sent.

## The domain

`bentoman.app` is registered with Cloudflare, which also holds its DNS. Two records point it at Vercel, both "DNS only" (Cloudflare's proxy gets in Vercel's way): an A record for the domain itself and a CNAME for `www`, with the values Vercel shows under Settings → Domains. `www.bentoman.app` forwards to `bentoman.app`. The other records there belong to [email](email-smtp.md): MX, TXT and the `send` CNAME. Don't delete them, or sign-up and reset emails stop.

To move to another address, a sign-in must start and finish on the same one, so do these together: `NEXT_PUBLIC_SITE_URL` with a new build, Supabase's Site URL and redirect URLs (below), then forward the old address in Vercel so shared links keep working. Travellers sign in once more on the new address.

## Supabase settings that go with a deploy

- **URL Configuration:** Site URL `https://bentoman.app`; redirect URLs `https://bentoman.app/**`, `https://bento-zeta-six.vercel.app/**` (the address before 26 December 2026) and `http://localhost:3000/**` (and `https://*-bento-box.vercel.app/**` only if testing sign-in on previews).
- **Email templates** need a token-hash link, so they work in any browser. Supabase's default PKCE links only work in the browser that asked. Bento's own are in `bento/supabase/templates/`, ready to paste; editing them needs custom SMTP ([email](email-smtp.md)). Their links are:
  - Reset password: `{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=recovery`
  - Confirm sign up: `{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email`

  An email link then stops at "Is this your account?" before signing in, so no template change is needed for that.

  Send resets from Bento's own form, not from Supabase's dashboard (Users → Send password recovery): those carry no page to return to, so the link in Bento's template doesn't work.

## Applying 0057 (the age confirmation)

`bento/supabase/migrations/0057_adult_confirmation.sql` adds `user_preferences.adult_confirmed_at`, its guard trigger, `confirm_adult()` and the new `handle_new_user`, and records the tick of email sign-ups made since the app's deploy ([data model](../30-software/data-model.md)). Apply it **right after the pull request merges**. Either order is safe: until it lands, the new code asks nobody and refuses nobody, and logs `apply migration 0057` on every signed-in page view; the old code never touches the column.

1. **Before:** in the Supabase SQL editor, run the probe. It should say `false`, `0`, and how many accounts signed up with the box ticked since the deploy (often `0`):

   ```sql
   select
     exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'user_preferences'
               and column_name = 'adult_confirmed_at') as has_column,
     (select count(*) from pg_proc where proname = 'confirm_adult') as has_function,
     (select count(*) from auth.users
       where (raw_user_meta_data -> 'adult_confirmed') = 'true'::jsonb) as ticked_at_sign_up;
   ```

2. Paste the migration's whole file into the SQL editor and run it once (it is safe to run again: a second run changes nothing).
3. **After:** the same probe says `true`, `1` and the same `ticked_at_sign_up`. Then check the guard, the grants and the backfill:

   ```sql
   select tgname from pg_trigger where tgname = 'user_preferences_adult_guard';  -- one row
   select has_table_privilege('authenticated', 'public.user_preferences', 'delete') as can_delete,  -- false
          has_function_privilege('anon', 'public.confirm_adult()', 'execute') as anon_can_confirm;  -- false
   select count(*) filter (where adult_confirmed_at is not null) as confirmed,  -- equals ticked_at_sign_up
          count(*) as accounts
     from public.user_preferences;
   ```

   The backfilled accounts carry the time they were created, when they ticked the box; every other account is empty and is asked once.

4. Sign in fresh with an existing account: "One question before you start" comes first, and after "I'm 18 or older" the trips page opens. Signing in again doesn't ask.

**Undo** (only if it must come out; the app copes, asking nobody again until it's back, and the recorded times are lost). `handle_new_user` names the column, so it goes back to its form before 0057 **first**: dropping the column while it still names it breaks every sign-up. The bench runs this block (`supabase/race-tests/adult-confirmation.test.ts`):

```sql
-- Undo 0057
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.user_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
drop trigger if exists user_preferences_adult_guard on public.user_preferences;
drop function if exists public.guard_adult_confirmed();
drop function if exists public.confirm_adult();
grant delete on public.user_preferences to anon, authenticated;
alter table public.user_preferences drop column if exists adult_confirmed_at;
```

## Applying 0059 (places under cover, the day's rain mark)

**Applied on live on 2 January 2027** (after 0060, which went on 31 December): 660 places, of which 40 were set indoor, 72 partly and 31 outdoor, and 517 kept their category's default; no day was marked then. Follow the steps below for any other project.

`bento/supabase/migrations/0059_place_shelter.sql` adds `places.shelter` (set by id for the 144 seed places whose category's level is wrong; null is the category's default), `itinerary_days.under_cover` (a day planned for rain the traveller mentioned), `clear_under_cover`, and a stale check in `apply_proposal` and `apply_proposal_with_dates` ([place data](../30-software/place-data.md), [data model](../30-software/data-model.md)). **Order: either way round**; the app reads again without either column on a database that has none. Apply it before loading a seed export that writes `places.shelter`.

1. **Before:** in the Supabase SQL editor, run the probe. It should say `0`, `41` and nothing (null) for the function:

   ```sql
   select
     (select count(*) from information_schema.columns
       where table_schema = 'public'
         and (table_name, column_name) in (('places', 'shelter'), ('itinerary_days', 'under_cover'))) as new_columns,
     (select count(*) from information_schema.columns
       where table_schema = 'public' and table_name = 'places_public') as view_columns,
     to_regprocedure('public.clear_under_cover(uuid, date)') as clear_function;
   ```

   If it already says `2`, 0059 is in: stop.

2. **Run the whole file once, as one transaction with a lock timeout.** It changes `places` and `itinerary_days` and replaces the view and both proposal functions, so it has to wait for locks on tables every trip page reads; the timeout makes it give up instead of holding those pages up behind it. In the SQL editor, put `begin;` and `set local lock_timeout = '10s';` before the file's text and `commit;` after it, and run it all as one script. With psql, `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction -c "set local lock_timeout = '10s'" -f bento/supabase/migrations/0059_place_shelter.sql` does the same. If anything fails, a lock timeout included, nothing is kept: in the SQL editor run `rollback;` before anything else, check with the probe that it still says `0`, and try again later.

   **A second run fails at once and changes nothing.** The file has no `if not exists`, so on a database that already has it, its first line fails (the `shelter` column already exists) and, being one transaction, the run changes nothing.

3. **After:** the same probe says `2`, `42` and `clear_under_cover(uuid,date)`. Then check the levels, the rain marks and the grant:

   ```sql
   select coalesce(shelter, 'default') as shelter, count(*) from public.places group by 1 order by 1;
     -- at most 40 indoor, 72 partly and 32 outdoor; every other place: default
   select count(*) from public.itinerary_days where under_cover;  -- 0
   select has_function_privilege('anon', 'public.clear_under_cover(uuid, date)', 'execute') as anon_can_clear;  -- false
   ```

   The levels are set by id, and an id the database doesn't have is skipped without an error, so a project missing some seed places shows fewer than the file's 40, 72 and 32 (live had 31 outdoor). More than those numbers means something else wrote the column.

4. On the site, tell Bento Man a day of a planned trip will be rainy and accept his new plan: the day box shows the rain cue, and its Clear takes it away.

**Lesson from live.** Before running 0059 there, the checksum of live's `apply_proposal` didn't match the repo's text of it (from 0036). The only difference was comment lines, which had been left out when 0036 was first applied; the code was the same. So when a function's checksum on a database doesn't match the repo, compare the two bodies with comment lines taken out before treating it as a real difference.

**To undo 0059**, run `bento/supabase/undo/0059_place_shelter.sql` whole (tested on the race bench in `undo.test.ts`). It loses every day's rain mark, which is kept nowhere else, and the shelter levels, which the seeds still hold. Any app version keeps working after it: each reads again without the columns, and every place takes its category's level.

## Applying 0060 and the regenerated seeds (place hours, the Moiwa walk)

The live graph and places are read from Supabase, so a merged change to the seeds does nothing on the site until it is loaded. This one has three parts, in this order, each safe to run twice and with old code (from the seed files, only this change's rows: step 3): `bento/supabase/seed_transit.sql` (the Moiwa foot station's pin, the 11-minute walk from Ropeway-iriguchi, and each ropeway direction's note with the shuttle's hours), `bento/supabase/seed_places_draft.sql` (draft rows only), then `bento/supabase/migrations/0060_shrine_hours.sql` (the same place facts by id, for rows already verified: Hiroshima Toshogu and Nezu Shrine's hours, Nezu's 1 January hours, Gunkanjima's required booking, the Carp game's 2027 closed days, and the new tips of Zojo-ji, Kato Shrine, Gunkanjima and the Carp game).

1. **Before:** in the Supabase SQL editor, note what the probe says (before: walk `8`, pin `43.0269`, Nezu without hours, Gunkanjima `recommended`, Carp `0`):

   ```sql
   select (select minutes from station_edges where from_station = 'ropeway-iriguchi' and to_station = 'moiwa-sanroku' and line = 'walk') as moiwa_walk,
          (select round(extensions.ST_Y(coords::extensions.geometry)::numeric, 4) from stations where id = 'moiwa-sanroku') as foot_lat,
          (select opens_at || '-' || closes_at from places where id = 'tky-nezu-shrine') as nezu,
          (select booking_req from places where id = 'ngs-gunkanjima') as gunkanjima,
          (select cardinality(closed_dates) from places where id = 'hir-carp-game') as carp_closed_days;
   ```

2. **List what will change.** Before loading anything, have a list of exactly which rows will be added or changed on live, checked by eye, with anything that isn't part of this release left out. The seed files also hold networks, flights and fare changes for cities that are in the repo but not yet approved for live, so a whole file would load those too. The owner has a comparison tool for making the list; it is the owner's own and isn't in this repository.
3. **Load only the listed rows,** in one transaction. A seed file can hold several statements: `seed_transit.sql` has one for `stations`, then one for `station_edges`, and `seed_places_draft.sql` has one per city. For each statement the listed rows belong to, in file order (stations before edges, and the files in the order above), copy:
   - that statement's `insert into … values` line;
   - its listed rows, each the whole bracketed tuple (a row can run over more than one line), the last one without its trailing comma;
   - its own closing part, from `on conflict` through its `;`. In `seed_places_draft.sql` that part runs over two lines and ends with `where places.verification_status = 'draft';`. Keep that line: without it the statement overwrites verified places on live and sets them back to draft.

   Put `begin;` before the first statement and `commit;` after the last, and run it all as one script. If anything fails, nothing is kept: in the SQL editor, run `rollback;` before anything else and check with the probe that nothing changed. With psql, `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction -f change.sql` does the same without the `begin;` and `commit;` lines. Then run `0060` whole; it touches only the rows it names. Never load a whole seed file onto live without the owner's OK.
4. **After:** the probe says `11`, `43.0315`, `06:00:00-17:00:00`, `required`, `293` (2027's 365 days less its 72 home games). Then check the route from the database, the streetcar, the walk and the ropeway adding up to 59 minutes:

   ```sql
   select sum(minutes) from station_edges
    where (from_station, to_station, line) in (('susukino-tram', 'ropeway-iriguchi', 'Sapporo Streetcar (loop)'),
                                               ('ropeway-iriguchi', 'moiwa-sanroku', 'walk'),
                                               ('moiwa-sanroku', 'moiwa-sancho', 'Mount Moiwa Ropeway and Mini Cable Car'));  -- 59
   ```

5. On the site, ask Bento Man for the way from Susukino to Mount Moiwa (or open a Sapporo day with the viewpoint): the walk from Ropeway-iriguchi reads 11 minutes, and the ropeway's line names the shuttle's hours.

**Undo:** not needed for safety (these are facts, read by old and new code alike); to go back, load the same rows (never the whole files) from the commit before this change, copied and run the same way as in step 3 (for each statement, its `insert into … values` line, the rows, and its own closing part through its `;`, the places' `where places.verification_status = 'draft'` line included, all in one transaction), and set the five rows back by hand.

## Applying 0063 (rapid trains stop at Inari)

`bento/supabase/migrations/0063_inari_rapid.sql` sets three texts: Fushimi Inari's tip, and the note on the JR Nara Line ride between Tofukuji and Inari, each way. It is safe to run twice and with any version of the app. Nothing else from the seed files needs loading.

Before and after, this lists the three texts; before, each says the Rapid does not stop at Inari, and after, none does:

```sql
select local_tip from places where id = 'kyt-fushimi-inari'
union all
select note from station_edges where line = 'JR Nara Line · Local' and 'inari' in (from_station, to_station);
```

The site shows the new note within ten minutes, when each server reads the train data again.

## Trip reminders: 0062 and turning them on

Merging the code changes nothing for anyone, and neither does applying 0062: while `BENTO_TRIP_REMINDERS` is unset, the Settings switch, the trip page's offer and the privacy page's paragraph about reminders aren't shown, nothing is read, and nothing is sent. So nobody can say yes to emails that never come. **Order: the app, then 0062, then the flag.** The app without 0062 is safe too (with the flag on it shows no switch or offer and says once in the log that the table is missing); 0062 without the app is unused tables and functions.

1. **The owner reads the previews and the privacy wording** (`npx tsx scripts/export-email-templates.ts <folder>` writes both reminders for a made-up trip, and three cases where less can be said) and says yes.
2. **Merge and deploy the app** (the flag still unset).
3. **Apply 0062** to the live project (SQL editor, the whole file; additive, and safe to run again on a database that never had an earlier draft of it, which none has). Check: `select to_regclass('public.trip_reminder_choices'), to_regclass('public.trip_reminder_sends');` returns both names.
4. **Set the privacy page's date:** `copy.privacy.updated(true)` in `bento/src/copy/en.ts` says when the reminders paragraph took effect; change it to the day of step 5 and deploy that one-line change first.
5. **Set `BENTO_TRIP_REMINDERS=on`** in Vercel (Production only), with `BENTO_RESEND_API_KEY` and `CRON_SECRET` already set, and redeploy. The switch, the offer and the privacy paragraph appear with it. The cron (`vercel.json`, `0 0 * * *`: 09:00 in Japan) then sends what is due each day, at most 30 a run ([email](email-smtp.md#trip-reminders)).
6. **Check the switch** in Settings → Privacy & data with the test account: On, then Off; a trip with dates more than a day away offers it.

**To stop sending,** remove `BENTO_TRIP_REMINDERS` and redeploy. The switch, the offer and the privacy paragraph go with it; the answers and the record of what was sent stay, and the stop link in emails already sent keeps working.

**To undo 0062** (only with sending off; it deletes every answer and the record of consent):

```sql
-- Undo 0062
drop function if exists public.mark_trip_reminder(uuid, text, timestamptz, text);
drop function if exists public.claim_trip_reminder(uuid, text, date, date);
drop function if exists public.due_trip_reminders(date, int);
drop function if exists public.trip_reminder_reclaimable(text, int, timestamptz);
drop function if exists public.trip_reminder_window(text, date, date);
drop function if exists public.stop_trip_reminders(uuid);
drop function if exists public.set_trip_reminders(boolean, text, text);
drop table if exists public.trip_reminder_sends;
drop table if exists public.trip_reminder_choices;
drop function if exists public.trip_reminder_wording(text);
```

## Turning on the stricter script policy

Unset, the live site sends today's policy only. Move one step at a time, Preview first, then Production.

1. **Report-only.** Set `BENTO_CSP_STRICT=report-only` and redeploy. Check: `curl -sI https://bentoman.app/ | grep -i content-security` shows today's `Content-Security-Policy` (with `'unsafe-inline'`) and a `Content-Security-Policy-Report-Only` whose `script-src` has a `'nonce-…'`; a second request shows a different nonce. Nothing is blocked that wasn't before.
2. **Watch for a week of real use.** Vercel → Logs, filter `CSP violation`, and look at the lines with `policy: "strict"`. Expect few or none. Read `blockedKind` like this:
   - `inline` (no origin) on `script-src-elem`, repeating: an inline script without the nonce, which the stricter policy would break. Find it (sign in, open the page, look in the browser console) and fix it before going on. The whole-app error page is no exception: when the root layout fails, Next answers with an empty page shell and draws Bento's `global-error.tsx` with scripts, and in a production build those scripts carried the request's nonce (31 December 2026). The prerendered `/_global-error` is Next's own default page, not Bento's, and isn't what a root-layout failure serves ([security](../40-non-functional/security.md)). Without scripts a root-layout failure shows an empty page: a known limit.
   - `url` with Bento's own origin: one of its script files loaded without the nonce. Fix it the same way.
   - `url` with another origin, or `other` (a browser extension's address, or a value no browser sends): usually extensions, so look only if one repeats a lot.
   - `eval`, `wasm-eval`, `data`, `blob`, `self`: something on the page used that. Find which page before going on.

   `CSP reports not logged` means more than 30 a minute on one server: look before going on. Anyone can post a report, so treat these lines as a signal to look at a page, never as proof that something happened.
3. **Enforce.** Set `BENTO_CSP_STRICT=enforce` and redeploy. Check: the same `curl` shows one `Content-Security-Policy` with the nonce and no `'unsafe-inline'` in `script-src`, and no report-only header. If it still shows `'unsafe-inline'`, the host kept `next.config.ts`'s header over the proxy's: go back to report-only and look before trying again. Sign in fresh, open a trip, the chat, Bookings and Settings, and tap Allow and No thanks on the analytics question in a private window, with the browser console open: no policy errors. Keep watching `policy: "strict"` lines for a few days.
4. **Roll back** at any step: unset `BENTO_CSP_STRICT` (or set `off`) and redeploy, or promote the previous deployment. Today's policy is back on the next request. Nothing is stored, so there is nothing to undo.

## Undoing a migration

From 2 January 2027 **every new migration ships with an undo script**, so a bad one can be taken out without improvising on live ([emergencies](emergencies.md#a-bad-migration)).

- **Where:** `bento/supabase/undo/` (its README says the same) with the migration's own file name: `supabase/migrations/0063_example.sql` → `supabase/undo/0063_example.sql`. It puts the schema back exactly as it was before the migration (tables, columns, constraints, indexes, functions with their grants, triggers, policies, views), in an order that never leaves something that still names what it drops (0057's undo restores `handle_new_user` before dropping its column). Data the migration added or changed is lost when it is undone: the migration's section here says what, and when not to run it (for example, only with a feature's switch off).
- **Tested on the race bench:** `supabase/race-tests/undo.test.ts` (in `npm run test:races`, so in CI) finds every undo file, starts a bench with the migrations before it, takes the schema, applies the migration and then the undo, compares (`undoRoundTrip`, `harness.ts`), and applies the migration again, which must work. Every migration file not on main when the convention began (the exact list is in the test, 0001 to 0057, 0060 and 0062) needs an undo file, whatever its number: a 0059 or 0061 opened earlier on another branch too. A real Postgres 17, not PGlite: PGlite has no Supabase roles for the grants.
- **In the runbook:** the migration's section here links to its undo file and says when to run it.
- **Before the convention:** only 0057 (the age confirmation) and 0062 (trip reminders) have an undo, in their sections above; `undo.test.ts` runs both round trips too. No undo is written for the older migrations: most are fixes to earlier ones, and taking one out now would mean a new migration.

## How to check it worked

- The deployment shows **Ready**, and `x-vercel-id` in the response headers includes `hnd1`.
- Sign in fresh (sign out first) with each method; an existing session doesn't test the sign-in code (`knowledge` lesson "test sign-in with a fresh session").

## How to undo it

Vercel → Deployments → promote the previous deployment, or revert the merge on `main`.

## Notes

- `/api/chat` has `maxDuration` 120 seconds; check it against the plan's limit.
- A fresh database gives a working sign-up and an empty product: every city is a stub until places are verified.
