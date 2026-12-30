---
type: design
status: accepted
code:
  - bento/supabase/migrations/
  - bento/supabase/race-tests/
last_reviewed: 2026-12-30
---

# Data model rules

The tables are listed in [architecture](architecture.md); the exact schema is in the migrations, which win over this note.

## Rules

- **Costs are stored in yen** (places, the engine's sums, budgets). Conversion happens on read, so a stale rate can never be baked into stored data (decision [D12](../70-decisions/d12-currency.md)). **Exception: booking costs** keep the amount and currency the traveller entered (`cost_amount`, `cost_currency`); `cost_jpy` is set only when the currency is yen, and other currencies are converted on read (`bento/src/lib/vault/money.ts`).
- **The budget lives on `trip_cities`, not `trips`.** A ryokan night in Hakone mustn't make the Tokyo days score as overspending.
- **Every user table has row-level security.** If a query seems to need the service-role client to get past a policy, the policy is wrong ([security](../40-non-functional/security.md)).
- **Every user table cascades** from `auth.users` or from `trips` when an account is deleted. A new user table needs `on delete cascade` too. The exception is `api_usage`, which is unlinked and kept, because the spending cap sums it ([privacy](../40-non-functional/privacy.md)).
- **Changes that must happen together are one database function:** accepting a proposal (`apply_proposal`), changing dates (`update_trip_dates`), and both at once (`apply_proposal_with_dates`). Never add a second write after them from TypeScript.
- **Database limits** (migration 0029):
  - row caps per parent: 100 trips per account, and per trip 20 cities, 400 days, 300 bookings and 500 gap dismissals; 60 stops a day;
  - 90 nights a city, a year a trip;
  - a write allowance of 1 MB a statement and 10 MB in any 24 hours per account.

  A new user table gets the allowance triggers, and a cap if a page reads all its rows.
- **A stop is a Bento place or a name, never both** (0036). `itinerary_items.place_id` is null for a stop the traveller typed that Bento doesn't know; `custom_name` holds its name (1–80 characters, trimmed, no control characters) and `duration_min` the length they gave (required, 5–720). Every stop must be one or the other (a NOT VALID check, so rows from before are left alone until it is validated). In the app such a stop's key is `custom:` plus its simplified name (`bento-man/custom-stop.ts`), so one name is one stop a day. `replace_day_items` writes it, `shared_trip()` returns it and `trip_reviews_plan` names it. `day_base(trip, date)` is the day as a proposal's base records it, with a free-text stop's name as `customName` (only on such a stop, so bases stored before 0036 still match); `apply_proposal` compares against it, and `dayBase` (diff.ts) builds the same in the same order. An edit worked out from the day as read ("Add a place") writes through `replace_day_items_checked`, which refuses under the trip lock if the day changed since (`'stale_day'`, nothing written). 0036 goes live before the code that reads `custom_name` or calls the checked write. Run on PGlite (`tools/pg/custom-stops.mjs` in the owner's workspace) on one connection; two requests at once are not exercised.
- **Two days' plans swap in one call** (0037, `swap_day_plans(trip, days)`). Security invoker, so RLS applies; granted to authenticated and service_role only. It takes the trip lock, refuses a date outside the trip's dates or anything but two different days, checks each day against what the swap was worked out from (its `day_base` and its saved city, null when nothing is saved) and returns `'stale_day'` with nothing written if either changed, then writes both through `replace_day_items`. No new column: a booking whose stop moved to another date is worked out on read (`vault/gaps.ts`). Run on PGlite (`tools/pg/swap-days.mjs` in the owner's workspace) on one connection; two requests at once are not exercised. 0037 goes live before the code that calls it (without it a swap fails and changes nothing).
- **A checked hand edit checks the day's city too** (0038). A new six-argument `replace_day_items_checked(trip, date, city, items, base, was_city)`: under the trip lock the day must still match `base` (its `day_base`) and still be saved in `was_city` (`''` when nothing is saved for it, as `swap_day_plans` takes it), else `'stale_day'` and nothing written. Every stop edit in the day box (reorder, up, down, pin, remove) and "Add a place" write through it; a stop edit is also refused when the day isn't the one the page showed (`daySeen`). 0036's five-argument function is left as it was, so code from before keeps working; `was_city` has no default, so a five-argument call never matches both. Security invoker; granted to authenticated and service_role only. 0038 goes live before the code that calls it (without it every checked write fails and writes nothing). Run on PGlite (`tools/pg/checked-day-city.mjs` in the owner's workspace) on one connection; two requests at once are not exercised.
- **The shared sheet's place facts** (0039). `shared_trip()` is 0036's plus, for the plan's own places, what a stop's warnings are worked out from (closed days, ticket rule, conflicts, evening-only, durations, verification, a hike's position), and each booking's `place_id` when that place is in the plan (`'-'` for one that isn't). Same signature, security and grants. Either release order: code without facts says nothing, older code ignores them. Run on PGlite (`tools/pg/shared-facts.mjs` in the owner's workspace) with stub tables and no PostGIS.
- **The shared sheet's day cities** (0040). `shared_trip()` is 0039's plus each day's own city name and coverage (`city_name`, `city_tier`; null when the day has no known city), so a day trip off the route is named and labelled. Same signature, security and grants, and either release order. Checked by the same PGlite script.
- **The traveller's picks between the fastest and the cheaper way** (0044). `trips.ride_picks` lists them as `from-city>to-city=cheaper` or `=fastest`, one way only; a journey with no pick goes [Bento's own way](transit.md). At most 60, each element one pick (checked); the app drops the oldest past that. One column and its check, no function: the app updates the column alone, filtered on the picks it read, so a pick made meanwhile in another tab matches no row and nothing is written. A pick moves no saved time; re-timing the day is its own write, through `replace_day_items_checked` (0038). **Release order: the migration before the code**, which reads the column with the trip: without it no trip page opens. Older code ignores it. `shared_trip()` doesn't send it. Run on PGlite (`tools/pg/ride-picks.mjs` in the owner's workspace).
- **Booking times are wall-clock times at the place, stored as if UTC**; every reader formats in UTC. An unknown time is stored with a flag and shown as a date alone.
- Seed data (places, trains) comes from TypeScript sources; the SQL is generated, never edited by hand ([place data](place-data.md), [transit](transit.md)). The place seed refreshes drafts only, so a new place fact that verified rows need too is set by id in its migration, with the seeds' values (0032, `closed_yearly`).
- **A new column on `places` that travellers read goes into `places_public`** by recreating the view with the column appended, followed by the view's `revoke insert, update, delete …` again (0026, 0032). Traveller code reads it by name, not `select("*")`: add the column to `PLACE_COLUMNS` (`bento/src/lib/engine/load.ts`) along with `rowToPlace`; `place-columns.test.ts` keeps the two equal. A named column the database doesn't have fails the whole request, so the column's migration goes live before the code that names it (the list needs 0032, 0033 and 0035). Bento Man's preferences read is the same (`PREF_COLUMNS`, `bento-man/prefs-row.ts`).
- **Index what a query or a cascade looks up, not every foreign key** (0034). Deleting a day sets `bookings.covers_day_id` to null, so it has an index; the project-wide spend sum reads `api_usage` by `created_at` alone, so that has one too. Foreign keys to reference tables that are only deleted by hand (cities, places, stations) and columns always read through their trip or day stay unindexed.

## Two writes at once

The database functions take the trip row's lock (`for update`), so writes to one trip queue. What they check once they get it is tested on a real Postgres by the race bench, `bento/supabase/race-tests/` (`npm run test:races` in `bento/`, and its own job in CI):

- It starts a throwaway Postgres 17 from npm (`embedded-postgres`, a dev dependency; no install, no Docker), applies a small stand-in for what Supabase provides (the API roles and their default grants, `auth.users`, `auth.uid()`, storage's tables, and PostGIS, kept as text), then every migration in order, unchanged.
- A test opens two connections as the same traveller (two tabs) through the role and claims PostgREST uses, so RLS applies. One write holds the trip lock while the other is sent and seen waiting on it, then the first commits. Each race runs 20 times on a fresh trip, with requests built as `store.supabase.ts` builds them.
- Three races are open and asserted as **known faults**, so CI stays green until they are fixed, when each test is flipped to expect none:
  - accepting a route-only proposal made before a stop was added deletes that stop (the route's day clean-up has no base to compare);
  - a stop added while the trip's dates move is saved on a date outside the trip;
  - a stop added while a route is accepted is saved under the city the old route gave that date.
- The bench also checks that every save function `store.supabase.ts` calls exists, with the argument names it sends, once the repo's migrations have run. A migration must be live before the code that calls a new function; this catches code that names a function no migration makes.
- It takes about two seconds on a laptop. The stand-in isn't Supabase: PostgREST, Supabase Auth and PostGIS itself are not exercised.

Agent rules: [bento/CLAUDE.md](../../../bento/CLAUDE.md), "Invariants".
