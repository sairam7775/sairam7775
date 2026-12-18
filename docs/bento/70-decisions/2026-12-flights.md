---
type: decision
status: draft
date: 2026-12
supersedes:
---

# Flights between cities

## Context

The transit graph has trains, buses, ferries and walks, and no flights. Most visitors reach Hokkaido and Okinawa by air, and Okinawa can't be reached any other practical way (the only ferry from Kagoshima takes about a day). The owner asked on 18 December 2026 for Hokkaido and Okinawa to be added with their routes, so this has to be settled first ([ready-made trips](../60-direction/ready-made-trips.md), "Not decided yet" item 4).

## Decision

1. **A flight is an edge with mode `flight`**, between two airport stations, one edge per direction. `line` names the airports ("Flight · Haneda–New Chitose"); `operator` is `air` for every airline, because Bento doesn't pick an airline.
2. **`minutes` is the time in the air**, as the airlines' timetables give it for that direction. The router adds a fixed **60 minutes at the airports** to every flight leg: about 45 before take-off (bag drop and security close 20 to 30 minutes before) and about 15 after landing. The travel card shows the two parts separately, "1 h 35 min in the air, about an hour at the airports", so the traveller sees where the time goes.
3. **The fare is a typical one, never exact.** `fareJpy` holds a typical one-way economy fare bought a few weeks ahead, with its source. Every `air` ride is priced `fareExact: false`, so the route shows "~¥" and Bento Man is told it is an estimate. The note says that fares change with the date and the airline, and that low-cost airlines are often cheaper.
4. **No rail pass covers a flight.** `air` is in no pass's operator list.
5. **The engine compares flights with trains as it does any two routes.** Tokyo to Sapporo flies; Tokyo to Hakodate is close (about 4 hours by Shinkansen, about 3 by air with the airport time and the trains to the airports), and the time-or-cost choice from #207 shows both when the train is much cheaper.
6. **Bento never books or sells a flight.** The traveller adds their own booking to the vault, which already has a flight type ([D13](d13-booking-types.md)).
7. **Car travel:** Bento plans with public transport only. A city where most visitors drive (Okinawa outside Naha, eastern Hokkaido) says so on its city page, and a place that only a car reaches is left out.

The database's check on `transit_edges.mode` allows only rail, walk, ferry and bus, so one migration widens it to `flight`. It changes nothing else.

## Alternatives considered

- **Air time plus airport time in `minutes`:** no engine change, but the card would claim the plane takes two and a half hours. Rejected: it misleads.
- **No fare for a flight (unpriced):** honest, but a route with an unpriced ride can't be compared on cost, so the time-or-cost choice would never offer the train. Rejected.
- **A fare by distance band:** fewer numbers to source, but flight fares don't follow distance closely. Rejected; a sourced typical fare per route is better.
- **Leave Hokkaido and Okinawa to the traveller's own bookings:** no route, no travel-day timing, no cost. Rejected by the owner's request.

## Consequences

- Hokkaido's southern cities can be reached by train as well (the Hokkaido Shinkansen from Aomori), so a train-only traveller is not stuck.
- Typical fares go stale faster than train fares. They are re-checked with the rest of the seed ([curation](../50-operations/curation.md)), and every flight note says prices vary.
- No departure times: the engine still has none, so it can't say the last flight has left. The note names the usual first and last departures where they matter.
- One migration (the `mode` check) has to reach the live database before the first flight is loaded.
