-- Bento · 0053 · The National Museum of Western Art's published closures
--
-- Read on its visiting page and calendar (nmwa.go.jp/jp/visit/) on 30
-- December 2026. The seed upsert refreshes drafts only, so each is set by id.
-- Dates are only ever added; running this twice changes nothing.
-- western-art-closures.test.ts keeps the values equal to the seed's.

-- Every year from 28 December to 1 January.
update places set closed_yearly = array['12-28..01-01']::text[] where id = 'tky-western-art-museum';

-- The whole museum, 22 February to 19 March 2027, for building work. Its
-- collection galleries shut from 12 January, but the museum stays open for
-- its special exhibition until 21 February, so those days are not closed.
update places set closed_dates = array(select distinct d from unnest(closed_dates || array(select generate_series('2027-02-22'::date, '2027-03-19'::date, '1 day')::date)) as d order by d)
where id = 'tky-western-art-museum';
