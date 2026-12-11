---
type: overview
status: draft
last_reviewed: 2026-12-10
---

# Open questions

Where the original spec, the notes and the code disagree, or where something planned isn't built. Each needs a decision from the owner; until then, **the code is what travellers get**. Decided items move to [decisions](../70-decisions/README.md).

## Spec vs code

| # | Question | Spec says | Code does | Where |
|---|---|---|---|---|
| Q1 | Who owns the preference profile? | One profile per **trip** (D9) | `user_preferences` is keyed by the **account** | Decided 6 Dec 2026: the account, as the code has it ([one travel profile per account](../70-decisions/2026-12-profile-per-account.md)) |
| Q2 | Transit data source | GTFS-JP and ODPT feeds | Hand-built seeds; ODPT can't be used from a public repo | [transit](../30-software/transit.md) |
| Q3 | Which model runs Bento Man | Opus 5 first (D8) | Code default Anthropic; production set to Gemini | [D8](../70-decisions/d08-own-the-reasoning.md) |
| Q4 | UI kit | Tailwind and shadcn/ui | Tailwind with Bento's own components | [architecture](../30-software/architecture.md) |
| Q5 | Coverage thresholds | deep 40+, outline 10–20 | deep 25, outline 8 | [coverage](../10-product/coverage.md) (decided: the code wins, manifest C6) |

## Planned but not built

| # | What | From | Note |
|---|---|---|---|
| Q6 | An offline "today" view | Spec §03 (step 7), §13 (P8) | The plan can be printed or saved as a PDF, and shared; no offline view in the app |
| Q7 | Logistics verdicts: JR Pass break-even, cash | Spec §03 (step 5), §12 | Answered: the pass check and its price table are in the engine ([rail passes and cash](../60-direction/rail-passes-and-cash.md)); the trip page's "Passes and money" card shows the verdicts and each day's totals ([rail passes and money](../10-product/rail-passes.md)); Bento Man answers pass and cash questions from the same result with `check_rail_passes` ([Bento Man](../30-software/bento-man.md)). The prompt rule and tool wait on a live eval before release; the print and shared sheets don't carry the card yet |
| Q8 | Luggage rules: reserved seats for big cases, forwarding | Spec §12 | Answered: dismissible cards on the Bookings page, one at most for each change of city, and a public how-to page ([luggage](../10-product/luggage.md); design: [luggage](../60-direction/luggage.md)). Released 11 December 2026 |
| Q9 | Arrival checklist (IC card), peak-week date check, Kyoto transit preference | Spec §12 | Partly answered: the peak-week check ([busy seasons](../10-product/busy-seasons.md)) and the [arrival checklist](../10-product/arrival-checklist.md) are built; Kyoto transit isn't. A [Japan tips](../60-direction/japan-tips.md) page is a future plan |
| Q10 | Re-verify queue ordered by usage | Spec §10 | Not confirmed in the code |

## Known gaps found while documenting

| # | Gap | Note |
|---|---|---|
| Q11 | Fixed in code: "Make a new link" is one database step now (`renew_trip_share`, 0030), so a failure in the database leaves the old link working | [trip sharing](../10-product/trip-sharing.md); closed once 0030 runs on the live database before the code is deployed |
| Q12 | Outline cities get full day plans, though the spec meant suggestions only | Decided: keep planning them, and label each planned day "Planned from the main sights here. There may be more worth adding." on the proposal card, the day box and the downloaded sheet, and in the tool result Bento Man reads ([coverage](../10-product/coverage.md)). The companions' shared sheet carries it too (Q16) |
| Q13 | Mostly addressed: an older proposal no longer overwrites a day edited by hand since, including one that also moves the dates (0041); only proposals stored before 0031 still can | [proposals and diffs](../10-product/proposals-and-diffs.md): 0031 compares each day's saved base under the hand-edit lock; `apply_proposal` returns `stale_day`, closes the card and applies nothing. 0041 checks a date proposal's days on their dates before the shift, before anything moves. Proposals stored before 0031 are unchecked; none was still open live on 2 Dec 2026. Run on PGlite, single connection: true concurrency not exercised. |
| Q14 | Answered: the Bento Man evaluation's model calls are held against the monthly cap for everyone together and recorded in `api_usage` as kind `eval`, like the drafting script's | [costs](../40-non-functional/costs.md) (C5) |
| Q15 | Platforms aren't part of train legs yet | [transit](../30-software/transit.md) |
| Q16 | Answered: on the companions' shared sheet, a day trip to a city off the route has the city's name and, for an outline city, the main-sights line (0040) | [coverage](../10-product/coverage.md): `shared_trip()` returns each day's own city name and coverage, as the trip page reads them |
| Q17 | Partly answered: the companions' shared sheet says what's off about a stop when it rests on the place itself (0039) | [trip sharing](../10-product/trip-sharing.md): closed that day, closing or dark during the visit, before its evening, a clash, a ticket not held. `shared_trip()` returns the place facts and each booking's place, never the traveller's excludes or mobility needs, so lines that rest on those are not shown to companions; nor is the day's end, which needs a travel day's move |

## From the spec's own "still open" list

| # | Question | State |
|---|---|---|
| O1 | Evaluation set design | Built: about 30 scenarios ([Bento Man (software)](../30-software/bento-man.md)). The "Sonnet 5 holds" test (D8) hasn't been run |
| O2 | Monetisation | Tracked in the private vault |
| O3 | Scoring weights | Still the seed values ([engine](../30-software/engine.md)) |
