---
type: overview
status: draft
last_reviewed: 2026-11-13
---

# Open questions

Where the original spec, the notes and the code disagree, or where something planned isn't built. Each needs a decision from the owner; until then, **the code is what travellers get**. Decided items move to [decisions](../70-decisions/README.md).

## Spec vs code

| # | Question | Spec says | Code does | Where |
|---|---|---|---|---|
| Q1 | Who owns the preference profile? | One profile per **trip** (D9) | `user_preferences` is keyed by the **account** | [D9](../70-decisions/d09-party-model.md) |
| Q2 | Transit data source | GTFS-JP and ODPT feeds | Hand-built seeds; ODPT can't be used from a public repo | [transit](../30-software/transit.md) |
| Q3 | Which model runs Bento Man | Opus 5 first (D8) | Code default Anthropic; production set to Gemini | [D8](../70-decisions/d08-own-the-reasoning.md) |
| Q4 | UI kit | Tailwind and shadcn/ui | Tailwind with Bento's own components | [architecture](../30-software/architecture.md) |
| Q5 | Coverage thresholds | deep 40+, outline 10–20 | deep 25, outline 8 | [coverage](../10-product/coverage.md) (decided: the code wins, manifest C6) |

## Planned but not built

| # | What | From | Note |
|---|---|---|---|
| Q6 | An offline "today" view | Spec §03 (step 7), §13 (P8) | The plan can be printed or saved as a PDF, and shared; no offline view in the app |
| Q7 | Logistics verdicts: JR Pass break-even, cash | Spec §03 (step 5), §12 | Not built |
| Q8 | Luggage rules: reserved seats for big cases, forwarding | Spec §12 | Not built |
| Q9 | Arrival checklist (IC card), peak-week date check, Kyoto transit preference | Spec §12 | Not built |
| Q10 | Re-verify queue ordered by usage | Spec §10 | Not confirmed in the code |

## Known gaps found while documenting

| # | Gap | Note |
|---|---|---|
| Q11 | Fixed in code: "Make a new link" is one database step now (`renew_trip_share`, 0030), so a failure in the database leaves the old link working | [trip sharing](../10-product/trip-sharing.md); closed once 0030 runs on the live database before the code is deployed |
| Q12 | Outline cities get full day plans, though the spec meant suggestions only | Decided: keep planning them, and label each planned day "Planned from the main sights here. There may be more worth adding." on the proposal card, the day box and the downloaded sheet, and in the tool result Bento Man reads ([coverage](../10-product/coverage.md)). The companions' shared sheet labels only days in a city on the route, not yet a day trip off it (Q16) |
| Q13 | Partly addressed: an older day proposal no longer overwrites a day edited by hand since; date proposals that also carry days still can | [proposals and diffs](../10-product/proposals-and-diffs.md): 0031 compares each day's saved base under the hand-edit lock; `apply_proposal` returns `stale_day`, closes the card and applies nothing. Proposals stored before 0031 and date proposals with days are unchecked (those need each day's original date). Run on PGlite, single connection: true concurrency not exercised. |
| Q14 | The Bento Man evaluation's model costs aren't counted against the caps | [costs](../40-non-functional/costs.md) |
| Q15 | Platforms aren't part of train legs yet | [transit](../30-software/transit.md) |
| Q16 | On the companions' shared sheet, a day trip to a city off the route shows the city's id instead of its name, and no main-sights line | [coverage](../10-product/coverage.md): `shared_trip()` returns coverage only for the route's cities. The fix is a reviewed migration so it also returns each day's city name and coverage level, then `shared-plan.ts` fills `DayRow.city` and the test pinning today's behaviour changes |
| Q17 | The companions' shared sheet doesn't say what's off about a stop (closed that day, past closing, a ticket not held, past the day's end), though the day box and the download do | [trip sharing](../10-product/trip-sharing.md): `savedDayProblems` needs facts `shared_trip()` doesn't return: each place's closed weekdays, dates and yearly closures, many-closed weekdays, ticket rule (and lead days), conflicts, category and position (a hike's daylight), evening-only and best window, durations and verification, the day's city coverage, each booking's place, a travel day's move, and the traveller's excludes and mobility needs. Only the free-text "not checked" line can be shown now (it is). The fix is a reviewed migration, with the owner's OK, that returns each stop's worked-out lines (computed for the owner) rather than the raw facts and the owner's limits; then `shared-plan.ts` passes them on and the test pinning today's behaviour changes |

## From the spec's own "still open" list

| # | Question | State |
|---|---|---|
| O1 | Evaluation set design | Built: about 30 scenarios ([Bento Man (software)](../30-software/bento-man.md)). The "Sonnet 5 holds" test (D8) hasn't been run |
| O2 | Monetisation | Tracked in the private vault |
| O3 | Scoring weights | Still the seed values ([engine](../30-software/engine.md)) |
