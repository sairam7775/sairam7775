---
type: design
status: accepted
code:
  - bento/src/lib/engine/filter.ts
  - bento/src/lib/vault/gaps.ts
  - bento/src/lib/vault/luggage.ts
  - bento/src/lib/engine/passes.ts
  - bento/src/lib/transit/passes.ts
last_reviewed: 2026-12-10
---

# Japan rules the engine must encode

These are the things first-timers reliably get wrong. The spec's intent: each one is a rule in the scheduler or a check in the gap detector, not advice buried in prose nobody reads.

**Status** says what the code does today. "Not built" items are also listed in [open questions](../00-start/open-questions.md).

| Rule | Why it bites | Where it should live | Status |
|---|---|---|---|
| Many museums close on Mondays (or Tuesday after a Monday holiday) | A Monday built without this is locked doors | Hard filter, scheduler step 2 | **Built:** places carry closed weekdays; the engine's Monday test stays green |
| Some tickets sell out weeks ahead (Ghibli Museum, teamLab, Shibuya Sky sunset slots, sumo, kaiseki counters) | The traveller finds out too late | Booking lead times per place, and a countdown | **Built in part:** places can require a booking, the planner won't plan them without one, and the gap detector marks closing booking windows ([booking vault](../10-product/booking-vault.md)) |
| A JR Pass rarely pays off | After the October 2023 price rise, the 7-day pass rarely beats single tickets, and it excludes the Nozomi | A break-even check on the traveller's own legs | **Built in part:** `checkPasses` (`engine/passes.ts`) compares the trip's JR rides with the national pass and two regional passes, each price read on its official page (`transit/passes.ts`; the Miyajima ferry counts ¥200, since its ¥100 visitor tax is paid with a pass too); shown on the trip page's "Passes and money" card ([rail passes and money](../10-product/rail-passes.md)), not to Bento Man yet. Design: [rail passes and cash](../60-direction/rail-passes-and-cash.md) |
| Oversized luggage needs a reserved seat | Bags over 160 cm (total) need a reserved seat with luggage space on the Tokaido, Sanyo and Kyushu Shinkansen | A card on each change of city (the case size is never asked) | **Built:** a dismissible card on the Bookings page when the move rides one of these Shinkansen, or "check" when the trains aren't known ([luggage](../10-product/luggage.md)). City changes are still costed at two hours, partly for luggage |
| Luggage forwarding exists | Hotel-to-hotel forwarding is cheap and usually next-day; most visitors don't know | Offered on every city change | **Built:** the same card gives the last day to send a bag ahead, after a stay of two nights or more ([luggage](../10-product/luggage.md)) |
| IC card, not paper tickets | Suica and Pasmo work almost everywhere | The [arrival checklist](../10-product/arrival-checklist.md) | On the trip page, and mentioned in train legs |
| Cash still matters | Small restaurants, shrine offerings, rural buses and stalls are cash-only | A cash line in the budget | **Built in part:** the trip page's "Passes and money" card gives each day's planned entries and local fares (`tripRides`) with fixed cash advice; it never names a place as cash-only ([rail passes and money](../10-product/rail-passes.md)) |
| Peak weeks are a different country | Golden Week, Obon and New Year: full hotels, booked trains, higher prices | A date check before planning | **Built:** a note under the dates on every trip form, and a dismissible card on the trip page ([busy seasons](../10-product/busy-seasons.md)) |
| Kyoto buses are a trap | Tourist buses are slow and full; subway and walking usually win | A per-city transit preference | Not built |

Figures in "why it bites" are from the original spec (2026) and aren't maintained here; any figure shown to a traveller must come from the engine, never from this note.

Source: spec §12.
