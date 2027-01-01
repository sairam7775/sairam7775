-- Bento · 0062 · trip reminders: the traveller's switch and a record of
-- each reminder sent
--
-- A traveller may ask for two emails per trip: about a week before it
-- starts and the day before. Off until they say yes, in Settings or on a
-- trip page. Nothing here sends anything: the app's cron route does, and
-- only while BENTO_TRIP_REMINDERS is set (docs/bento/50-operations/email-smtp.md).
--
-- trip_reminder_choices: one row per account that ever chose, holding the
--   answer now, when and where it was given and the words shown, and the
--   last yes after it is taken back (the record of consent). Travellers
--   read their own row; they write it only through set_trip_reminders(),
--   which takes the time from the database, never from a client. The stop
--   link in each reminder turns it off through stop_trip_reminders(),
--   service role only.
-- trip_reminder_sends: one row per trip and kind, claimed just before a
--   reminder is sent. The primary key is the guard: a second claim, a cron
--   retry or two runs at once find the row and send nothing. Service role
--   only. Goes with the trip.
--
-- due_trip_reminders() and claim_trip_reminder() read auth.users (the
-- address and whether it is confirmed), so they are security definer and
-- granted to the service role alone.
--
-- Dates are Japan calendar dates: the app passes today's date in Japan
-- (tokyoToday), and a trip's start_date is a date in Japan. A week
-- reminder is due from 7 days before the start down to 3 (so a missed
-- run or a trip dated late still gets one), the day-before reminder only
-- on the day before.
--
-- "Safe to run again" (create ... if not exists, create or replace) holds only
-- on a database that never had an earlier draft of this file: 0062 changed
-- shape while in review and was never applied anywhere, so it has no
-- upgrade path from a draft. On a database that has it, undo it first
-- (docs/bento/50-operations/deploying.md).
--
-- Either deploy order is safe: the app from before never reads these, and
-- the app after reads a database without them as "not ready" (42P01 or
-- PGRST205 for the table, PGRST202 for a function) and shows no switch and
-- sends nothing. Additive: nothing existing changes.

-- The words a key stands for. Keep 'consent-v1' equal to the app's
-- copy.tripReminders.consent and 'stop-link-v1' to
-- copy.tripReminders.stop.recorded (src/lib/db/trip-reminders-wording.test.ts);
-- new words get a new key, so old records keep what was shown then.
create or replace function public.trip_reminder_wording(p_key text)
returns text
language sql
immutable
set search_path = public, pg_temp
as $$
  select case p_key
    when 'consent-v1' then 'Email me about a week before each of my trips starts, and again the day before, with what the plan still needs and the first day''s plan.'
    when 'stop-link-v1' then 'Turned off with the link in a trip reminder email.'
  end
$$;

revoke execute on function public.trip_reminder_wording(text) from public, anon, authenticated;
grant execute on function public.trip_reminder_wording(text) to service_role;

create table if not exists public.trip_reminder_choices (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  enabled      boolean not null default false,
  changed_at   timestamptz not null default now(),
  changed_from text not null check (changed_from in ('settings', 'trip', 'email')),
  wording      text not null check (char_length(wording) between 1 and 600),
  yes_at       timestamptz,
  yes_from     text check (yes_from in ('settings', 'trip')),
  yes_wording  text check (char_length(yes_wording) between 1 and 600)
);

comment on table public.trip_reminder_choices is
  'Whether an account wants trip reminder emails, with when, where and in what words it last chose, and its last yes. Written only by set_trip_reminders() and stop_trip_reminders().';

alter table public.trip_reminder_choices enable row level security;

drop policy if exists "own trip reminder choice" on public.trip_reminder_choices;
create policy "own trip reminder choice" on public.trip_reminder_choices
  for select to authenticated using (user_id = auth.uid());

revoke all on public.trip_reminder_choices from anon;
revoke insert, update, delete, truncate, references, trigger on public.trip_reminder_choices from authenticated;
grant select on public.trip_reminder_choices to authenticated;


create table if not exists public.trip_reminder_sends (
  trip_id     uuid not null references public.trips (id) on delete cascade,
  kind        text not null check (kind in ('week', 'eve')),
  start_date  date not null,
  status      text not null default 'sending' check (status in ('sending', 'posting', 'sent', 'failed', 'retry')),
  attempts    int not null default 1 check (attempts between 1 and 10),
  claimed_at  timestamptz not null default now(),
  finished_at timestamptz,
  primary key (trip_id, kind)
);

comment on table public.trip_reminder_sends is
  'One row per trip reminder claimed (kind week or eve), so none is sent twice. Service role only.';

alter table public.trip_reminder_sends enable row level security;
revoke all on public.trip_reminder_sends from anon, authenticated;

-- The traveller's own switch, with the key of the words shown. An answer
-- equal to the one saved changes nothing, so the record keeps when the yes
-- was first given.
create or replace function public.set_trip_reminders(p_on boolean, p_from text, p_wording_key text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  me uuid := auth.uid();
  words text;
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if p_on is null or p_from is null or p_from not in ('settings', 'trip') then
    raise exception 'unknown answer' using errcode = '22023';
  end if;
  words := case when p_wording_key like 'consent-%' then public.trip_reminder_wording(p_wording_key) end;
  if words is null then
    raise exception 'unknown wording' using errcode = '22023';
  end if;

  insert into public.trip_reminder_choices as c (user_id, enabled, changed_at, changed_from, wording, yes_at, yes_from, yes_wording)
  values (me, p_on, now(), p_from, words,
          case when p_on then now() end, case when p_on then p_from end, case when p_on then words end)
  on conflict (user_id) do update
    set enabled      = excluded.enabled,
        changed_at   = excluded.changed_at,
        changed_from = excluded.changed_from,
        wording      = excluded.wording,
        yes_at       = coalesce(excluded.yes_at, c.yes_at),
        yes_from     = coalesce(excluded.yes_from, c.yes_from),
        yes_wording  = coalesce(excluded.yes_wording, c.yes_wording)
    where c.enabled is distinct from excluded.enabled;
  return p_on;
end;
$$;

revoke execute on function public.set_trip_reminders(boolean, text, text) from public, anon;
grant execute on function public.set_trip_reminders(boolean, text, text) to authenticated;

-- The stop link: off, from 'email', only if it was on. True when it changed.
create or replace function public.stop_trip_reminders(p_user uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.trip_reminder_choices
     set enabled = false, changed_at = now(), changed_from = 'email', wording = public.trip_reminder_wording('stop-link-v1')
   where user_id = p_user and enabled;
  return found;
end;
$$;

revoke execute on function public.stop_trip_reminders(uuid) from public, anon, authenticated;
grant execute on function public.stop_trip_reminders(uuid) to service_role;

-- Whether a trip's reminder of this kind is due on p_today (a Japan date).
create or replace function public.trip_reminder_window(p_kind text, p_start date, p_today date)
returns boolean
language sql
immutable
set search_path = public, pg_temp
as $$
  select case p_kind
    when 'week' then p_start - p_today between 3 and 7
    when 'eve'  then p_start - p_today = 1
  end
$$;

revoke execute on function public.trip_reminder_window(text, date, date) from public, anon, authenticated;
grant execute on function public.trip_reminder_window(text, date, date) to service_role;

-- Whether a send row may be claimed again: Resend refused it for now, or a
-- run claimed it and never got as far as posting, over 30 minutes ago;
-- either under three tries. Never a 'posting' row: that email may have gone.
create or replace function public.trip_reminder_reclaimable(p_status text, p_attempts int, p_claimed_at timestamptz)
returns boolean
language sql
stable
set search_path = public, pg_temp
as $$
  select p_attempts < 3
     and (p_status = 'retry' or (p_status = 'sending' and p_claimed_at < now() - interval '30 minutes'))
$$;

revoke execute on function public.trip_reminder_reclaimable(text, int, timestamptz) from public, anon, authenticated;
grant execute on function public.trip_reminder_reclaimable(text, int, timestamptz) to service_role;

-- Reminders due on p_today and not yet claimed (or claimable again): the trip's owner only
-- (a shared link's readers have no account here), switched on, with a
-- confirmed address, for a trip with dates and at least one city.
create or replace function public.due_trip_reminders(p_today date, p_limit int)
returns table (trip_id uuid, user_id uuid, email text, kind text, start_date date)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select t.id, t.user_id, u.email::text, k.kind, t.start_date
    from public.trips t
    join public.trip_reminder_choices c on c.user_id = t.user_id and c.enabled
    join auth.users u on u.id = t.user_id
   cross join (values ('week'), ('eve')) as k (kind)
   where t.start_date is not null
     and u.email is not null and u.email <> ''
     and u.email_confirmed_at is not null
     and public.trip_reminder_window(k.kind, t.start_date, p_today)
     and exists (select 1 from public.trip_cities tc where tc.trip_id = t.id)
     and not exists (select 1 from public.trip_reminder_sends s
                      where s.trip_id = t.id and s.kind = k.kind
                        and not public.trip_reminder_reclaimable(s.status, s.attempts, s.claimed_at))
   order by t.start_date, t.id, k.kind
   limit greatest(coalesce(p_limit, 0), 0)
$$;

revoke execute on function public.due_trip_reminders(date, int) from public, anon, authenticated;
grant execute on function public.due_trip_reminders(date, int) to service_role;

-- Claims one reminder just before it is sent, returning the claim's time
-- as its token (null when nothing was claimed). Checks everything again in
-- the same statement (the trip still exists with the start date that was
-- read, still in its window, the owner still switched on and confirmed),
-- then inserts, or takes over a row that may be claimed again. The primary
-- key, and the row lock a takeover waits on, make two claims at once end
-- with one winner.
create or replace function public.claim_trip_reminder(p_trip uuid, p_kind text, p_start date, p_today date)
returns timestamptz
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  at timestamptz;
begin
  if p_kind is null or p_kind not in ('week', 'eve') then
    raise exception 'unknown reminder kind' using errcode = '22023';
  end if;
  insert into public.trip_reminder_sends as s (trip_id, kind, start_date, claimed_at)
  select t.id, p_kind, t.start_date, clock_timestamp()
    from public.trips t
    join public.trip_reminder_choices c on c.user_id = t.user_id and c.enabled
    join auth.users u on u.id = t.user_id and u.email_confirmed_at is not null
   where t.id = p_trip
     and t.start_date = p_start
     and public.trip_reminder_window(p_kind, t.start_date, p_today)
  on conflict (trip_id, kind) do update
    set status = 'sending', attempts = s.attempts + 1, claimed_at = excluded.claimed_at,
        start_date = excluded.start_date, finished_at = null
    where public.trip_reminder_reclaimable(s.status, s.attempts, s.claimed_at)
  returning s.claimed_at into at;
  return at;
end;
$$;

revoke execute on function public.claim_trip_reminder(uuid, text, date, date) from public, anon, authenticated;
grant execute on function public.claim_trip_reminder(uuid, text, date, date) to service_role;

-- Moves a claimed reminder on, only for the claim that holds it (its token):
-- sending → posting just before the email goes to Resend (after which it is
-- never claimed again), then posting → sent, failed or retry. False when the
-- claim isn't that one any more or the step isn't allowed: the sender then
-- doesn't post.
create or replace function public.mark_trip_reminder(p_trip uuid, p_kind text, p_claim timestamptz, p_status text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.trip_reminder_sends
     set status = p_status,
         finished_at = case when p_status = 'posting' then null else now() end
   where trip_id = p_trip and kind = p_kind and claimed_at = p_claim
     and ((p_status = 'posting' and status = 'sending')
       or (p_status in ('sent', 'failed', 'retry') and status = 'posting'));
  return found;
end;
$$;

revoke execute on function public.mark_trip_reminder(uuid, text, timestamptz, text) from public, anon, authenticated;
grant execute on function public.mark_trip_reminder(uuid, text, timestamptz, text) to service_role;
