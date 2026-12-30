-- Bento · 0055 · parts of a place shut on given dates
--
-- A place can be open while a named part of it is shut: Nijo Castle's
-- Ninomaru and Honmaru palaces on their own closing days while the grounds
-- are open, the National Museum of Western Art's permanent collection from
-- 12 January 2027 while its special exhibition runs. Bento could only say a
-- place was open or closed. part_closures holds those parts and their
-- dates, from the place's own page: [{"part": "Ninomaru Palace", "dates":
-- ["2027-01-05", ...]}]. A rule (every Tuesday in January) is stored as the
-- real dates it gives, only as far as the page gives them.
--
-- Only the traveller's warnings read it (the day box, the download and the
-- shared sheet): the planner, its "left out" reasons and Bento Man never do,
-- so nothing he is told changes. A full closure (closed_weekdays,
-- closed_dates, closed_yearly) wins: that day says only "closed".
--
-- Release order: either way round. The app names this column only in the
-- warnings' read (lib/trips/stop-warnings.ts), which reads again without it
-- while the database has none (an undefined column, 42703), and the shared
-- sheet reads the key as optional. Code from before never names the column,
-- and ignores the new view column and the new shared_trip() key. Apply it
-- before loading a seed export that writes the column.

-- Every entry an object with a non-empty part's name, no name twice, and a
-- non-empty list of real dates (pg_input_is_valid: 2027-02-30 is refused),
-- no date twice: the exporter's rules, so a migration correcting a verified
-- row is held to them too. A case keeps each step off a value of the wrong
-- type. Not security definer.
create or replace function part_closures_ok(c jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case when jsonb_typeof(c) <> 'array' then false else
    not exists (
      select 1 from jsonb_array_elements(c) e
      where case
        when jsonb_typeof(e) <> 'object' then true
        when jsonb_typeof(e->'part') is distinct from 'string' or btrim(e->>'part') = '' then true
        when jsonb_typeof(e->'dates') is distinct from 'array' then true
        when jsonb_array_length(e->'dates') = 0 then true
        else exists (
            select 1 from jsonb_array_elements(e->'dates') d
            where jsonb_typeof(d) <> 'string'
              or (d #>> '{}') !~ '^\d{4}-\d{2}-\d{2}$'
              or not pg_catalog.pg_input_is_valid(d #>> '{}', 'date'))
          or (select count(distinct d) from jsonb_array_elements_text(e->'dates') d) <> jsonb_array_length(e->'dates')
        end)
    and (select count(distinct e->>'part') from jsonb_array_elements(c) e) = jsonb_array_length(c)
  end;
$$;

alter table places add column part_closures jsonb not null default '[]'::jsonb
  constraint places_part_closures_ok check (part_closures_ok(part_closures));

comment on column places.part_closures is
  'Named parts shut on given dates while the place is open, [{part, dates}], from the place''s own page. Traveller warnings only; full closures win.';

-- Appending a column to the view keeps every existing consumer working.
-- Only change from 0046: p.part_closures at the end.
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
  p.dated_hours, p.part_closures
from places p;

-- 0013's lock, again: the view must stay read-only.
revoke insert, update, delete, truncate, references, trigger
  on public.places_public
  from anon, authenticated;

-- shared_trip() is 0046's plus each place's part_closures, so the
-- companions' sheet warns of the same shut parts as the traveller's own.
-- Same signature, return type and security, so its grants stay.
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
        -- Parts of the place shut on given dates (0055).
        'part_closures', p.part_closures,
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

-- The seed upsert refreshes drafts only, so the loaded rows are set by id.
-- part-closures.test.ts keeps them equal to the seed's. Running this twice
-- changes nothing.

-- nijo-jocastle.city.kyoto.lg.jp/guide/annai/, read 30 December 2026: the
-- Ninomaru Palace every Tuesday in January, July, August and December (the
-- day after, when that Tuesday is a holiday; none is in 2027), the Honmaru
-- Palace each third Monday and the day after (open when either is a
-- holiday: 19 July and 20 September 2027), and both 1–3 January and 26–28
-- December. 2027 only.
update places set part_closures = '[
  {"part": "Ninomaru Palace", "dates": [
    "2027-01-01", "2027-01-02", "2027-01-03", "2027-01-05", "2027-01-12", "2027-01-19", "2027-01-26", "2027-07-06",
    "2027-07-13", "2027-07-20", "2027-07-27", "2027-08-03", "2027-08-10", "2027-08-17", "2027-08-24", "2027-08-31",
    "2027-12-07", "2027-12-14", "2027-12-21", "2027-12-26", "2027-12-27", "2027-12-28"]},
  {"part": "Honmaru Palace", "dates": [
    "2027-01-01", "2027-01-02", "2027-01-03", "2027-01-18", "2027-01-19", "2027-02-15", "2027-02-16", "2027-03-15",
    "2027-03-16", "2027-04-19", "2027-04-20", "2027-05-17", "2027-05-18", "2027-06-21", "2027-06-22", "2027-07-20",
    "2027-08-16", "2027-08-17", "2027-09-21", "2027-10-18", "2027-10-19", "2027-11-15", "2027-11-16", "2027-12-20",
    "2027-12-21", "2027-12-26", "2027-12-27", "2027-12-28"]}]'::jsonb
where id = 'kyt-nijo-castle';

-- nmwa.go.jp/jp/visit/, read 30 December 2026: the permanent collection is
-- shut 12 January to 19 March 2027 (planned). The whole museum is closed
-- from 22 February (0053), which wins.
update places set part_closures = '[
  {"part": "permanent collection", "dates": [
    "2027-01-12", "2027-01-13", "2027-01-14", "2027-01-15", "2027-01-16", "2027-01-17", "2027-01-18", "2027-01-19",
    "2027-01-20", "2027-01-21", "2027-01-22", "2027-01-23", "2027-01-24", "2027-01-25", "2027-01-26", "2027-01-27",
    "2027-01-28", "2027-01-29", "2027-01-30", "2027-01-31", "2027-02-01", "2027-02-02", "2027-02-03", "2027-02-04",
    "2027-02-05", "2027-02-06", "2027-02-07", "2027-02-08", "2027-02-09", "2027-02-10", "2027-02-11", "2027-02-12",
    "2027-02-13", "2027-02-14", "2027-02-15", "2027-02-16", "2027-02-17", "2027-02-18", "2027-02-19", "2027-02-20",
    "2027-02-21", "2027-02-22", "2027-02-23", "2027-02-24", "2027-02-25", "2027-02-26", "2027-02-27", "2027-02-28",
    "2027-03-01", "2027-03-02", "2027-03-03", "2027-03-04", "2027-03-05", "2027-03-06", "2027-03-07", "2027-03-08",
    "2027-03-09", "2027-03-10", "2027-03-11", "2027-03-12", "2027-03-13", "2027-03-14", "2027-03-15", "2027-03-16",
    "2027-03-17", "2027-03-18", "2027-03-19"]}]'::jsonb
where id = 'tky-western-art-museum';
