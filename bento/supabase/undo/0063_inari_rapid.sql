-- Undo 0063 · the tip and the note as they were before it
--
-- Text only: the schema doesn't change. It brings back words that are wrong
-- since 14 March 2026, so run it only if 0063 itself was wrong.

update places set local_tip = 'Open 24 hours and unstaffed at night — the 6am visit is the one people remember. Take the Local from Kyoto Station; the Rapid does not stop at Inari.' where id = 'kyt-fushimi-inari';

update station_edges set note = 'Local only — the Miyakoji Rapid does not stop at Inari'
 where line = 'JR Nara Line · Local'
   and (from_station, to_station) in (('tofukuji', 'inari'), ('inari', 'tofukuji'));
