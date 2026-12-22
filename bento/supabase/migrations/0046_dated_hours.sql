-- Bento · 0046 · a place's hours on one-off dates
--
-- A place with a few short days a year (a ropeway's last car down at 16:00
-- on 1 January, 20:00 the rest of the winter) was stored at those hours all
-- year, so its evening was never planned. dated_hours holds the one-off
-- dates, from the place's own notice: [{"date": "2027-01-01", "opens":
-- "09:00", "closes": "15:50"}]. opens_at/closes_at stay the regular hours
-- (the shortest of the regular seasons, with hours_vary); a dated entry
-- replaces them on its date. A full closure (closed_dates, closed_weekdays,
-- closed_yearly) wins over a dated entry.
--
-- Release order: apply this before deploying the app that names the
-- column (PLACE_COLUMNS would fail every place read) and before loading the
-- seed that writes it. Code from before ignores the new view column and
-- the new shared_trip() key.

-- Every entry an object with a real date (pg_input_is_valid: 2027-02-30 is
-- refused) and HH:MM times, closing after opening, and no date twice: the
-- exporter's rules, so a migration correcting a verified row is held to
-- them too. A case keeps the element checks off anything but an array.
-- Not security definer.
create or replace function dated_hours_ok(h jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case when jsonb_typeof(h) <> 'array' then false else
    not exists (
      select 1 from jsonb_array_elements(h) e
      where jsonb_typeof(e) <> 'object'
        or coalesce(e->>'date', '') !~ '^\d{4}-\d{2}-\d{2}$'
        or not pg_catalog.pg_input_is_valid(e->>'date', 'date')
        or coalesce(e->>'opens', '') !~ '^([01]\d|2[0-3]):[0-5]\d$'
        or coalesce(e->>'closes', '') !~ '^([01]\d|2[0-3]):[0-5]\d$'
        or (e->>'closes') <= (e->>'opens'))
    and (select count(distinct e->>'date') from jsonb_array_elements(h) e) = jsonb_array_length(h)
  end;
$$;

alter table places add column dated_hours jsonb not null default '[]'::jsonb
  constraint places_dated_hours_ok check (dated_hours_ok(dated_hours));

comment on column places.dated_hours is
  'Hours on one-off dates, [{date, opens, closes}], from the place''s own notice; replace opens_at/closes_at on that date. Full closures win.';

-- Appending a column to the view keeps every existing consumer working.
-- Only change from 0035: p.dated_hours at the end.
create or replace view places_public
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
  p.dated_hours
from places p;

-- 0013's lock, again: the view must stay read-only.
revoke insert, update, delete, truncate, references, trigger
  on public.places_public
  from anon, authenticated;

-- shared_trip() is 0040's plus each place's dated_hours, so the companions'
-- sheet warns on the same hours as the traveller's own. Same signature,
-- return type and security, so its grants stay.
create or replace function shared_trip(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
set timezone = 'UTC'
as $$
declare
  t trips;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{32}$' then
    return null;
  end if;
  select tr.* into t from trip_shares s join trips tr on tr.id = s.trip_id
    where s.token = p_token
      and (s.expires_at is null or s.expires_at > now())
      and (not s.until_trip_end or (tr.end_date is not null and now() < (tr.end_date + 1)::timestamp at time zone 'UTC'));
  if not found then
    return null;
  end if;

  return jsonb_build_object(
    'trip', jsonb_build_object(
      'id', t.id, 'title', t.title, 'start_date', t.start_date, 'end_date', t.end_date,
      'party_size', t.party_size, 'status', t.status),
    -- Only the pace: the lunch break is placed by it, as on the trip page.
    'pace', (select p.pace from user_preferences p where p.user_id = t.user_id),
    'cities', coalesce((
      select jsonb_agg(jsonb_build_object(
        'city_id', tc.city_id, 'name', c.name, 'tier', c.coverage_tier, 'nights', tc.nights,
        'sort_order', tc.sort_order, 'arrive_date', tc.arrive_date, 'depart_date', tc.depart_date) order by tc.sort_order)
      from trip_cities tc left join cities c on c.id = tc.city_id
      where tc.trip_id = t.id), '[]'::jsonb),
    'days', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', d.id, 'date', d.date, 'city_id', d.city_id,
        -- The day's own city: a day trip's is often not on the route.
        'city_name', dc.name, 'city_tier', dc.coverage_tier,
        'items', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', i.id, 'place_id', i.place_id, 'custom_name', i.custom_name, 'sort_order', i.sort_order, 'start_time', i.start_time,
            'duration_min', i.duration_min, 'reason', i.reason, 'arrive_mode', i.arrive_mode,
            'arrive_minutes', i.arrive_minutes, 'arrive_detail', i.arrive_detail) order by i.sort_order)
          from itinerary_items i where i.day_id = d.id), '[]'::jsonb)) order by d.date)
      from itinerary_days d left join cities dc on dc.id = d.city_id
      where d.trip_id = t.id), '[]'::jsonb),
    'places', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'name', p.name, 'nearest_station', p.nearest_station, 'station_walk_min', p.station_walk_min,
        'opens_at', p.opens_at, 'closes_at', p.closes_at, 'hours_vary', p.hours_vary,
        -- A place's hours on one-off dates (0046).
        'dated_hours', p.dated_hours,
        'crowd_note', p.crowd_note, 'local_tip', p.local_tip,
        'category', p.category,
        -- Only a hike's daylight needs a position. As text, the hex the API
        -- gives (readPoint).
        'coords', case when p.category = 'hike' then p.coords::text end,
        'booking_req', p.booking_req, 'booking_lead_days', p.booking_lead_days,
        'closed_weekdays', p.closed_weekdays, 'closed_dates', p.closed_dates, 'closed_yearly', p.closed_yearly,
        'many_closed_weekdays', p.many_closed_weekdays, 'conflicts_with', p.conflicts_with,
        'evening_only', p.evening_only, 'best_window', p.best_window, 'verification_status', p.verification_status,
        'duration_taste_min', p.duration_taste_min, 'duration_typical_min', p.duration_typical_min, 'duration_full_min', p.duration_full_min))
      from places_public p
      where p.id in (select i.place_id from itinerary_items i join itinerary_days d on d.id = i.day_id where d.trip_id = t.id)), '[]'::jsonb),
    'stations', coalesce((
      select jsonb_agg(jsonb_build_object('id', st.id, 'name', st.name))
      from stations st
      where st.id in (
        select p.nearest_station from places_public p
        where p.id in (select i.place_id from itinerary_items i join itinerary_days d on d.id = i.day_id where d.trip_id = t.id))), '[]'::jsonb),
    -- Never reference, notes, cost or provider.
    'bookings', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', b.id, 'type', b.type, 'title', b.title, 'starts_at', b.starts_at, 'ends_at', b.ends_at,
        'starts_time_known', b.starts_time_known, 'ends_time_known', b.ends_time_known, 'planned_on', b.planned_on,
        -- Which of the plan's places it is for. A place off the plan isn't
        -- named ('-'): its booking still holds no other place's ticket.
        'place_id', case
          when b.place_id is null then null
          when exists (select 1 from itinerary_items i join itinerary_days d on d.id = i.day_id where d.trip_id = t.id and i.place_id = b.place_id) then b.place_id
          else '-' end))
      from bookings b
      where b.trip_id = t.id), '[]'::jsonb)
  );
end;
$$;
