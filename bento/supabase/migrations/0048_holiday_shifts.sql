-- Bento · 0048 · 2027's closed days after a public holiday
--
-- These places open on their weekly closing day when it is a public holiday,
-- and shut on a later day instead. The seeds hold 2027's dates
-- (places/seed/holiday-shift.ts), but the seed upsert refreshes drafts only
-- and most of these rows are verified, so each is set by id. A row that isn't
-- there is simply not updated; the places not loaded yet get their dates from
-- the seeds.
--
-- Only ever adds: dates already on a row stay, and running it twice changes
-- nothing. holiday-shifts.test.ts keeps the dates equal to the seeds'.

update places set closed_dates = array(select distinct d from unnest(closed_dates || array['2027-01-12', '2027-03-23', '2027-05-06', '2027-07-20', '2027-09-21', '2027-10-12']::date[]) as d order by d)
where id in ('daz-kyushu-museum', 'fuk-art-museum', 'hik-umoregi', 'hir-mocha', 'hmj-history-museum', 'kgs-reimeikan', 'kob-earthquake-museum', 'kyt-imperial-palace', 'kyt-national-museum', 'kzw-suzuki-museum', 'mtm-art-museum', 'nao-ando', 'nao-art-house', 'nao-bath', 'nao-chichu', 'nao-lee-ufan', 'nao-new-museum', 'oky-hayashibara', 'oky-orient', 'oky-prefectural-museum', 'osk-national-museum-art', 'sen-miyagi-museum', 'tak-kagawa-museum', 'tky-edo-tokyo-museum', 'tky-hokusai-museum', 'tky-national-museum', 'tky-nature-science-museum', 'tky-nezu-museum', 'tky-shinjuku-gyoen', 'tky-western-art-museum', 'uji-genji-museum', 'ykh-hikawa-maru');

update places set closed_dates = array(select distinct d from unnest(closed_dates || array['2027-02-24', '2027-05-06', '2027-11-24']::date[]) as d order by d)
where id in ('mtm-city-museum', 'mtm-timepiece', 'nra-harushika', 'nra-isuien', 'tak-shikoku-mura', 'tkm-kusakabe', 'tky-national-art-center', 'ykh-cup-noodles');

update places set closed_dates = array(select distinct d from unnest(closed_dates || array['2027-01-12', '2027-03-23', '2027-07-20', '2027-09-21', '2027-10-12']::date[]) as d order by d)
where id in ('krs-mingeikan', 'tky-imperial-east-garden');

update places set closed_dates = array(select distinct d from unnest(closed_dates || array['2027-02-24', '2027-11-24']::date[]) as d order by d)
where id in ('nko-tamozawa', 'osk-museum-of-history');

update places set closed_dates = array(select distinct d from unnest(closed_dates || array['2027-01-12', '2027-03-23']::date[]) as d order by d)
where id in ('aom-hakkoda-maru');

update places set closed_dates = array(select distinct d from unnest(closed_dates || array['2027-01-12', '2027-05-06', '2027-07-20', '2027-09-21', '2027-10-12']::date[]) as d order by d)
where id in ('hir-museum-of-art');

update places set closed_dates = array(select distinct d from unnest(closed_dates || array['2027-01-12', '2027-02-12', '2027-02-24', '2027-03-23', '2027-05-06', '2027-07-20', '2027-09-21', '2027-09-24', '2027-10-12', '2027-11-04', '2027-11-24']::date[]) as d order by d)
where id in ('hmj-literature-museum');

update places set closed_dates = array(select distinct d from unnest(closed_dates || array['2027-05-06', '2027-08-12', '2027-11-04']::date[]) as d order by d)
where id in ('inu-urakuen');

update places set closed_dates = array(select distinct d from unnest(closed_dates || array['2027-02-24']::date[]) as d order by d)
where id in ('mtm-kaichi');

update places set closed_dates = array(select distinct d from unnest(closed_dates || array['2027-03-23', '2027-05-06', '2027-07-20', '2027-09-21', '2027-10-12']::date[]) as d order by d)
where id in ('nra-heijo-palace');

update places set closed_dates = array(select distinct d from unnest(closed_dates || array['2027-05-06', '2027-08-12']::date[]) as d order by d)
where id in ('osk-expo-park');

update places set closed_dates = array(select distinct d from unnest(closed_dates || array['2027-01-12', '2027-02-12', '2027-02-24', '2027-03-23', '2027-05-06', '2027-07-20', '2027-08-12', '2027-09-21', '2027-09-24', '2027-11-04', '2027-11-24']::date[]) as d order by d)
where id in ('sen-city-museum');

update places set closed_dates = array(select distinct d from unnest(closed_dates || array['2027-02-10']::date[]) as d order by d)
where id in ('sgo-minkaen');

update places set closed_dates = array(select distinct d from unnest(closed_dates || array['2027-02-25', '2027-05-06', '2027-05-07', '2027-08-12', '2027-11-04', '2027-11-25']::date[]) as d order by d)
where id in ('ykh-hara-railway');
