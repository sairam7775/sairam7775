-- Bento · 0056 · The Sagano scenic train's hours and winter break
--
-- It was stored without hours, so it could be planned after the last train.
-- Hours are its regular trains: first out of Torokko Saga 9:02, last back
-- there 17:04, from the operator's 2026 timetable (revised 14 March 2026,
-- sagano-kanko.co.jp/train-info/). Extra evening trains run on some days
-- only, so these are its shortest days (hours_vary, 0026). Its 2026 runs
-- ended on 29 December and restart on 1 March 2027 (sagano-kanko.co.jp).
-- Read 31 December 2026. The seed upsert refreshes drafts only, so the row
-- is set by id; dates are only ever added, and running this twice changes
-- nothing. sagano-train-hours.test.ts keeps the values equal to the seed's.

update places set opens_at = '09:02', closes_at = '17:04', hours_vary = true where id = 'kyt-sagano-train';

update places set closed_dates = array(select distinct d from unnest(closed_dates || array(select generate_series('2026-12-30'::date, '2027-02-28'::date, '1 day')::date)) as d order by d)
where id = 'kyt-sagano-train';
