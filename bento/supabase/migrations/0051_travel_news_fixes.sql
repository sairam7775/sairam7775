-- Bento · 0051 · Place facts from the travel news check of 30 December 2026
--
-- Read on the places' own or their city's pages that day (named above each
-- record in places/seed/). The seed upsert refreshes drafts only and these
-- rows are verified, so each is set by id. Running this twice changes
-- nothing. travel-news-fixes.test.ts keeps the values equal to the seeds'.

-- Hiroshima Castle: the keep and its museum closed on 22 March 2026. The
-- grounds and the second bailey stay open, free.
update places set local_tip = 'The keep, a 1958 reconstruction of the one the bomb destroyed, is closed: no museum and no view from the top, only its outside. Come for the moat and the grounds, which are free, and the rebuilt wooden gate and turrets of the second bailey, free to go inside. Twenty minutes from the Peace Park on foot.' where id = 'hir-castle';
update places set sources = array['hiroshimacastle.jp']::text[] where id = 'hir-castle';

-- Himeji Castle: ¥2,500 for visitors since 1 March 2026. The seed already
-- had it; the loaded row still said ¥1,000.
update places set cost_jpy = 2500 where id = 'hmj-castle';

-- Osaka Castle ¥1,200, Ginkaku-ji ¥1,000 since 1 April 2026.
update places set cost_jpy = 1200 where id = 'osk-osaka-castle';
update places set cost_jpy = 1000 where id = 'kyt-ginkakuji';

-- Ginkaku-ji shuts at 16:30 from December to February, not 16:50.
update places set closes_at = '16:30' where id = 'kyt-ginkakuji';

-- Kofuku-ji: the pagoda's repairs run to March 2034.
update places set local_tip = 'The five-storey pagoda is wrapped for restoration until March 2034, so don''t come for the view of it. Pay for the National Treasure Hall (¥900): the Ashura statue inside is the most famous sculpture in Japan for a reason. The grounds are free.' where id = 'nra-kofukuji';
