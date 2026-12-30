-- Bento · 0054 · a write worked out from an older read of the trip never
-- lands on the trip as it is now
--
-- Three things could happen when two writes to one trip met:
--   - accepting a route proposal deleted a stop the traveller had saved
--     after the proposal was made (only the proposal's own days carry a
--     base, and a route-only proposal carries none);
--   - a stop added while the dates moved was saved outside the trip, and
--     a date change worked out before a stop was added could leave that
--     stop outside it, or move it onto a day it is closed;
--   - a stop added while the route changed was filed under the old city.
-- The race bench (supabase/race-tests) shows each one.
--
-- What this adds. No table changes except one column, no triggers, and no
-- existing function is changed: code from before this keeps calling the
-- old functions and behaves exactly as it did.
--
--   1. chat_messages.proposal_seen: the trip as the turn that made a
--      proposal read it (itinerary_seen below). Null for proposals stored
--      before this, or by code from before it.
--   2. itinerary_seen(p_trip): what the trip's dates, route and planned
--      days are now, as two hashes and two dates. A day counts only if it
--      has a stop: an empty day row loses nothing if it goes. Arrive and
--      depart dates are left out (they follow from the dates and nights),
--      so a pending route still survives a date change; reasons, the
--      title, the party size, ride picks and bookings are left out too.
--      trip_seen(trips) is the same, as a column the API can select with
--      the trip row (a PostgREST computed field). The two names differ on
--      purpose, so the API never has two functions of one name to pick
--      between.
--   3. trip_route(p_trip): the route as swap_day_plans (0037) compares it,
--      the same shape as swapRouteOf in store.ts.
--   4. route_orphans(p_trip, p_route, p_shift): the days with stops that
--      would be removed if p_route were the route and every day moved by
--      p_shift. 0015's clean-up rule, written over the proposed rows.
--   5. replace_day_items_checked, a NEW seven-argument version: 0038's
--      checks, and the route and dates the edit was worked out on
--      (p_route), and the date inside the trip.
--   6. update_trip_dates, a NEW seven-argument version: 0028's checks,
--      and, when p_seen is given, the route and planned days as the
--      request read them (raises 'the plan changed meanwhile'). It returns
--      the trip's fingerprint as its own writes leave it, worked out under
--      its trip lock, so a turn that moved the dates itself can stamp its
--      next proposal with exactly that, never with a read taken after the
--      lock is gone, which could include another tab's save. (Amended
--      before 0054 was applied anywhere; the six-argument function from
--      0028 is unchanged and still returns nothing.)
--   7. accept_proposal and accept_proposal_with_dates: NEW names, the same
--      arguments as apply_proposal and apply_proposal_with_dates. They
--      judge the proposal by what changed since it was made (below), then
--      call the old function to do the work.
--
-- How a proposal is judged (S = proposal_seen, N = itinerary_seen now):
--   accept_proposal
--     S null: refused if a day has no base, or it has a route and the
--             route it was made from (its "before") isn't the route now, or
--             its route would remove a day with stops.
--     S.route differs: refused (worked out on another route).
--     otherwise S differs: refused if a day has no base, or its route
--             would remove a day with stops.
--     equal:  nothing changed since it was made.
--   accept_proposal_with_dates
--     S null: as above, with the days moved by p_shift.
--     S differs in any part: refused. A date proposal moves every day and
--             was checked against every day.
--   Refused means: only that proposal is closed as rejected, nothing else
--   changes, and the function returns 'stale_day' (a normal return, so
--   the close commits). Every other failure raises.
--
-- New overloads have no default on their new argument: a call naming the
-- old arguments matches only the old function, and one naming the new
-- set only the new one, so PostgREST never finds two.
--
-- Locks: each new function takes the trip row FOR UPDATE first, then the
-- message row for an Accept, the same order as every function before it.
-- Reading the fingerprint takes no lock.
--
-- RLS: everything is security invoker, so it runs as the traveller and
-- RLS applies: another traveller's trip is "not found", and its
-- fingerprint is null. The row caps and write allowance (0029) apply to
-- the rows the old functions write, as before.
--
-- Release order: this migration BEFORE the code that calls it. Old code
-- calls only the old functions, unchanged, so it works the same after
-- this. New code without this fails every state read (trip_seen) and
-- every checked save. The old functions stay for at least one release
-- after the new code is live; a later migration may then drop them.

-- --------------------------------------------------------------- 1
alter table chat_messages
  add column proposal_seen jsonb
  check (proposal_seen is null or (jsonb_typeof(proposal_seen) = 'object' and pg_column_size(proposal_seen) <= 1000));

-- --------------------------------------------------------------- 2
create or replace function itinerary_seen(p_trip uuid)
returns jsonb
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'start', t.start_date,
    'end', t.end_date,
    'route', encode(sha256(convert_to(coalesce((
      select jsonb_agg(jsonb_build_object(
               'city_id', c.city_id, 'nights', c.nights, 'sort_order', c.sort_order, 'budget_band', c.budget_band)
             order by c.sort_order, c.city_id collate "C")
        from trip_cities c where c.trip_id = t.id), '[]'::jsonb)::text, 'UTF8')), 'hex'),
    'days', encode(sha256(convert_to(coalesce((
      -- Each day with stops: its date, its city, and its stops as day_base
      -- (0036) builds them, in the same total order. One grouped read, not
      -- day_base once per day.
      select jsonb_agg(jsonb_build_object('date', g.date, 'city_id', g.city_id, 'base', g.base) order by g.date)
        from (
          select d.date, d.city_id,
                 jsonb_agg(
                   jsonb_build_object(
                     'placeId', i.place_id, 'sortOrder', i.sort_order, 'locked', i.locked,
                     'startMin', (extract(hour from i.start_time) * 60 + extract(minute from i.start_time))::int,
                     'durationMin', i.duration_min, 'arriveMode', i.arrive_mode,
                     'arriveMinutes', i.arrive_minutes, 'arriveDetail', i.arrive_detail)
                   || case when i.custom_name is not null then jsonb_build_object('customName', i.custom_name) else '{}'::jsonb end
                   order by i.sort_order,
                            i.place_id collate "C" nulls last,
                            i.custom_name collate "C" nulls last,
                            (extract(hour from i.start_time) * 60 + extract(minute from i.start_time))::int nulls last,
                            i.duration_min nulls last,
                            i.locked,
                            i.arrive_mode collate "C" nulls last,
                            i.arrive_minutes nulls last,
                            i.arrive_detail collate "C" nulls last) as base
            from itinerary_days d join itinerary_items i on i.day_id = d.id
           where d.trip_id = t.id
           group by d.id, d.date, d.city_id
        ) g), '[]'::jsonb)::text, 'UTF8')), 'hex'))
  from trips t
  where t.id = p_trip;
$$;

revoke all on function itinerary_seen(uuid) from public, anon;
grant execute on function itinerary_seen(uuid) to authenticated, service_role;

-- The same, as a column of the trip row: select("…, trip_seen").
create or replace function trip_seen(t trips)
returns jsonb
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  select itinerary_seen(t.id);
$$;

revoke all on function trip_seen(trips) from public, anon;
grant execute on function trip_seen(trips) to authenticated, service_role;

-- --------------------------------------------------------------- 3
create or replace function trip_route(p_trip uuid)
returns jsonb
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'start', t.start_date, 'end', t.end_date,
    'cities', coalesce((
      select jsonb_agg(jsonb_build_object('city_id', c.city_id, 'nights', c.nights, 'sort_order', c.sort_order,
                                          'arrive_date', c.arrive_date, 'depart_date', c.depart_date)
               order by c.sort_order, c.city_id collate "C")
      from trip_cities c where c.trip_id = t.id), '[]'::jsonb))
  from trips t
  where t.id = p_trip;
$$;

revoke all on function trip_route(uuid) from public, anon;
grant execute on function trip_route(uuid) to authenticated, service_role;

-- --------------------------------------------------------------- 4
-- p_route as replace_trip_route takes it (dates as text, '' for none).
-- The rule is 0015's clean-up: a day belongs to the route city whose dates
-- contain it, and the last city also owns the departure day. Only days
-- with a city and at least one stop are returned.
create or replace function route_orphans(p_trip uuid, p_route jsonb, p_shift int)
returns setof date
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  with r as (
    select x.city_id,
           nullif(x.arrive_date, '')::date as arrive_date,
           nullif(x.depart_date, '')::date as depart_date
      from jsonb_to_recordset(coalesce(p_route, '[]'::jsonb)) as x(city_id text, arrive_date text, depart_date text)
  ), last as (
    select max(depart_date) as depart from r
  )
  select d.date
    from itinerary_days d
   where d.trip_id = p_trip
     and d.city_id is not null
     and exists (select 1 from itinerary_items i where i.day_id = d.id)
     and not exists (
       select 1
         from r
        where r.city_id = d.city_id
          and (
            r.arrive_date is null
            or (d.date + coalesce(p_shift, 0) >= r.arrive_date and (
                  d.date + coalesce(p_shift, 0) < r.depart_date
                  or (d.date + coalesce(p_shift, 0) = r.depart_date and r.depart_date = (select depart from last))
                ))
          )
     );
$$;

revoke all on function route_orphans(uuid, jsonb, int) from public, anon;
grant execute on function route_orphans(uuid, jsonb, int) to authenticated, service_role;

-- --------------------------------------------------------------- 5
-- p_route  the trip's dates and route as the edit read them, in
--          trip_route's shape (swapRouteOf in store.ts).
create or replace function replace_day_items_checked(p_trip uuid, p_date date, p_city text, p_items jsonb, p_base jsonb, p_was_city text, p_route jsonb)
returns text
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_trip trips%rowtype;
begin
  select * into v_trip from trips where id = p_trip for update;
  if not found then
    raise exception 'trip not found';
  end if;
  if trip_route(p_trip) is distinct from p_route
     or (v_trip.start_date is not null and p_date < v_trip.start_date)
     or (v_trip.end_date is not null and p_date > v_trip.end_date)
     or day_base(p_trip, p_date) is distinct from coalesce(p_base, '[]'::jsonb)
     or (select d.city_id from itinerary_days d where d.trip_id = p_trip and d.date = p_date)
        is distinct from nullif(p_was_city, '') then
    return 'stale_day';
  end if;
  perform replace_day_items(p_trip, p_date, p_city, p_items);
  return 'applied';
end;
$$;

revoke all on function replace_day_items_checked(uuid, date, text, jsonb, jsonb, text, jsonb) from public, anon;
grant execute on function replace_day_items_checked(uuid, date, text, jsonb, jsonb, text, jsonb) to authenticated, service_role;

-- --------------------------------------------------------------- 6
-- p_seen  itinerary_seen as the request read it, before working out the
--         shift and its checks; null checks only the dates (p_expect), for
--         a change that moves no date.
-- Returns itinerary_seen as this call leaves the trip, still under the
-- trip lock.
create or replace function update_trip_dates(
  p_trip   uuid,
  p_patch  jsonb,
  p_shift  int,
  p_cities jsonb,
  p_reject uuid[],
  p_expect jsonb,
  p_seen   jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_trip trips%rowtype;
  v_now  jsonb;
begin
  select * into v_trip from trips where id = p_trip for update;
  if not found then
    raise exception 'trip not found';
  end if;
  if p_expect is not null and (
       v_trip.start_date is distinct from (p_expect->>'start_date')::date
    or v_trip.end_date   is distinct from (p_expect->>'end_date')::date
  ) then
    raise exception 'the trip dates changed meanwhile - check them and try again';
  end if;
  if p_seen is not null then
    v_now := itinerary_seen(p_trip);
    if v_now->'route' is distinct from p_seen->'route' or v_now->'days' is distinct from p_seen->'days' then
      raise exception 'the plan changed meanwhile - check it and try again';
    end if;
  end if;
  perform update_trip_dates(p_trip, p_patch, p_shift, p_cities, p_reject, p_expect);
  return itinerary_seen(p_trip);
end;
$$;

revoke all on function update_trip_dates(uuid, jsonb, int, jsonb, uuid[], jsonb, jsonb) from public, anon;
grant execute on function update_trip_dates(uuid, jsonb, int, jsonb, uuid[], jsonb, jsonb) to authenticated, service_role;

-- --------------------------------------------------------------- 7
-- The route a proposal was made from (its stored route "before": city and
-- nights, in order) is the route now. Used only for proposals stored
-- without proposal_seen.
create or replace function proposal_route_current(p_trip uuid, p_diff jsonb)
returns boolean
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  select coalesce((
           select jsonb_agg(jsonb_build_object('city_id', e.value->>'cityId', 'nights', (e.value->>'nights')::int) order by e.ordinality)
             from jsonb_array_elements(coalesce(p_diff->'route'->'before', '[]'::jsonb)) with ordinality as e), '[]'::jsonb)
         = coalesce((
           select jsonb_agg(jsonb_build_object('city_id', c.city_id, 'nights', c.nights) order by c.sort_order, c.city_id collate "C")
             from trip_cities c where c.trip_id = p_trip), '[]'::jsonb);
$$;

revoke all on function proposal_route_current(uuid, jsonb) from public, anon;
grant execute on function proposal_route_current(uuid, jsonb) to authenticated, service_role;

create or replace function accept_proposal(
  p_trip         uuid,
  p_message      uuid,
  p_route        jsonb,
  p_days         jsonb,
  p_expect_start date,
  p_expect_end   date
)
returns text
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_trip    trips%rowtype;
  v_seen    jsonb;
  v_diff    jsonb;
  v_now     jsonb;
  v_no_base boolean;
  v_stale   boolean := false;
begin
  select * into v_trip from trips where id = p_trip for update;
  if not found then
    raise exception 'trip not found';
  end if;
  -- A route proposal survives a date change: refuse it as apply_proposal
  -- does, without closing it.
  if p_route is not null and (v_trip.start_date is distinct from p_expect_start or v_trip.end_date is distinct from p_expect_end) then
    raise exception 'the trip dates changed while this was open - ask again';
  end if;

  select m.proposal_seen, m.proposed_diff into v_seen, v_diff
    from chat_messages m
   where m.id = p_message and m.trip_id = p_trip and m.diff_status = 'proposed'
   for update;
  if not found then
    raise exception 'proposal already answered';
  end if;

  v_now := itinerary_seen(p_trip);
  v_no_base := exists (select 1 from jsonb_array_elements(coalesce(p_days, '[]'::jsonb)) d where not (d ? 'base'));

  if v_seen is null then
    v_stale := v_no_base
      or (p_route is not null and not proposal_route_current(p_trip, v_diff))
      or (p_route is not null and exists (select 1 from route_orphans(p_trip, p_route, 0)));
  elsif v_seen->'route' is distinct from v_now->'route' then
    v_stale := true;
  elsif v_seen is distinct from v_now then
    v_stale := v_no_base
      or (p_route is not null and exists (select 1 from route_orphans(p_trip, p_route, 0)));
  end if;

  if v_stale then
    update chat_messages
       set diff_status = 'rejected', resolved_at = now()
     where id = p_message and trip_id = p_trip;
    -- A normal return commits the close. An exception would undo it.
    return 'stale_day';
  end if;

  -- 0036's: each day's base, the claim, the route, the days, the close of
  -- older proposals.
  return apply_proposal(p_trip, p_message, p_route, p_days, p_expect_start, p_expect_end);
end;
$$;

revoke all on function accept_proposal(uuid, uuid, jsonb, jsonb, date, date) from public, anon;
grant execute on function accept_proposal(uuid, uuid, jsonb, jsonb, date, date) to authenticated, service_role;

create or replace function accept_proposal_with_dates(
  p_trip         uuid,
  p_message      uuid,
  p_expect_start date,
  p_expect_end   date,
  p_patch        jsonb,
  p_shift        int,
  p_cities       jsonb,
  p_reject       uuid[],
  p_route        jsonb,
  p_days         jsonb
)
returns text
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_trip  trips%rowtype;
  v_seen  jsonb;
  v_diff  jsonb;
  v_stale boolean := false;
begin
  select * into v_trip from trips where id = p_trip for update;
  if not found then
    raise exception 'trip not found';
  end if;
  if v_trip.start_date is distinct from p_expect_start or v_trip.end_date is distinct from p_expect_end then
    raise exception 'the trip dates changed while this was open - ask again';
  end if;

  select m.proposal_seen, m.proposed_diff into v_seen, v_diff
    from chat_messages m
   where m.id = p_message and m.trip_id = p_trip and m.diff_status = 'proposed'
   for update;
  if not found then
    raise exception 'proposal already answered';
  end if;

  if v_seen is null then
    v_stale := exists (select 1 from jsonb_array_elements(coalesce(p_days, '[]'::jsonb)) d where not (d ? 'base'))
      or (p_route is not null and not proposal_route_current(p_trip, v_diff))
      or (p_route is not null and exists (select 1 from route_orphans(p_trip, p_route, coalesce(p_shift, 0))));
  else
    v_stale := v_seen is distinct from itinerary_seen(p_trip);
  end if;

  if v_stale then
    update chat_messages
       set diff_status = 'rejected', resolved_at = now()
     where id = p_message and trip_id = p_trip;
    return 'stale_day';
  end if;

  -- 0041's: each day's base on its date before the shift, the date move,
  -- the route and the days.
  return apply_proposal_with_dates(p_trip, p_message, p_expect_start, p_expect_end, p_patch, p_shift, p_cities, p_reject, p_route, p_days);
end;
$$;

revoke all on function accept_proposal_with_dates(uuid, uuid, date, date, jsonb, int, jsonb, uuid[], jsonb, jsonb) from public, anon;
grant execute on function accept_proposal_with_dates(uuid, uuid, date, date, jsonb, int, jsonb, uuid[], jsonb, jsonb) to authenticated, service_role;
