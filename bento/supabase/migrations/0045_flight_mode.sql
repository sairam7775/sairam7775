-- Flights between cities (docs/bento/70-decisions/2026-12-flights.md).
-- 0007 let transit_edges.mode be rail, walk, ferry or bus; a flight edge is
-- mode 'flight'. This only widens that check: no row changes.
alter table public.transit_edges drop constraint if exists transit_edges_mode_check;
alter table public.transit_edges
  add constraint transit_edges_mode_check check (mode in ('rail', 'walk', 'ferry', 'bus', 'flight'));
