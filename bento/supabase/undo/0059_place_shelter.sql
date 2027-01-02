-- Undo 0059 · how much of a place is under cover
--
-- Puts the schema back as 0057 left it: drops clear_under_cover, the day's
-- rain mark (itinerary_days.under_cover) and places.shelter, and restores
-- what 0059 replaced from the migrations that last defined it:
-- apply_proposal_with_dates (0041), apply_proposal (0036) and places_public
-- (0055). The view is dropped before the column it reads and made again
-- with 0055's columns (create or replace can't drop one), then given the
-- grants it had: the schema's defaults, less select for anon (0010) and
-- every write for anon and authenticated (0013). Data in the dropped
-- columns is lost: the shelter levels are in the seeds; the rain marks
-- are not kept anywhere else.

drop function clear_under_cover(uuid, date);

-- 0041's, word for word.
create or replace function apply_proposal_with_dates(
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
set search_path = public
as $$
declare
  v_trip    trips%rowtype;
  v_day     jsonb;
  v_days    jsonb;
  v_outcome text;
begin
  select * into v_trip from trips where id = p_trip for update;
  if not found then
    raise exception 'trip not found';
  end if;
  if v_trip.start_date is distinct from p_expect_start or v_trip.end_date is distinct from p_expect_end then
    raise exception 'the trip dates changed while this was open - ask again';
  end if;

  -- Lock the message too, so a concurrent Reject queues behind this.
  perform 1 from chat_messages
   where id = p_message and trip_id = p_trip and diff_status = 'proposed'
   for update;
  if not found then
    raise exception 'proposal already answered';
  end if;

  -- Each day was planned on the new dates; its base is the day saved now
  -- on its date before the shift. Checked before anything moves.
  for v_day in select * from jsonb_array_elements(coalesce(p_days, '[]'::jsonb)) loop
    if v_day ? 'base' then
      if day_base(p_trip, (v_day->>'date')::date - coalesce(p_shift, 0)) is distinct from v_day->'base' then
        update chat_messages
           set diff_status = 'rejected', resolved_at = now()
         where id = p_message and trip_id = p_trip and diff_status = 'proposed';
        -- A normal return commits the close. An exception would undo it.
        return 'stale_day';
      end if;
    end if;
  end loop;

  perform update_trip_dates(p_trip, coalesce(p_patch, '{}'::jsonb), coalesce(p_shift, 0), p_cities, array_remove(p_reject, p_message));

  select * into v_trip from trips where id = p_trip;
  -- Checked above on the old calendar; the days now sit on the new one.
  select coalesce(jsonb_agg(d - 'base'), '[]'::jsonb) into v_days
    from jsonb_array_elements(coalesce(p_days, '[]'::jsonb)) d;
  v_outcome := apply_proposal(p_trip, p_message, p_route, v_days, v_trip.start_date, v_trip.end_date);
  if v_outcome is distinct from 'applied' then
    raise exception 'proposal not applied: %', coalesce(v_outcome, 'no outcome');
  end if;
  return 'applied';
end;
$$;

-- 0036's, word for word.
create or replace function apply_proposal(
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
set search_path = public
as $$
declare
  v_trip trips%rowtype;
  v_day  jsonb;
  v_base jsonb;
begin
  select * into v_trip from trips where id = p_trip for update;
  if not found then
    raise exception 'trip not found';
  end if;

  -- Lock the message too, so a concurrent Reject queues behind this.
  perform 1 from chat_messages
   where id = p_message and trip_id = p_trip and diff_status = 'proposed'
   for update;
  if not found then
    raise exception 'proposal already answered';
  end if;

  -- Check every base before the route replacement can delete a day.
  for v_day in select * from jsonb_array_elements(coalesce(p_days, '[]'::jsonb)) loop
    if v_day ? 'base' then
      -- The day as saved now, in day_base's total order (0036).
      v_base := day_base(p_trip, (v_day->>'date')::date);
      if v_base is distinct from v_day->'base' then
        update chat_messages
           set diff_status = 'rejected', resolved_at = now()
         where id = p_message and trip_id = p_trip;
        -- A normal return commits the close. An exception would undo it.
        return 'stale_day';
      end if;
    end if;
  end loop;

  -- Claim the proposal. Only a row still "proposed" matches, so two
  -- submits racing each other cannot both apply.
  update chat_messages
     set diff_status = 'accepted', resolved_at = now()
   where id = p_message and trip_id = p_trip and diff_status = 'proposed';
  if not found then
    raise exception 'proposal already answered';
  end if;

  if p_route is not null then
    if v_trip.start_date is distinct from p_expect_start or v_trip.end_date is distinct from p_expect_end then
      raise exception 'the trip dates changed while this was open - ask again';
    end if;

    perform replace_trip_route(p_trip, p_route);

    -- A day belongs to the route city whose dates contain it (the last
    -- city also owns the departure day). Anything else describes a trip
    -- that no longer exists - a city dropped, or two cities swapped - and
    -- would out-vote the new route if left.
    delete from itinerary_days d
     where d.trip_id = p_trip
       and d.city_id is not null
       and not exists (
         select 1
           from trip_cities c
          where c.trip_id = p_trip
            and c.city_id = d.city_id
            and (
              c.arrive_date is null
              or (d.date >= c.arrive_date and (
                    d.date < c.depart_date
                    or (d.date = c.depart_date and c.depart_date = (select max(depart_date) from trip_cities where trip_id = p_trip))
                  ))
            )
       );
  end if;

  for v_day in select * from jsonb_array_elements(coalesce(p_days, '[]'::jsonb)) loop
    perform replace_day_items(p_trip, (v_day->>'date')::date, nullif(v_day->>'city_id', ''), v_day->'items');
  end loop;

  -- Older proposals described a trip that no longer exists; close them.
  update chat_messages
     set diff_status = 'rejected', resolved_at = now()
   where trip_id = p_trip and diff_status = 'proposed';

  return 'applied';
end;
$$;

alter table itinerary_days drop column under_cover;

drop view places_public;
alter table places drop column shelter;

-- 0055's, word for word.
create view places_public
with (security_invoker = false) as
select
  p.id, p.city_id, p.name, p.name_ja, p.category, p.coords, p.nearest_station, p.station_walk_min,
  p.interest_tags, p.energy, p.crowd_level, p.discovery, p.signature, p.physical_demand,
  case when p.verification_status = 'verified' then p.duration_taste_min   end as duration_taste_min,
  case when p.verification_status = 'verified' then p.duration_typical_min end as duration_typical_min,
  case when p.verification_status = 'verified' then p.duration_full_min    end as duration_full_min,
  case when p.verification_status = 'verified' then p.best_window          end as best_window,
  case when p.verification_status = 'verified' then p.crowd_note           end as crowd_note,
  case when p.verification_status = 'verified' then p.worth_it_if          end as worth_it_if,
  case when p.verification_status = 'verified' then p.skip_if              end as skip_if,
  case when p.verification_status = 'verified' then p.local_tip            end as local_tip,
  p.cost_jpy, p.booking_req, p.booking_lead_days, p.opens_at, p.closes_at, p.closed_weekdays, p.closed_dates,
  p.conflicts_with, p.pairs_with,
  p.verification_status, p.last_verified, p.sources,
  p.seasons,
  p.hours_vary, p.closed_yearly, p.evening_only, p.many_closed_weekdays,
  p.dated_hours, p.part_closures
from places p;

revoke select on places_public from anon;
revoke insert, update, delete, truncate, references, trigger
  on public.places_public
  from anon, authenticated;
