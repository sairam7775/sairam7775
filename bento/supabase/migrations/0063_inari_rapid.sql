-- Bento · 0063 · Rapid trains stop at Inari
--
-- Since the timetable of 14 March 2026 the JR Nara Line's rapid trains (the
-- Miyakoji Rapid and the Regional Rapid) stop at Inari. Read 2 January 2027:
--   JR West's timetable for Inari (timetable.jr-odekake.net/station-timetable/3021064002)
--   the change, as reported (tetsudo-ch.com/13018700.html)
-- Bento still told travellers to take the Local. The seed upsert refreshes
-- draft places only and this row is verified, so the tip is set by id, and
-- the ride's note by its key. Running this twice changes nothing.
-- inari-rapid.test.ts keeps the values equal to the seeds'.

update places set local_tip = 'Open 24 hours and unstaffed at night — the 6am visit is the one people remember. Every JR Nara Line train from Kyoto Station stops at Inari.' where id = 'kyt-fushimi-inari';

update station_edges set note = 'Rapid trains stop at Inari too, since March 2026'
 where line = 'JR Nara Line · Local'
   and (from_station, to_station) in (('tofukuji', 'inari'), ('inari', 'tofukuji'));
