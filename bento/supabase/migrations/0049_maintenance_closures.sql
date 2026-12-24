-- Bento · 0049 · Four places' published closures
--
-- Closed days their own pages give that the seeds were missing, read on 24
-- December 2026. The seed upsert refreshes drafts only, so each is set by id.
-- The dates are only ever added; running this twice changes nothing.
-- maintenance-closures.test.ts keeps them equal to the seeds'.

-- New Year and 7 to 11 February 2027, for upkeep (its calendar).
update places set closed_dates = array(select distinct d from unnest(closed_dates || array['2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03', '2027-02-07', '2027-02-08', '2027-02-09', '2027-02-10', '2027-02-11']::date[]) as d order by d)
where id = 'ykh-hara-railway';

-- Its winter break, 25 to 29 January 2027 (its home page).
update places set closed_dates = array(select distinct d from unnest(closed_dates || array['2027-01-25', '2027-01-26', '2027-01-27', '2027-01-28', '2027-01-29']::date[]) as d order by d)
where id = 'krs-mingeikan';

-- Maintenance, 8 to 12 February 2027 (meitetsu.co.jp/urakuen/info).
update places set closed_dates = array(select distinct d from unnest(closed_dates || array['2027-02-08', '2027-02-09', '2027-02-10', '2027-02-11', '2027-02-12']::date[]) as d order by d)
where id = 'inu-urakuen';

-- Every year from 25 December to 5 January (himejibungakukan.jp/riyou).
update places set closed_yearly = array['12-25..01-05']::text[] where id = 'hmj-literature-museum';
