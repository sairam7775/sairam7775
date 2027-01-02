-- Bento · 0057 · a one-time "I'm 18 or older", kept as a time
--
-- Bento Man runs on Google's Gemini API, whose terms don't allow apps
-- likely to be used by people under 18. So Bento is for adults, and each
-- account says so once. No date of birth is asked or kept: only the time
-- the account confirmed, on its own row (profile data belongs to the
-- account, not a trip).
--
-- The traveller can write their own user_preferences row straight over
-- PostgREST, so the database guards the column itself:
--   - it is set only from empty, and always to the database's now(),
--     whatever time a client sends;
--   - once set it is never cleared or changed, by anyone (a mistake by
--     hand included; disable the trigger deliberately if ever needed);
--   - the row can't be deleted by a traveller, so it can't be emptied by
--     deleting and inserting it again (account deletion cascades from
--     auth.users, which this doesn't touch).
-- confirm_adult() is the app's one way to set it: security invoker, so
-- RLS still decides whose row it reaches.
--
-- Email sign-up passes { adult_confirmed: true } in the account's metadata
-- (only after the box is ticked), and handle_new_user sets the time as the
-- account is made. Accounts that signed up that way before this ran are
-- backfilled from the same metadata, at their created time (below). Accounts made any other way, and every account from
-- before this, start empty and are asked once after signing in.
--
-- Either deploy order is safe: the app from before never reads, writes or
-- deletes this column or row, and the app after reads a database without
-- it as "not ready" (42703 naming the column) and asks nobody until it
-- lands. Additive: nothing existing changes shape.

alter table public.user_preferences
  add column if not exists adult_confirmed_at timestamptz;

comment on column public.user_preferences.adult_confirmed_at is
  'When the account confirmed it is 18 or older (no date of birth is kept). Set once, by the database, to now(); never cleared or changed (guard_adult_confirmed).';

create or replace function public.guard_adult_confirmed()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'UPDATE' and old.adult_confirmed_at is not null then
    if new.adult_confirmed_at is distinct from old.adult_confirmed_at then
      raise exception 'adult_confirmed_at is set once and never changed'
        using errcode = '42501';
    end if;
  elsif new.adult_confirmed_at is not null then
    -- From empty: the database's time, never one a client sent.
    new.adult_confirmed_at := now();
  end if;
  return new;
end;
$$;

revoke execute on function public.guard_adult_confirmed() from public, anon, authenticated;

drop trigger if exists user_preferences_adult_guard on public.user_preferences;

-- Email sign-ups made after the app's deploy and before this migration
-- ticked the box, and the tick is in their sign-up metadata (a JSON true;
-- the app sends nothing else). Record it at the time the account was made,
-- because that is when the box was ticked, as handle_new_user below does
-- for new accounts. Done before the guard exists, which would replace the
-- time with now(); only empty rows, so running this file again changes
-- nothing. (An account can also write its own metadata through the API:
-- that is the same self-declaration, dated from its sign-up.)
update public.user_preferences p
   set adult_confirmed_at = u.created_at
  from auth.users u
 where u.id = p.user_id
   and p.adult_confirmed_at is null
   and (u.raw_user_meta_data -> 'adult_confirmed') = 'true'::jsonb;

create trigger user_preferences_adult_guard
  before insert or update on public.user_preferences
  for each row execute function public.guard_adult_confirmed();

revoke delete on public.user_preferences from anon, authenticated;

create or replace function public.confirm_adult()
returns timestamptz
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  me uuid := auth.uid();
  at timestamptz;
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  update public.user_preferences set adult_confirmed_at = now()
    where user_id = me and adult_confirmed_at is null;
  if not found then
    insert into public.user_preferences (user_id, adult_confirmed_at)
      values (me, now())
      on conflict (user_id) do nothing;
  end if;
  select p.adult_confirmed_at into at from public.user_preferences p where p.user_id = me;
  return at;
end;
$$;

revoke execute on function public.confirm_adult() from public, anon;
grant execute on function public.confirm_adult() to authenticated;

-- handle_new_user (0003, search_path from 0022), now also reading sign-up's tick.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.user_preferences (user_id, adult_confirmed_at)
  values (
    new.id,
    case when (new.raw_user_meta_data -> 'adult_confirmed') = 'true'::jsonb then now() end
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
