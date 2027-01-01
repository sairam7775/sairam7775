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
-- Either deploy order is safe: the app from before never reads these, and
-- the app after reads a database without them as "not ready" (42P01 or
-- PGRST205 for the table, PGRST202 for a function) and shows no switch and
-- sends nothing. Additive: nothing existing changes.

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

-- The write allowance (0029), like every user table.
drop trigger if exists trip_reminder_choices_charge_insert on public.trip_reminder_choices;
drop trigger if exists trip_reminder_choices_charge_update on public.trip_reminder_choices;
create trigger trip_reminder_choices_charge_insert after insert on public.trip_reminder_choices
  referencing new table as new_rows for each statement execute function public.charge_user_writes();
create trigger trip_reminder_choices_charge_update after update on public.trip_reminder_choices
  referencing new table as new_rows for each statement execute function public.charge_user_writes();

create table if not exists public.trip_reminder_sends (
  trip_id     uuid not null references public.trips (id) on delete cascade,
  kind        text not null check (kind in ('week', 'eve')),
  start_date  date not null,
  status      text not null default 'sending' check (status in ('sending', 'sent', 'failed')),
  claimed_at  timestamptz not null default now(),
  finished_at timestamptz,
  primary key (trip_id, kind)
);

comment on table public.trip_reminder_sends is
  'One row per trip reminder claimed (kind week or eve), so none is sent twice. Service role only.';

alter table public.trip_reminder_sends enable row level security;
revoke all on public.trip_reminder_sends from anon, authenticated;

-- The traveller's own switch. An answer equal to the one saved changes
-- nothing, so the record keeps when the yes was first given.
create or replace function public.set_trip_reminders(p_on boolean, p_from text, p_wording text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if p_on is null or p_from is null or p_from not in ('settings', 'trip') then
    raise exception 'unknown answer' using errcode = '22023';
  end if;
  if p_wording is null or char_length(p_wording) not between 1 and 600 then
    raise exception 'wording missing' using errcode = '22023';
  end if;

  insert into public.trip_reminder_choices as c (user_id, enabled, changed_at, changed_from, wording, yes_at, yes_from, yes_wording)
  values (me, p_on, now(), p_from, p_wording,
          case when p_on then now() end, case when p_on then p_from end, case when p_on then p_wording end)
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
create or replace function public.stop_trip_reminders(p_user uuid, p_wording text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.trip_reminder_choices
     set enabled = false, changed_at = now(), changed_from = 'email', wording = p_wording
   where user_id = p_user and enabled;
  return found;
end;
$$;

revoke execute on function public.stop_trip_reminders(uuid, text) from public, anon, authenticated;
grant execute on function public.stop_trip_reminders(uuid, text) to service_role;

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

-- Reminders due on p_today and not yet claimed: the trip's owner only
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
     and not exists (select 1 from public.trip_reminder_sends s where s.trip_id = t.id and s.kind = k.kind)
   order by t.start_date, t.id, k.kind
   limit greatest(coalesce(p_limit, 0), 0)
$$;

revoke execute on function public.due_trip_reminders(date, int) from public, anon, authenticated;
grant execute on function public.due_trip_reminders(date, int) to service_role;

-- Claims one reminder just before it is sent. Checks everything again in
-- the same statement (the trip still exists with the start date that was
-- read, still in its window, the owner still switched on and confirmed),
-- then inserts; the primary key makes a second claim, at once or later,
-- find the row and return false.
create or replace function public.claim_trip_reminder(p_trip uuid, p_kind text, p_start date, p_today date)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  n int;
begin
  if p_kind is null or p_kind not in ('week', 'eve') then
    raise exception 'unknown reminder kind' using errcode = '22023';
  end if;
  insert into public.trip_reminder_sends (trip_id, kind, start_date)
  select t.id, p_kind, t.start_date
    from public.trips t
    join public.trip_reminder_choices c on c.user_id = t.user_id and c.enabled
    join auth.users u on u.id = t.user_id and u.email_confirmed_at is not null
   where t.id = p_trip
     and t.start_date = p_start
     and public.trip_reminder_window(p_kind, t.start_date, p_today)
  on conflict (trip_id, kind) do nothing;
  get diagnostics n = row_count;
  return n = 1;
end;
$$;

revoke execute on function public.claim_trip_reminder(uuid, text, date, date) from public, anon, authenticated;
grant execute on function public.claim_trip_reminder(uuid, text, date, date) to service_role;
