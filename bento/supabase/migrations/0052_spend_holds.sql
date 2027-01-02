-- Bento · 0052 · spend holds count until they are settled, or until the month ends
--
-- 0014 let a hold that was never settled stop counting after ten minutes,
-- so a crash could not hold the cap down forever. But a call that crashed
-- after reaching the model may really have cost up to its hold, and that
-- cost then vanished from both caps. Now every row of the month counts,
-- holds included: a hold nobody settled keeps counting at its full
-- estimate until the month ends, when the month's sum starts again.
-- The app retries a failed settlement (spend.ts), so abandoned holds
-- should be rare; Settings → Admin shows how many there are.
--
-- If abandoned holds ever lock travellers out, a long but finite life is
-- the one line commented out in spend_since_month_start below.
--
-- The month also starts at midnight UTC explicitly: date_trunc('month',
-- now()) followed the database's timezone setting, and the traveller copy
-- promises "the 1st of each month, at 09:00 Japan time".
--
-- Safe in either order with the app: reserve_spend and settle_spend are
-- unchanged, spend_since_month_start keeps its signature, and the new
-- function is only read by the admin page, which shows "couldn't be read"
-- until it exists. Re-running this file changes nothing.

create or replace function public.spend_since_month_start(p_user uuid)
returns numeric
language sql
stable
set search_path = public, pg_temp
as $$
  select coalesce(sum(cost_usd), 0)
  from api_usage
  where created_at >= date_trunc('month', now(), 'UTC')
    and (p_user is null or user_id = p_user)
    -- and (model is distinct from 'reserved' or created_at > now() - interval '3 days')
$$;

revoke execute on function public.spend_since_month_start(uuid) from anon, authenticated, public;

-- Holds taken this month and never settled, for Settings → Admin. Older
-- than any call can run (the chat route stops at 120 s), so a call still
-- in flight isn't counted as left behind. Invoker rights: only the
-- service role, which reads every row, may call it.
create or replace function public.unsettled_spend_holds()
returns table (holds bigint, held_usd numeric)
language sql
stable
set search_path = public, pg_temp
as $$
  select count(*), coalesce(sum(cost_usd), 0)
  from api_usage
  where model = 'reserved'
    and created_at >= date_trunc('month', now(), 'UTC')
    and created_at < now() - interval '10 minutes';
$$;

revoke execute on function public.unsettled_spend_holds() from anon, authenticated, public;
grant execute on function public.unsettled_spend_holds() to service_role;
