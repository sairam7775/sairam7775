-- Bento · 0060 · Hours and dated facts for places stored with none
--
-- Read 31 December 2026, each from its own site:
--   hir-toshogu      its gate 6:10–19:00 (hiroshima-toshogu.or.jp/info/gokigan.html)
--   tky-nezu-shrine  the Karamon gate round its halls, 6:00–17:00 in its
--                    shortest months, later in summer: hours_vary; 0:00–19:00
--                    on 1 January (nedujinja.or.jp/openclose/ and
--                    wp-content/uploads/2023/10/karamonkaiheijikan.pdf)
--   ngs-gunkanjima   a boat at a set time that needs a reservation
--                    (gunkanjima-concierge.com): booking required, no hours
--   hir-carp-game    open only on its 72 home games at Mazda Stadium in 2027
--                    (the club's schedule as of 4 November 2026, linked from
--                    carp.co.jp/news/20261104_02); start times not out yet
-- The seed upsert refreshes drafts only, so verified rows are set by id; a
-- missing row is simply not updated. Columns from 0001, 0026 and 0046,
-- so old code reads them as before; dates are only ever added, and running
-- this twice changes nothing. shrine-hours.test.ts keeps it equal to the seed.

update places set opens_at = '06:10', closes_at = '19:00', hours_vary = false where id = 'hir-toshogu';
update places set opens_at = '06:00', closes_at = '17:00', hours_vary = true where id = 'tky-nezu-shrine';
update places set dated_hours = '[{"date": "2027-01-01", "opens": "00:00", "closes": "19:00"}]'::jsonb where id = 'tky-nezu-shrine';
update places set booking_req = 'required' where id = 'ngs-gunkanjima';

update places set closed_dates = array(select distinct d from unnest(closed_dates || array(select g::date from generate_series('2027-01-01'::date, '2027-12-31'::date, '1 day') as g where g::date <> all (array['2027-03-30', '2027-03-31', '2027-04-01', '2027-04-06', '2027-04-07', '2027-04-13', '2027-04-14', '2027-04-15', '2027-04-16', '2027-04-17', '2027-04-18', '2027-04-23', '2027-04-24', '2027-04-25', '2027-04-30', '2027-05-01', '2027-05-02', '2027-05-07', '2027-05-08', '2027-05-09', '2027-05-11', '2027-05-12', '2027-05-13', '2027-05-18', '2027-05-19', '2027-05-28', '2027-05-29', '2027-05-30', '2027-06-04', '2027-06-05', '2027-06-06', '2027-06-15', '2027-06-16', '2027-06-17', '2027-06-18', '2027-06-19', '2027-06-20', '2027-06-29', '2027-06-30', '2027-07-01', '2027-07-02', '2027-07-03', '2027-07-04', '2027-07-09', '2027-07-10', '2027-07-11', '2027-07-24', '2027-07-25', '2027-07-27', '2027-07-28', '2027-08-06', '2027-08-07', '2027-08-08', '2027-08-13', '2027-08-14', '2027-08-15', '2027-08-17', '2027-08-18', '2027-08-19', '2027-08-24', '2027-08-25', '2027-08-26', '2027-08-27', '2027-08-28', '2027-08-29', '2027-09-11', '2027-09-12', '2027-09-17', '2027-09-18', '2027-09-19', '2027-09-20', '2027-09-23']::date[]))) as d order by d)
where id = 'hir-carp-game';
