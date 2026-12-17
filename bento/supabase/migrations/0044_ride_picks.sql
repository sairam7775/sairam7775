-- Time or money: on a travel day with a much cheaper way there, the
-- traveller picks between it and the fastest (engine/cheaper.ts).
--
-- What this changes:
--   1. trips.ride_picks: the traveller's picks, each
--      "from-city>to-city=cheaper" or "...=fastest", one way only. Both are
--      kept, because Bento itself goes the cheaper way where it is nearly
--      as fast. A journey with no pick (every trip already saved) goes
--      Bento's own way. A pick for a journey the route no longer has does
--      nothing.
--   2. choose_ride: the picks and the days they re-time, in ONE call under
--      the trip lock (FOR UPDATE on the trip row, as replace_day_items,
--      swap_day_plans and apply_proposal take it), and only if the trip is
--      still what they were worked out from: its picks, its route as
--      swap_day_plans (0037) compares it, and each day's stops (day_base,
--      0036) and saved city. Otherwise 'stale_day' and nothing written.
--
-- RLS: the "own trips" policy covers the new column. security invoker, so
-- the lock, day_base, replace_day_items and the update run as the
-- traveller; another traveller's trip is "not found". The row cap and the
-- write allowance triggers (0029) apply to the rows written.
--
-- Not shared: shared_trip() (0040) lists what it sends, and doesn't send
-- this. A companion sees the day's times, which are already re-timed.
--
-- Two connections at once are not exercised by any test here.
--
-- Release order: this migration BEFORE the code. The code reads
-- ride_picks with the trip, and a named column the database doesn't
-- have fails the whole read: no trip page would open. Code from before
-- ignores the column.

alter table trips
  add column ride_picks text[] not null default '{}';

alter table trips
  add constraint trips_ride_picks_shape check (
    cardinality(ride_picks) <= 60
    and array_position(ride_picks, null) is null
    and (cardinality(ride_picks) = 0
         or array_to_string(ride_picks, ',') ~ '^[a-z0-9-]{1,60}>[a-z0-9-]{1,60}=(cheaper|fastest)(,[a-z0-9-]{1,60}>[a-z0-9-]{1,60}=(cheaper|fastest))*$')
  );

create or replace function choose_ride(p_trip uuid, p_picks text[], p_was text[], p_route jsonb, p_days jsonb)
returns text
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_trip trips%rowtype;
  v_day  jsonb;
begin
  if p_picks is null or p_days is null or jsonb_typeof(p_days) <> 'array' then
    raise exception 'a choice names its journeys and days';
  end if;

  select * into v_trip from trips where id = p_trip for update;
  if not found then
    raise exception 'trip not found';
  end if;

  -- The picks, and the route the moves came from (store.ts swapRouteOf).
  if v_trip.ride_picks is distinct from p_was
     or jsonb_build_object(
       'start', v_trip.start_date, 'end', v_trip.end_date,
       'cities', coalesce((
         select jsonb_agg(jsonb_build_object('city_id', c.city_id, 'nights', c.nights, 'sort_order', c.sort_order,
                                             'arrive_date', c.arrive_date, 'depart_date', c.depart_date)
                  order by c.sort_order, c.city_id collate "C")
         from trip_cities c where c.trip_id = p_trip), '[]'::jsonb))
     is distinct from p_route then
    return 'stale_day';
  end if;

  -- Every day checked before any write. Only days already saved are re-timed.
  for v_day in select * from jsonb_array_elements(p_days) loop
    if not exists (select 1 from itinerary_days d where d.trip_id = p_trip and d.date = (v_day->>'date')::date
                     and d.city_id is not distinct from nullif(v_day->>'was_city', ''))
       or day_base(p_trip, (v_day->>'date')::date) is distinct from coalesce(v_day->'base', '[]'::jsonb) then
      return 'stale_day';
    end if;
  end loop;

  update trips set ride_picks = p_picks where id = p_trip;
  for v_day in select * from jsonb_array_elements(p_days) loop
    perform replace_day_items(p_trip, (v_day->>'date')::date, nullif(v_day->>'city_id', ''), coalesce(v_day->'items', '[]'::jsonb));
  end loop;
  return 'applied';
end;
$$;

revoke all on function choose_ride(uuid, text[], text[], jsonb, jsonb) from public, anon;
grant execute on function choose_ride(uuid, text[], text[], jsonb, jsonb) to authenticated, service_role;
