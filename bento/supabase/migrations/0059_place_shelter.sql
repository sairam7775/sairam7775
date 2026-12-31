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
-- under_cover). No page does, so shared_trip() is unchanged.
--
-- Release order: either way round. The app names this column only in the
-- catalogue's place read (lib/places/catalogue.ts), which reads again
-- without it while the database has none (an undefined column, 42703): the
-- category defaults then apply to every place. Code from before never names
-- the column and ignores the new view column. Apply it before loading a
-- seed export that writes the column.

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

-- The seeds' own levels, by id, whatever the row's status. A place's
-- category default needs no row here.
-- 39
update places set shelter = 'indoor' where id in (
  'kyt-sanjusangendo', 'kyt-nishiki-market', 'kyt-sagano-train',
  'kyt-kyoto-tower', 'osk-kuromon', 'osk-tsutenkaku', 'osk-abeno-harukas',
  'osk-tempozan-wheel', 'tky-skytree', 'tky-kokugikan', 'tky-tocho',
  'tky-tsukiji-honganji', 'tky-toyosu-market', 'tky-tokyo-tower',
  'ykh-marine-tower', 'nko-rinnoji', 'kzw-omicho', 'kzw-myoryuji',
  'sgo-myozenji', 'koy-kongobuji', 'kob-port-tower', 'fuk-tower', 'ngs-oura',
  'kmm-city-hall-view', 'kmm-arcades', 'kgs-tenmonkan', 'oky-omotecho',
  'tak-symbol-tower', 'aom-aspam', 'hkd-goryokaku-tower',
  'hkd-orthodox-church', 'hkd-tropical-botanical-garden',
  'nah-makishi-market', 'ish-public-market', 'fur-marche', 'ngy-mirai-tower',
  'ngn-zenkoji', 'ngn-okaidan', 'ngn-kyozo');

-- 56
update places set shelter = 'partly' where id in (
  'kyt-pontocho', 'osk-umeda-sky', 'nra-kasuga-taisha', 'nra-nigatsudo',
  'nra-ukimido', 'hir-orizuru-tower', 'hir-botanical-garden',
  'miy-itsukushima', 'tky-shibuya-sky', 'tky-omoide-yokocho',
  'tky-golden-gai', 'tky-tokyo-station', 'tky-ginza', 'tky-odaiba',
  'tky-akihabara', 'tky-jimbocho', 'kmk-zeniarai', 'kmk-sea-candle',
  'hkn-open-air-museum', 'hkn-lake-ashi-cruise', 'nko-toshogu',
  'nko-tamozawa', 'kwg-panoramic-ropeway', 'kwg-lake-cruise',
  'kwg-iyashi-no-sato', 'kwg-wind-cave', 'sgo-minkaen', 'tkm-hida-no-sato',
  'kob-kitano', 'kob-harborland', 'kob-arima', 'fuk-yatai',
  'ngs-atomic-bomb-museum', 'ngs-dejima', 'ngs-inasa', 'ngs-26-martyrs',
  'kmm-josaien', 'nao-art-house', 'tak-shikoku-mura', 'mts-bay-cruise',
  'aom-sannai-maruyama', 'hkd-mount-hakodate', 'spr-mount-moiwa',
  'otr-tenguyama', 'nbt-date-jidaimura', 'toy-usuzan-ropeway', 'toy-cruise',
  'mtb-dream-center', 'mtb-kouri-ocean-tower', 'ish-yaima-village',
  'iri-nakama-cruise', 'myk-german-village', 'kns-ropeway', 'ngy-osu',
  'ngy-ghibli-park', 'bep-ropeway');

-- 20
update places set shelter = 'outdoor' where id in (
  'kyt-ginkakuji', 'kyt-imperial-palace', 'kyt-kinkakuji', 'hir-mitaki-dera',
  'kmk-kotoku-in', 'kmk-hokokuji', 'kzw-castle', 'koy-okunoin', 'koy-daimon',
  'tkm-miyagawa-market', 'fuk-castle-ruins', 'kgs-goromon', 'tak-tamamo',
  'tak-yashima', 'sen-castle-site', 'mts-godaido', 'nbt-oyunuma-footbath',
  'nah-tamaudun', 'mtb-nakijin-castle', 'ngn-nure-botoke');

