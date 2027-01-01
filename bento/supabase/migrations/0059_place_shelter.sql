-- Bento · 0059 · how much of a place is under cover
--
-- A traveller who says a day will be rainy ("it's going to rain on day 3,
-- change the plan") got a day that still held gardens, viewpoints and walks:
-- Bento had no record of which places are sheltered. Bento has no forecast
-- and never says it will rain; this only lets it answer what the traveller
-- says. shelter is one of three levels:
--   indoor   fully under cover (museums, covered markets, observation decks)
--   partly   mixed (a temple's halls and grounds, a castle and its park)
--   outdoor  in the open air (gardens, parks, mountain viewpoints, hikes)
-- Every place has a level from its category (CATEGORY_SHELTER in
-- src/lib/engine/shelter.ts, the one record of the defaults). This column
-- holds only the places whose category gets it wrong; null means the
-- category's default. The seeds are the source (PlaceSeed.shelter); the
-- updates below set the same values by id, because the draft-only seed
-- upsert can't reach verified rows. db/place-shelter.test.ts keeps them
-- equal.
--
-- Only Bento Man's day planned under cover reads it (replan_day's
-- under_cover) and the trip page's stop-warnings read (the day box's cue on
-- a day planned for rain). The shared sheet doesn't, so shared_trip() is
-- unchanged.
--
-- It also adds itinerary_days.under_cover, the day's rain mark (below).
--
-- Release order: either way round. The app names places.shelter only in the
-- catalogue's place read (lib/places/catalogue.ts) and under_cover only in
-- the trip store's day read (lib/bento-man/store.supabase.ts); each reads
-- again without it while the database has none (an undefined column,
-- 42703): the category defaults apply and no day is marked. apply_proposal
-- from before ignores the under_cover key a newer app sends. Code from
-- before never names either column and ignores the new view column. Apply
-- it before loading a seed export that writes places.shelter.

alter table places add column shelter text
  constraint places_shelter_level check (shelter in ('indoor', 'partly', 'outdoor'));

comment on column places.shelter is
  'How much of the place is under cover (indoor, partly, outdoor), only where its category''s default is wrong; null: the default (CATEGORY_SHELTER in the app).';

-- Appending a column to the view keeps every existing consumer working.
-- Only change from 0055: p.shelter at the end.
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
  p.dated_hours, p.part_closures, p.shelter
from places p;

-- 0013's lock, again: the view must stay read-only.
revoke insert, update, delete, truncate, references, trigger
  on public.places_public
  from anon, authenticated;

-- A day planned for rain is remembered with the day: later re-plans of it
-- (replan_day, "Re-plan this day") stay under cover until the traveller
-- says the rain is off, and the day box shows a small mark with a way to
-- clear it. Set only by accepting a proposal that says so; hand edits
-- (replace_day_items) leave it.
alter table itinerary_days add column under_cover boolean not null default false;

comment on column itinerary_days.under_cover is
  'Planned under cover for rain the traveller mentioned (Bento has no forecast). Set by apply_proposal from a day that says under_cover; cleared the same way or by the traveller.';

-- apply_proposal is 0036's, plus two steps for the mark: a day sent with
-- under_cover_was (the mark it was made against) is refused as stale, like
-- a changed base, when the mark has changed since (the traveller cleared
-- it); and a day that says under_cover sets the mark. A day that says
-- neither leaves it, so code from before never changes it. Same signature, return type and security, so its grants stay.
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
    -- Made against a rain mark the traveller has changed since (0059): stale.
    if v_day ? 'under_cover_was' then
      if coalesce((select d.under_cover from itinerary_days d where d.trip_id = p_trip and d.date = (v_day->>'date')::date), false)
         is distinct from (v_day->>'under_cover_was')::boolean then
        update chat_messages
           set diff_status = 'rejected', resolved_at = now()
         where id = p_message and trip_id = p_trip;
        return 'stale_day';
      end if;
    end if;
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
    -- Planned for rain, or no longer (0059): only a day that says.
    if v_day ? 'under_cover' then
      update itinerary_days set under_cover = coalesce((v_day->>'under_cover')::boolean, false)
       where trip_id = p_trip and date = (v_day->>'date')::date;
    end if;
  end loop;

  -- Older proposals described a trip that no longer exists; close them.
  update chat_messages
     set diff_status = 'rejected', resolved_at = now()
   where trip_id = p_trip and diff_status = 'proposed';

  return 'applied';
end;
$$;

-- apply_proposal_with_dates is 0041's, plus the same stale check on each
-- day's date before the shift, made before the dates move: otherwise a date
-- proposal accepted after a Clear would reach apply_proposal on the new
-- dates and raise, leaving the proposal open, where every other path closes
-- it as stale. Same signature, return type and security, so 0041's grants
-- stay.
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
    -- Made against a rain mark the traveller has changed since (0059):
    -- stale, judged on the day's date before the shift, like its base.
    if v_day ? 'under_cover_was' then
      if coalesce((select d.under_cover from itinerary_days d where d.trip_id = p_trip and d.date = (v_day->>'date')::date - coalesce(p_shift, 0)), false)
         is distinct from (v_day->>'under_cover_was')::boolean then
        update chat_messages
           set diff_status = 'rejected', resolved_at = now()
         where id = p_message and trip_id = p_trip and diff_status = 'proposed';
        return 'stale_day';
      end if;
    end if;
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

-- Clear (the day box's button) takes the trip lock first, as Accept and
-- every other trip write do, then clears the mark. A Clear and an Accept
-- at once then run one after the other: an Accept that read the mark
-- before an uncommitted Clear can no longer write it back after it
-- (race-tests/place-shelter.test.ts). Security invoker: RLS makes another
-- traveller's trip "not found".
create or replace function clear_under_cover(p_trip uuid, p_date date)
returns void
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin
  perform 1 from trips where id = p_trip for update;
  if not found then
    raise exception 'trip not found';
  end if;
  update itinerary_days set under_cover = false where trip_id = p_trip and date = p_date;
end;
$$;

revoke all on function clear_under_cover(uuid, date) from public, anon;
grant execute on function clear_under_cover(uuid, date) to authenticated;

-- The seeds' own levels, by id, whatever the row's status. A place's
-- category default needs no row here.
-- 41
update places set shelter = 'indoor' where id in (
  'kyt-sanjusangendo', 'kyt-nishiki-market', 'kyt-sagano-train',
  'kyt-kyoto-tower', 'osk-kuromon', 'osk-tsutenkaku', 'osk-abeno-harukas',
  'osk-tempozan-wheel', 'miy-omotesando', 'tky-skytree', 'tky-kokugikan',
  'tky-tocho', 'tky-tsukiji-honganji', 'tky-toyosu-market',
  'tky-tokyo-tower', 'ykh-marine-tower', 'nko-rinnoji', 'kzw-omicho',
  'kzw-myoryuji', 'sgo-myozenji', 'koy-kongobuji', 'kob-port-tower',
  'fuk-tower', 'ngs-oura', 'kmm-city-hall-view', 'kmm-arcades',
  'kgs-tenmonkan', 'oky-omotecho', 'tak-symbol-tower', 'aom-aspam',
  'hkd-goryokaku-tower', 'hkd-orthodox-church',
  'hkd-tropical-botanical-garden', 'nah-makishi-market', 'ish-public-market',
  'fur-marche', 'ngy-mirai-tower', 'ngn-zenkoji', 'ngn-okaidan', 'ngn-kyozo',
  'tym-port-tower');

-- 71
update places set shelter = 'partly' where id in (
  'kyt-pontocho', 'osk-umeda-sky', 'osk-den-den-town', 'nra-kasuga-taisha',
  'nra-nigatsudo', 'nra-ukimido', 'hir-orizuru-tower',
  'hir-botanical-garden', 'miy-itsukushima', 'tky-kappabashi',
  'tky-shibuya-sky', 'tky-omoide-yokocho', 'tky-golden-gai',
  'tky-tokyo-station', 'tky-ginza', 'tky-odaiba', 'tky-akihabara',
  'tky-jimbocho', 'kmk-zeniarai', 'kmk-sea-candle', 'hkn-open-air-museum',
  'hkn-lake-ashi-cruise', 'hkn-checkpoint', 'nko-toshogu', 'nko-tamozawa',
  'kwg-panoramic-ropeway', 'kwg-lake-cruise', 'kwg-music-forest',
  'kwg-iyashi-no-sato', 'kwg-wind-cave', 'sgo-minkaen', 'tkm-hida-no-sato',
  'kob-kitano', 'kob-herb-gardens', 'kob-harborland', 'kob-arima',
  'fuk-canal-city', 'fuk-yatai', 'ngs-atomic-bomb-museum', 'ngs-dejima',
  'ngs-glover', 'ngs-inasa', 'ngs-26-martyrs', 'kmm-josaien',
  'nao-art-house', 'tak-shikoku-mura', 'mts-bay-cruise',
  'aom-sannai-maruyama', 'hkd-mount-hakodate', 'spr-mount-moiwa',
  'otr-tenguyama', 'nbt-date-jidaimura', 'toy-usuzan-ropeway', 'toy-cruise',
  'ash-asahiyama-zoo', 'mtb-dream-center', 'mtb-okichan-theater',
  'mtb-kouri-ocean-tower', 'ish-yaima-village', 'iri-nakama-cruise',
  'myk-german-village', 'kak-aoyagi', 'kak-kawarada', 'kak-iwahashi',
  'kak-odano', 'kns-ropeway', 'ngy-osu', 'ngy-zoo', 'ngy-ghibli-park',
  'ise-pearl-island', 'bep-ropeway');

-- 32
update places set shelter = 'outdoor' where id in (
  'kyt-ginkakuji', 'kyt-honen-in', 'kyt-imperial-palace', 'kyt-kinkakuji',
  'nra-nakatanidou', 'hir-mitaki-dera', 'hir-fudoin', 'tky-gotokuji',
  'kmk-kotoku-in', 'kmk-hokokuji', 'kmk-meigetsuin', 'kzw-castle',
  'koy-okunoin', 'koy-daimon', 'tkm-miyagawa-market', 'fuk-castle-ruins',
  'fuk-shofukuji', 'kgs-goromon', 'tak-tamamo', 'tak-yashima',
  'sen-castle-site', 'mts-godaido', 'mts-entsuin', 'mts-tenrinin',
  'nbt-oyunuma-footbath', 'nah-tamaudun', 'mtb-nakijin-castle',
  'fur-ningle-terrace', 'ngn-nure-botoke', 'yuf-floral-village',
  'yuf-tsukanoma', 'kus-sainokawara-rotenburo');
