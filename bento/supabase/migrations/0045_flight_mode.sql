-- Flights between cities (docs/bento/70-decisions/2026-12-flights.md).
-- 0007 let station_edges.mode be rail, walk, ferry or bus; a flight edge is
-- mode 'flight'. This only widens that check: no row changes.
--
-- 0007 wrote the check inline, so Postgres named it station_edges_mode_check
-- (as the live database has it, read 22 Dec 2026). The first version of this
-- file named a table, transit_edges, that doesn't exist; it was never applied.
alter table public.station_edges drop constraint if exists station_edges_mode_check;
alter table public.station_edges
  add constraint station_edges_mode_check check (mode in ('rail', 'walk', 'ferry', 'bus', 'flight'));
