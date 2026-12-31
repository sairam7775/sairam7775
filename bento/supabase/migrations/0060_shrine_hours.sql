-- Bento · 0060 · Hours for places stored with none
--
-- Four shrines and temples and the Gunkanjima boats were stored without
-- hours, so they could be planned at night. Each from its own site, read
-- 31 December 2026:
--   hir-toshogu      gate 6:10–19:00 (hiroshima-toshogu.or.jp/info/gokigan.html)
--   tky-nezu-shrine  Karamon gate 6:00–17:00 in its shortest months,
--                    later in summer (nedujinja.or.jp/openclose/): hours_vary
--   tky-zojoji       main hall 6:00–17:30 (zojoji.or.jp/faq/)
--   kmm-kato-shrine  hall gate 6:00–18:00, changing with the season
--                    (kato-jinja.or.jp/visit/): hours_vary
--   ngs-gunkanjima   one company's day, check-in 9:00 to the last boat back
--                    16:30 (gunkanjima-concierge.com)
-- The seed upsert refreshes drafts only, so verified rows are set by id; a
-- missing row is simply not updated. Columns from 0001 and 0026, so old code
-- reads them as before; running this twice changes nothing.
-- shrine-hours.test.ts keeps the values equal to the seed's.

update places set opens_at = '06:10', closes_at = '19:00', hours_vary = false where id = 'hir-toshogu';
update places set opens_at = '06:00', closes_at = '17:00', hours_vary = true where id = 'tky-nezu-shrine';
update places set opens_at = '06:00', closes_at = '17:30', hours_vary = false where id = 'tky-zojoji';
update places set opens_at = '06:00', closes_at = '18:00', hours_vary = true where id = 'kmm-kato-shrine';
update places set opens_at = '09:00', closes_at = '16:30', hours_vary = false where id = 'ngs-gunkanjima';
