-- Swapping two days' plans (the day strip's "Swap with another day", or a
-- held day tab dropped on another). The route never changes: only the two
-- dates' plans, each day's city and its stops, trade places, re-timed by
-- the app's engine (lib/trips/swap-days.ts) before they come here.
--
-- What this changes:
--   1. swap_day_plans: both days written in ONE call, under the trip lock
--      (FOR UPDATE on the trip row, as replace_day_items and apply_proposal
--      take it), and only if each day is still what the swap was worked out
--      from: its stops as day_base (0036) reads them, and its saved city.
--      Otherwise 'stale_day' and nothing written. A date outside the trip's
--      dates, two days that aren't two different dates, or another
--      traveller's trip raise, and write nothing.
--
-- Nothing else: no table, column or policy. Bookings are never touched; a
-- booking that no longer matches the plan is worked out on read
-- (vault/gaps.ts, "booking-moved:").
--
-- RLS: security invoker, so the trip lock, day_base and replace_day_items
-- run as the traveller, and RLS on trips, itinerary_days and
-- itinerary_items applies (another traveller's trip is "not found"). The
-- row cap and the write allowance triggers (0029) apply to the rows written.
--
-- Two connections at once are not exercised by any test here.
--
-- Release order: this migration before the code that calls it; without it
-- the swap fails ("Couldn't swap the days. Nothing changed") and nothing
-- else is affected.

create or replace function swap_day_plans(p_trip uuid, p_days jsonb)
returns text
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_trip trips%rowtype;
  v_day  jsonb;
  v_date date;
begin
  if p_days is null or jsonb_typeof(p_days) <> 'array' or jsonb_array_length(p_days) <> 2 then
    raise exception 'a swap writes two days';
  end if;
  if (p_days->0->>'date') is null or (p_days->0->>'date')::date = (p_days->1->>'date')::date then
    raise exception 'a swap writes two different days';
  end if;

  select * into v_trip from trips where id = p_trip for update;
  if not found then
    raise exception 'trip not found';
  end if;

  -- Both dates are the trip's, whatever else is wrong.
  for v_day in select * from jsonb_array_elements(p_days) loop
    v_date := (v_day->>'date')::date;
    if v_trip.start_date is null or v_trip.end_date is null or v_date < v_trip.start_date or v_date > v_trip.end_date then
      raise exception 'not a day of this trip';
    end if;
  end loop;

  -- Both checks before either write: a stale day writes neither.
  for v_day in select * from jsonb_array_elements(p_days) loop
    v_date := (v_day->>'date')::date;
    if day_base(p_trip, v_date) is distinct from coalesce(v_day->'base', '[]'::jsonb)
       or (select d.city_id from itinerary_days d where d.trip_id = p_trip and d.date = v_date)
          is distinct from nullif(v_day->>'was_city', '') then
      return 'stale_day';
    end if;
  end loop;

  for v_day in select * from jsonb_array_elements(p_days) loop
    perform replace_day_items(p_trip, (v_day->>'date')::date, nullif(v_day->>'city_id', ''), coalesce(v_day->'items', '[]'::jsonb));
  end loop;
  return 'applied';
end;
$$;

revoke all on function swap_day_plans(uuid, jsonb) from public, anon;
grant execute on function swap_day_plans(uuid, jsonb) to authenticated, service_role;
