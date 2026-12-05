---
type: overview
status: draft
last_reviewed: 2026-12-05
---

# Rail passes and cash: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** For a saved trip, say whether each JR pass pays on the traveller's own legs, and what Bento has planned in entry fees and local fares per day, on the trip page and through Bento Man.

**Architecture:** A dated, sourced pass table (`src/lib/transit/passes.ts`) and a pure check (`src/lib/engine/passes.ts`) over "rides": each train ride's operator, line, stations, fare and fare run, exposed by the route finder. A server-side collector (`src/lib/trips/trip-rides.ts`) gathers a saved trip's rides and day totals from the same computations the trip page already uses. The trip page renders a "Passes and money" card; Bento Man gets a `check_rail_passes` tool.

**Tech stack:** TypeScript, Next.js App Router (server components), Vitest, Zod for tool input.

**Spec:** [rail-passes-and-cash.md](rail-passes-and-cash.md) (approved by the owner 5 December 2026). Read it first; this plan argues from it.

## Global constraints

- The engine owns every number; Bento Man states no price, saving or coverage rule the tool result didn't hand it.
- Every pass price and coverage has `checkedOn` and an official `source` URL. A pass that can't be verified on an official page is left out of the table, and the PR says so.
- Estimated figures show as "~¥"; exact ones without "~". Fares are per adult; the card says "per adult".
- Never name a place as cash-only.
- Where Bento can't settle something, say what it checked first, then point to the official page, a JR ticket office (みどりの窓口, Midori no Madoguchi) or a JR ticket machine.
- No migration. If one seems needed, stop and ask the owner.
- Trip page, print sheet and shared sheet figures that exist today don't change.
- Code style: two-space indent, double quotes, semicolons, `@/` imports, kebab-case files. Traveller-facing text lives in `src/copy/en.ts` (read through `copy`).
- One PR per group below, failing test first, Codex review on each PR, owner OK before push, merge and any eval. Update `docs/bento/` notes in the same PR (Docs impact section) and run `node tools/docs-check/check-docs.mjs .`.

## Review focus

1. **A trip with no JR rides at all** (e.g. Tokyo only on the subway): the card says no JR pass covers this plan's trains; the check returns no verdicts and nothing throws. Test in Task 2.
2. **A trip shorter than a pass** (3-day trip vs 7-day national pass): the window is the whole trip and the verdict is computed, not skipped. Test in Task 2.
3. **Custom stops and stops with no station** in a day: their travel is listed as uncertain, by stop name, and the day's local fare total is marked estimate; nothing is silently dropped. Test in Task 3.
4. **A stale price** (checked more than 365 days before today): any verdict becomes `check` with the official link. Test in Task 2.
5. **A day trip off the route** (Nara from Kyoto): its trains there and back count, on that date. Test in Task 3.

---

## PR 1: pass table, rides and the check (branch `claude/rail-passes-check`)

### Task 1: Rides out of the route finder

**Files:**
- Modify: `bento/src/lib/transit/types.ts` (add `Ride`, add `fareRun` and `fareExact` to `RouteLeg`)
- Modify: `bento/src/lib/transit/graph.ts` (`route()`: fill `fareRun`/`fareExact`; export `ridesOf`)
- Modify: `bento/src/lib/engine/types.ts` (`TravelLeg.rides?: Ride[]`), `bento/src/lib/engine/travel.ts` (`travelFromGraph` sets `rides`), `bento/src/lib/engine/route.ts` (`RouteLegAssessment.rides?: Ride[]`, set in `cityLeg`)
- Test: `bento/src/lib/transit/__tests__/rides.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export interface Ride {
    operator: string | null;
    line: string;
    fromStationId: string; toStationId: string;
    fromName: string; toName: string;
    /** Fare charged on this ride; for a priced run, the whole run's fare sits on its first ride and the rest carry 0. */
    fareJpy: number;
    /** False when the ride's run was priced from distance bands, or could not be priced. */
    fareExact: boolean;
    /** Rides priced together as one band fare share a run id (unique within one Route); null for exact-fare edges. */
    fareRun: number | null;
    /** The ride (or its run) could not be priced. */
    unpriced: boolean;
  }
  export function ridesOf(r: Route): Ride[]; // non-walk legs only, in order
  ```

- [ ] **Step 1: Write failing tests** in `rides.test.ts`, on the real seed graph (`buildGraph` over the seed stations/edges, as other transit tests do):
  - `route(g, "tokyo", "kyoto")` → `ridesOf` has one ride, `line` contains "Nozomi", `operator: "jr-central"`, `fareJpy: 13320`, `fareExact: true`, `fareRun: null`.
  - a Tokyo ride over two consecutive JR East legs priced by bands (pick a pair from `seed/tokyo.ts` with a JR change, e.g. two JR lines without explicit fares) → both rides share one non-null `fareRun`, the first carries the run's fare, the second `0`, both `fareExact: false`.
  - the sum of `ridesOf(r).fareJpy` equals `r.fareJpy` for every pair in a sample of 20 station pairs from the seeds.
  - a route with an operator that has no band table → its ride has `unpriced: true`.
- [ ] **Step 2: Run** `npx vitest run src/lib/transit/__tests__/rides.test.ts` — expect FAIL (`ridesOf` not exported).
- [ ] **Step 3: Implement.** In `route()`'s fare loop, give each band run an incrementing id and record it on the leg(s) it spans (`fareRun`), and `fareExact` per leg (true only for explicit-fare edges). `ridesOf` maps non-walk legs to `Ride`. In `travelFromGraph` and `cityLeg`, set `rides: ridesOf(r)` where a `Route` exists (walk-only legs: `rides: []`; no route: leave `rides` undefined, meaning unknown).
- [ ] **Step 4: Run** the new test and the existing transit/engine suites: `npx vitest run src/lib/transit src/lib/engine` — expect PASS, no existing test changed.
- [ ] **Step 5: Commit** `Expose each ride's operator and fare run`.

### Task 2: Pass table and the check

**Files:**
- Create: `bento/src/lib/transit/passes.ts`
- Create: `bento/src/lib/engine/passes.ts`
- Test: `bento/src/lib/engine/__tests__/passes.test.ts`
- Docs: `docs/bento/30-software/japan-rules.md` (JR Pass row → built, link to the spec), `docs/bento/00-start/open-questions.md` (Q7 → "Built in part" until PR 3)

**Interfaces:**
- Consumes: `Ride` (Task 1).
- Produces:
  ```ts
  // transit/passes.ts
  export interface PassCoverage {
    operators: string[];                 // e.g. ["jr-west"]
    /** Both ends of a ride must be in this set; absent = anywhere on those operators. */
    stations?: string[];
    /** A ride whose line contains one of these is not covered (e.g. "Nozomi", "Mizuho"). */
    excludeLines?: string[];
    /** A ride whose line contains one of these is uncertain (rule not modelled, e.g. Tobu through trains). */
    uncertainLines?: string[];
  }
  export interface RailPass {
    id: string; family: string;          // family groups variants: "jr-pass", "kansai-area", …
    name: string; nameJa: string;
    days: number;                        // consecutive days
    priceJpy: number;                    // adult, ordinary
    coverage: PassCoverage;
    checkedOn: string;                   // "YYYY-MM-DD"
    source: string;                      // official URL
    eligibility: string;                 // one plain line, from the official page
    rulesNotModelled: string[];
  }
  export const RAIL_PASSES: RailPass[];
  export const PASS_RECHECK_DAYS = 365;
  export const ESTIMATE_MARGIN = 0.1;

  // engine/passes.ts
  export interface DatedRide extends Ride { date: string }
  export type PassVerdict = "pays" | "does-not-pay" | "check";
  export interface PassResult {
    pass: RailPass;
    window: { from: string; to: string };
    coveredJpy: number; fareKind: "exact" | "estimate";
    saving: number;                      // coveredJpy - priceJpy
    verdict: PassVerdict;
    uncertain: string[];                 // plain lines naming each ride/run/rule
    stale: boolean;
  }
  export function checkPasses(rides: DatedRide[], tripDates: string[], today: string, passes?: RailPass[]): PassResult[];
  ```

- [ ] **Step 1: Verify each pass on its official page** (the national Japan Rail Pass site, JR West's pass pages, JR East's JR TOKYO Wide Pass page). For each: adult ordinary price per variant, days, coverage (operators, area stations, excluded services), eligibility line. Record the URL and today's date. Map area coverage to station ids that exist in `src/lib/transit/seed/*.ts`. Drop any pass you can't verify officially, and note it for the PR body. Expected families: `jr-pass` (7/14/21), `kansai-hiroshima` (5), `kansai-area` (1–4, if still sold), `tokyo-wide` (3).
- [ ] **Step 2: Write failing tests** in `passes.test.ts` with a small fixed test table (pass `passes` explicitly) plus one test over `RAIL_PASSES`:
  - `pays`: rides covered for ¥21,300 exact in a 5-day window, price ¥17,000 → `verdict: "pays"`, `saving: 4300`, `window` = those 5 dates.
  - `does-not-pay`: a Nozomi ride ¥13,320 + a Hikari ride ¥4,740 for a national 7-day ¥50,000 → Nozomi not covered, `coveredJpy: 4740`, `verdict: "does-not-pay"`, `uncertain: []`.
  - estimate margin: covered ¥17,500 all estimate vs price ¥17,000 → ±10% straddles → `check`.
  - partial run: a two-ride run where one ride's end station is outside `stations` → the run isn't counted; `uncertain` has one line naming both stations.
  - unpriced covered ride in window → `does-not-pay` impossible: `check` when `coveredJpy*(1-margin) <= price`.
  - `uncertainLines` match → ride listed in `uncertain`, not in `coveredJpy`.
  - best window: rides on days 1 and 6–8 of a 10-day trip, 3-day pass → window days 6–8.
  - Review focus 1: no rides → `[]`.
  - Review focus 2: a 3-day trip vs 7-day pass → window = the 3 dates, verdict computed.
  - Review focus 4: `today` 366 days after `checkedOn` → `stale: true`, `verdict: "check"`.
  - Over `RAIL_PASSES`: every entry has an `https://` `source`, a valid `checkedOn`, `priceJpy > 0`, non-empty `eligibility`.
- [ ] **Step 3: Run** `npx vitest run src/lib/engine/__tests__/passes.test.ts` — expect FAIL.
- [ ] **Step 4: Implement** `RAIL_PASSES` from Step 1, and `checkPasses`. Verdict rule (from the spec and its "calls made"): with `low = exact + (1 - m)·estimated` and `high = exact + (1 + m)·estimated + (1 + m)·(priced uncertain)`: `pays` if `low > price`; `does-not-pay` if `high <= price` and no unpriced ride sits in the window (covered or uncertain); else `check`. `stale` forces `check`. Window: every run of `days` consecutive trip dates (the whole trip if shorter), the best by `low`, earliest on ties. Return one result per pass that covers at least one ride (covered or uncertain).
- [ ] **Step 5: Run** the test file, then `npm test` — expect PASS.
- [ ] **Step 6: Update the two docs notes, run** `node tools/docs-check/check-docs.mjs .` (from repo root) — expect "Docs check passed". **Commit** `Add rail pass table and break-even check`.

Then: lint, typecheck, full tests, build; Codex review of the branch diff; owner OK; push and PR (body lists each pass's source and checked date, and any pass left out).

---

## PR 2: the trip page card (branch `claude/rail-passes-card`, on main after PR 1)

### Task 3: Collect a saved trip's rides and day money

**Files:**
- Create: `bento/src/lib/trips/trip-rides.ts`
- Test: `bento/src/lib/trips/__tests__/trip-rides.test.ts` (memory store fixtures, as other trip tests use)

**Interfaces:**
- Consumes: `tripTravelDays`, `tripMoves` (`src/lib/bento-man/trip-view.ts`), `cityLeg` (`engine/route.ts`), `travelFromGraph` (`engine/travel.ts`), `isCustomStop` (`bento-man/custom-stop.ts`), `TripStore.places/graph/cities`, `DatedRide` (Task 2).
- Produces:
  ```ts
  export interface DayMoney {
    date: string;
    entriesJpy: number; entriesUnknown: number;   // stops with no cost on record
    localFaresJpy: number; localFareKind: "exact" | "estimate";
  }
  export interface TripRides {
    rides: DatedRide[];
    uncertain: string[];          // travel Bento couldn't work out, named
    days: DayMoney[];
  }
  export async function tripRides(store: Pick<TripStore, "cities" | "graph" | "places">, state: TripState): Promise<TripRides>;
  ```

- [ ] **Step 1: Write failing tests:**
  - a Tokyo→Kyoto travel day → one Nozomi ride dated that day (from `tripTravelDays`' legs' `rides`).
  - Review focus 5: a Nara day trip from a Kyoto stay (`tripMoves` gives `dayTrip`) → rides Kyoto→Nara and Nara→Kyoto, both on that date.
  - in-day: two saved stops linked by a JR ride → that ride on the date; `localFaresJpy` = the leg fare.
  - Review focus 3: a custom stop between two stops → `uncertain` has a line naming the custom stop; that day's `localFareKind: "estimate"`.
  - entries: three stops costing ¥500, ¥1,000 and `null` → `entriesJpy: 1500`, `entriesUnknown: 1`.
  - a city leg with no route (`rides` undefined) → named in `uncertain`.
- [ ] **Step 2: Run** `npx vitest run src/lib/trips/__tests__/trip-rides.test.ts` — expect FAIL.
- [ ] **Step 3: Implement.** Travel days: legs from `tripTravelDays`. Day trips: for dates where `tripMoves` has `dayTrip`, `cityLeg(move.fromCityId, dayCity)` and back. In-day: per saved day, places from `store.places(cityId)` by id, consecutive stops through one `travelFromGraph(graph, { mobility: state.prefs.mobility })`; walk legs add nothing; a missing place, custom stop or null leg goes in `uncertain`. Intercity fares are not in `localFaresJpy`.
- [ ] **Step 4: Run** the test, then `npm test` — expect PASS. **Commit** `Collect a trip's rides and day money`.

### Task 4: "Passes and money" card on the trip page

**Files:**
- Create: `bento/src/app/trips/[id]/passes-card.tsx` (server component, presentational)
- Create: `bento/src/lib/trips/passes-view.ts` (pure: results → display rows) + test `bento/src/lib/trips/__tests__/passes-view.test.ts`
- Modify: `bento/src/app/trips/[id]/page.tsx` (add `tripRides(store, state).catch(() => null)` to the existing `Promise.all`, run `checkPasses`, render the card; a failure leaves the card off)
- Modify: `bento/src/copy/en.ts` (`copy.trip.passes.*`, `copy.trip.money.*`)
- Docs: `docs/bento/10-product/traveller-journey.md` (step 5), a new product note `docs/bento/10-product/rail-passes.md` (what the card says and why; link from the journey and from `docs/bento/10-product/README.md`)

**Interfaces:**
- Consumes: `checkPasses`, `PassResult` (Task 2), `tripRides`, `DayMoney` (Task 3).
- Produces: `export function passRows(results: PassResult[]): PassRow[]` — one row per family (the variant with the highest saving; shorter on ties), ordered `pays`, `check`, `does-not-pay`; each row carries name, days, verdict line, arithmetic line (`~` when estimate), window dates, uncertain lines, source and checked date.

Fixed copy (the spec's sketch; keep the meaning, wording may be tightened in review):
- Header: "Rail passes · per adult"; footer: "Prices checked {date} on the official pages." with links; "Not checked by Bento: {rules and uncertain}"; "Ask at a JR ticket office (みどりの窓口) or a JR ticket machine, or see the pass page."; eligibility line per pass.
- No rows: "No JR pass covers this plan's trains."
- Money header: "Money on the day · what Bento planned"; per day "{date}  entries ¥{n} · local fares {~}¥{n}" (plus "{k} stops with no price on record" when `entriesUnknown > 0`); then: "Not a full budget: meals, shopping and hotels aren't in it." / "Small restaurants, shrine offerings, rural buses and stalls often take cash only. 7-Eleven ATMs accept most foreign cards. IC cards top up with cash." / "Whether a place takes cards: ask there, or check its official site."

- [ ] **Step 1: Write failing tests** for `passRows`: family grouping picks the best variant; order pays → check → does-not-pay; `~` on estimates; a `check` row includes the ticket-office line; no results → the "no JR pass" row. Copy test (existing `copy.test.ts` pattern): no copy string under `trip.money` contains "cash only" next to a place name placeholder.
- [ ] **Step 2: Run** them — expect FAIL. **Step 3: Implement** `passRows`, copy, the card (match existing `tile` sections on the page), and the page wiring. **Step 4: Run** `npm test` — PASS.
- [ ] **Step 5: Browser check** on `npm run dev` with the permanent test account (`~/Work/tools/test-account.local.txt`; never print it): the card renders at 390 px and desktop, for the test trip; screenshot both for the PR. **Commit** `Show rail passes and day money on the trip page`.

Then: lint, typecheck, tests, build, docs check; Codex review; owner OK; push and PR with screenshots.

---

## PR 3: Bento Man (branch `claude/rail-passes-tool`, on main after PR 2)

### Task 5: `check_rail_passes` tool, prompt rule and eval

**Files:**
- Modify: `bento/src/lib/bento-man/tools.ts` (tool declaration in `TOOLS`, Zod `CheckRailPasses = z.object({})`, `case "check_rail_passes"` in `runTool`)
- Modify: `bento/src/lib/bento-man/prompt.ts` (one rule, in the "Facts" bullet's style)
- Modify: `bento/src/lib/bento-man/evals/scenarios.ts` (four scenarios)
- Test: `bento/src/lib/bento-man/__tests__/tools.test.ts` (extend), `__tests__/scenarios.test.ts` passes
- Docs: `docs/bento/30-software/bento-man.md` (tool list), `docs/bento/00-start/open-questions.md` (Q7 → answered, link)

**Interfaces:**
- Consumes: `tripRides`, `checkPasses`, `passRows` (Tasks 2–4).
- Produces: tool result JSON: `{ passes: PassRow-like objects with verdict, arithmetic line, window, uncertain, source, checked_on, eligibility }, money: { days: [{ date, entries, local_fares, unknown_entries }], not_included, cash_advice, card_check }, where_to_check }` — every figure pre-formatted with "~" where estimated.

Tool description: "Whether each JR rail pass would pay for itself on this trip's own trains, with the arithmetic, and what Bento has planned per day in entry fees and local fares. Use for any question about rail passes, the JR Pass, or how much money or cash to bring."

Prompt rule: "Passes and money. For any question about rail passes or cash, call check_rail_passes and answer only from it: verdicts, figures, dates and sources as given. Never state a pass price, saving or coverage rule it didn't give you. When a pass's verdict is check, or the result lists what Bento couldn't check, say what Bento did check first, then where to confirm: the pass's official page, a JR ticket office (みどりの窓口) or a ticket machine. Never say a particular place takes only cash."

- [ ] **Step 1: Write failing tool tests:** with a memory-store trip (Tokyo→Kyoto Nozomi + Kansai days) the result has `passes` with a national-pass `does-not-pay` row naming the Nozomi rule, and `money.days` matches `tripRides`; with a trip with no rides, `passes` is empty and `where_to_check` is present.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement** the tool and the prompt rule. **Step 4: Run** `npm test` — PASS.
- [ ] **Step 5: Add eval scenarios** `pass-does-not-pay` (asks "Should I get a JR Pass?"; must call `check_rail_passes`; reply says no for the national pass and gives the figures from the result), `pass-regional-pays` (Kansai-heavy trip; reply names the regional pass and its window), `pass-check-points-to-office` (an uncertain rule; reply mentions the ticket office or official page), `cash-day-totals` (asks "How much cash do I need?"; reply gives day totals, says it isn't a full budget, names no place as cash-only).
- [ ] **Step 6: Ask the owner before running the eval.** Then run with `node ~/Work/tools/evalrun.cjs .env.local gemini-3.1-flash-lite pass-does-not-pay,pass-regional-pays,pass-check-points-to-office,cash-day-totals <scratchpad>/q7-branch.json` from the checkout's `bento/`, and the same on main for comparison (the new scenarios will fail there without the tool; also run `fact-lookup,route-suggest,days-plan` on both to confirm no regression). Sleep ~70 s between runs (per-minute 429). Report both results in the PR.
- [ ] **Step 7: Commit** `Let Bento Man answer pass and cash questions`; docs check; Codex review; owner OK; push, PR, merge.

## Not in this round

- The cards on the print and shared sheets.
- Suggesting a Hikari in place of a Nozomi when that makes the national pass pay.
- Non-JR passes, Green Car, child prices.
