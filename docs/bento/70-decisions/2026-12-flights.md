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

1. **A flight is an edge with mode `flight`**, between two airport stations, one edge per direction, only for nonstop routes the airlines fly every day. `line` names the airports ("Flight · Haneda–New Chitose"); `operator` is `air` for every airline, because Bento doesn't pick an airline.
2. **`minutes` is the scheduled flight time**, departure to arrival, as the airlines' timetables give it for that direction. When Okinawa's flights leave is a planning rule beside it, not on the edge (`engine/timed-rides.ts`): some go once a day, and a day planned as if they went at any hour can't be done. The card calls it the flight time, not time in the air.
3. **The router adds the airport time before it ranks routes**, so the choice of route and the day's timing both include it: **60 minutes before departure** (JAL's advice for a passenger with checked bags) and **20 minutes after arrival** for baggage reclaim. The ordinary change penalty isn't added on top at either end of a flight: the airport time replaces it. The card shows the parts: "1 h 35 min flight, plus about 1 h 20 min at the airports".
4. **One flight per journey.** The router never joins two flights at an airport: Bento has no connection times or through tickets, so a change of plane can't be offered as a plan. A test keeps it that way.
5. **The fare is a typical one, never exact, with one checked bag.** `fareJpy` holds a typical one-way economy fare on a full-service airline (ANA or JAL), bought a few weeks ahead, with its source; those fares include a checked bag, the same assumption the airport time makes. A ride with operator `air` is priced at that figure but marked `fareExact: false`, and so is its leg and the whole route (`fareKind: "estimate"`, shown "~¥"); it is not an unpriced ride. Tests cover a route of a flight alone and a route with trains priced both ways. The note says fares change with the date and the airline, and that low-cost airlines are often cheaper, though some of their fares charge separately for a checked bag. A route only a low-cost airline flies every day (New Chitose – Naha, Fukuoka – Ishigaki, December 2026) is still an edge, with no fare, so the ride and its journey are unpriced: leaving it out sent travellers half a day the wrong way by train.
6. **No rail pass covers a flight.** `air` is in no pass's operator list, so the pass check leaves the flight out of its sums, as it does any ride no pass covers; the flight's fare stays in the trip's total.
7. **Flight or train: two candidates.** Between two cities with an airport route, Bento searches twice between the same hubs: the best route with exactly one flight (`requireFlight`) and the best with no flight (`avoidModes`). The two are separate searches, so the train is never lost to the 20-minute fewer-changes window and the flight is never hidden by a train that wins the ordinary search. The faster of the two is the default; to pick it, the flying search is capped at the ground journey's minutes plus the 20-minute window (`maxMinutes`), since a slower flight can't be the default. The chooser on the travel card, which shows both, looks for a flight up to an hour slower than the ground way (built 25 December 2026; [day view](../10-product/day-view.md#travel-days)). The time-or-cost choice (#207) compares them only when both totals are complete, every ground ride included (the trains to the airports, the airport buses); when either has a ride Bento can't price, it says nothing about cost, and the traveller can still pick the train. Tests: the flight is found when the ordinary search picks the train; the train is kept when it is more than 20 minutes slower; the train stays selectable when a fare is missing.
8. **Bento never books or sells a flight.** The traveller adds their own booking to the vault, which already has a flight type ([D13](d13-booking-types.md)).
9. **Car travel:** Bento plans with public transport only. A city where most visitors drive (Okinawa outside Naha, eastern Hokkaido) says so on its city page, and a place that only a car reaches is left out.

The database's check on `station_edges.mode` (`station_edges_mode_check`) allows only rail, walk, ferry and bus, so one migration widens it to `flight`. It changes nothing else.

## Alternatives considered

- **Flight time plus airport time in `minutes`:** no engine change, but the card would claim the plane takes two and a half hours. Rejected: it misleads.
- **Airport time added only on the card:** the route and the day's timing would be planned an hour and a half too short. Rejected.
- **No fare for a flight (unpriced):** honest, but every journey with a flight would then have no cost to compare, so the time-or-cost choice could never say the train is much cheaper (the traveller could still pick it). Rejected: a typical fare gives the comparison something true to say.
- **A fare by distance band:** fewer numbers to source, but flight fares don't follow distance closely. Rejected; a sourced typical fare per route is better.
- **Leave Hokkaido and Okinawa to the traveller's own bookings:** no route, no travel-day timing, no cost. Rejected by the owner's request.

## Consequences

- Bento Man's tool results gain flight legs, so a live evaluation, compared with the current live prompt, is needed before the first flight reaches travellers (owner's OK first). Its thirteen scenarios are written (`fact-flight-fare`, `fact-flight-times-unknown`, `fact-island-last-boat`, `days-flight-arrival`, `days-set-out-early`, `days-cannot-arrive`, `days-picked-train`, `fact-flight-no-fare`, `fact-flight-or-train`, `fact-picked-train`, `change-pin-cannot-arrive`, `pass-flight-not-covered`, `route-with-flight`); not run yet. Bento Man is told which way the traveller picked, and hears both ways' figures (`route_between`, bento-man.md).
- Hokkaido's southern cities can be reached by train as well (the Hokkaido Shinkansen from Aomori), so a train-only traveller is not stuck.
- Typical fares go stale faster than train fares. They are re-checked with the rest of the seed ([curation](../50-operations/curation.md)), and every flight note says prices vary.
- No departure times: the engine still has none, so it can't say the last flight has left. The note names the usual first and last departures where they matter.
- One migration (the `mode` check) has to reach the live database before the first flight is loaded.
