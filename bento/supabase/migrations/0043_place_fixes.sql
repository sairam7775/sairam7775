-- Bento · 0043 · Place facts corrected after Antigravity's check
--
-- Antigravity read the official page of every place in Hakone, Nikko,
-- Kawaguchiko and Kanazawa, December 2026. The seed upsert refreshes drafts
-- only and several of these rows are verified, so each is set by id. A row
-- that isn't there is simply not updated.
--
-- Values equal the seeds (src/lib/places/seed/); place-fixes.test.ts keeps
-- them so.

-- Hakone: the ships' pin was in the middle of the lake, not at the pier;
-- Gora Park shuts on 1 January (hakonenavi.jp/gorapark/intro/).
update places set coords = extensions.ST_SetSRID(extensions.ST_MakePoint(138.995, 35.2379), 4326)::extensions.geography
where id = 'hkn-lake-ashi-cruise';
update places set closed_yearly = array['01-01']::text[] where id = 'hkn-gora-park';

-- Nikko: the villa's year-end break was in its tip only
-- (park-tochigi.com/tamozawa/); Futarasan's garden is 500 yen, not 300
-- (nikko-kankou.org); Rinnoji's hall also shuts one December morning
-- (rinnoji.or.jp); the bridge both opens earlier and closes later in summer.
update places set closed_yearly = array['12-29..01-01']::text[] where id = 'nko-tamozawa';
update places set local_tip = 'Most of the grounds are free; the small paid garden area (the shin-en) is ¥500. Open longer from April to October; last entry 30 minutes before closing. It is about 200 m west of Toshogu, on the way to Taiyuin.' where id = 'nko-futarasan';
update places set local_tip = 'The Sanbutsudo Hall is ¥400; a ticket with Taiyuin is ¥900, sold until 14:30 from April to October and 13:30 from November to March. The Treasure House and Shoyoen garden are ¥300. Open an hour longer from April to October; tickets stop 30 minutes before closing. The hall closes on a few festival days (3 February, 2 April, from 11:00 on 1 April, and the morning of 14 December).' where id = 'nko-rinnoji';
update places set local_tip = 'Crossing the vermilion bridge costs ¥300; it is open every day, for longer from April to October. It stands right by the Shinkyo bus stop, at the entrance to the shrine and temple area.' where id = 'nko-shinkyo';

-- Kawaguchiko: the ropeway's December break (mtfujiropeway.jp); the music
-- museum's prices were the students' (kawaguchikomusicforest.jp/price/).
update places set closed_yearly = array['12-07..12-17']::text[] where id = 'kwg-panoramic-ropeway';
update places set cost_jpy = 1800, local_tip = 'Adults ¥1,800 on weekdays, ¥2,100 at weekends and ¥2,300 on the busiest days. Antique music boxes and mechanical organs, played through the day, in a European-style garden facing Mount Fuji. Last entry 17:00. Usually closed on Tuesdays and Wednesdays, with some longer breaks: check its calendar.' where id = 'kwg-music-forest';

-- Kanazawa: the teahouse is 600 yen (ochaya-shima.com).
update places set cost_jpy = 600, local_tip = 'Adults ¥600. A geisha house kept as it was, with the rooms where guests were entertained. Open half an hour longer from March to November.' where id = 'kzw-shima';
