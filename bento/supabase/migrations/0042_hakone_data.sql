-- Bento · 0042 · Hakone: ship hours and the Shinkansen on to Kyoto
--
-- 1. The Lake Ashi ships had no hours, so a day could end on a 17:53
--    sailing. The operator's timetable for 1 December to 19 March, the
--    shorter one: from Togendai the first leaves at 10:00, and the last at
--    16:15, in at 16:40 (hakonenavi.jp, read December 2026). The seed
--    upsert refreshes drafts only and this row is verified, so it is set
--    by id here. A row that isn't there is simply not updated.
-- 2. The Hikari between Odawara and Kyoto, so Hakone to Kyoto doesn't go
--    back through Tokyo. The same rows are in seed_transit.sql.
--
-- Values equal the seeds (src/lib/places/seed/hakone.ts and
-- src/lib/transit/seed/hakone.ts); hakone-data.test.ts keeps them so. On a
-- fresh database the migrations run before the seeds: nothing is there
-- yet, and the seeds bring the same rows later.

update places set
  opens_at = '10:00',
  closes_at = '16:40',
  hours_vary = true,
  local_tip = 'The ships sail a loop from Togendai to Hakone-machi and Moto-Hakone, 25 to 40 minutes from Togendai. One way from Togendai to either port is ¥1,700, Hakone-machi to Moto-Hakone ¥600; the special cabin costs ¥800 more from Togendai. Sailings stop in bad weather. From December to 19 March ships leave Togendai from 10:00 to 16:15, and for longer the rest of the year.',
  sources = array['hakonenavi.jp/hakone-kankosen/', 'hakonenavi.jp/transportation/ticket_info/search/timetable/detail/?timetableNo=S8001-001-001']::text[]
where id = 'hkn-lake-ashi-cruise';

update stations set lines = array['Tokaido Shinkansen · Kodama', 'Tokaido Shinkansen · Hikari', 'Hakone Tozan Line · Local']::text[]
where id = 'odawara';

insert into station_edges (from_station, to_station, line, mode, operator, km, minutes, fare_jpy, stops, note)
select v.from_station, v.to_station, 'Tokaido Shinkansen · Hikari', 'rail', 'jr-central', 429.7, 125, 11770, 5, 'Unreserved. Only some Hikari stop at Odawara, about two hours apart, so choose your train first. Nozomi don''t stop.'
from (values ('odawara', 'kyoto'), ('kyoto', 'odawara')) as v (from_station, to_station)
where exists (select 1 from stations where id = 'odawara')
  and exists (select 1 from stations where id = 'kyoto')
on conflict (from_station, to_station, line) do nothing;
