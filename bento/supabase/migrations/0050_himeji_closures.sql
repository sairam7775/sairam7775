-- Bento · 0050 · Himeji's published closures, and who can't get into its keep
--
-- Read on the four places' own pages on 30 December 2026 (named in
-- places/seed/himeji.ts). The seed upsert refreshes drafts only, so each is
-- set by id. Dates are only ever added; running this twice changes nothing.
-- himeji-closures.test.ts keeps the values equal to the seeds'.

-- The castle and Koko-en garden: 29 and 30 December, every year.
update places set closed_yearly = array['12-29..12-30']::text[] where id = 'hmj-castle';
update places set closed_yearly = array['12-29..12-30']::text[] where id = 'hmj-kokoen';

-- The keep: steep stairs, no lift, no wheelchair inside.
update places set skip_if = array['limited_mobility', 'wheelchair', 'step_free']::text[] where id = 'hmj-castle';
update places set local_tip = 'The finest surviving castle in Japan, original not rebuilt, and white enough to hurt your eyes. Six floors of steep, narrow wooden stairs in socks, and no lift. A wheelchair can''t go inside; the castle marks a route with steep slopes to the lawns below the keep, and asks for about three helpers. Straight up the main road from the station — you can see it from the platform. Lockers at the station for luggage.' where id = 'hmj-castle';

-- The history museum: this winter's upkeep and New Year.
update places set closed_dates = array(select distinct d from unnest(closed_dates || array(select generate_series('2026-12-21'::date, '2027-01-04'::date, '1 day')::date)) as d order by d)
where id = 'hmj-history-museum';
update places set local_tip = 'Closed Mondays. Kenzo Tange''s building, with castle models and a room where you can try on armour. The permanent exhibition upstairs can shut for weeks in winter, so check its site then. Only if you have time after the castle and Koko-en; the reflection of the keep in its glass wall is free.' where id = 'hmj-history-museum';

-- The art museum: building work, planned to the end of 2027.
update places set closed_dates = array(select distinct d from unnest(closed_dates || array(select generate_series('2026-12-30'::date, '2027-12-31'::date, '1 day')::date)) as d order by d)
where id = 'hmj-city-art-museum';
update places set closed_yearly = array['12-25..01-05']::text[] where id = 'hmj-city-art-museum';
update places set local_tip = 'Closed for long building work, café and all: check its site before you go. A red-brick former army arsenal beside the castle moat, with a decent Belgian collection; closed Mondays when it''s open. The lawn in front is the best angle on the castle for a photograph.' where id = 'hmj-city-art-museum';
