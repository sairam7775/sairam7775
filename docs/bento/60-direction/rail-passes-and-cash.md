---
type: overview
status: draft
last_reviewed: 2026-12-05
---

# Rail passes and cash: design (Q7)

Closes [open question](../00-start/open-questions.md) Q7 and step 5 of the [traveller journey](../10-product/traveller-journey.md): "Do I buy a JR Pass? How much cash?", answered against the traveller's own legs, with the arithmetic. Facts are as of 5 December 2026 (main at `68ed27d`).

## Why

First-time visitors assume the national JR Pass saves money. Since the October 2023 price rise it rarely does on the trips Bento plans, and it doesn't cover the Nozomi, which most of Bento's Tokyo–Kansai legs use. A regional pass sometimes does pay for itself on a few days. Travellers also don't know how much of their spending needs cash. Bento already knows every planned leg's fare and every stop's entry cost, so it can answer from the traveller's own plan rather than generic advice ([Japan rules](../30-software/japan-rules.md), spec §12).

## Owner decisions (5 December 2026)

1. **Passes compared:** the national JR Pass and the regional passes that fit Bento's cities (option B), not the national pass alone.
2. **When Bento can't settle it, it says so and points the way:** what it could not check, and where to check — the pass's official page, a JR ticket office at the station (みどりの窓口, Midori no Madoguchi), or a JR ticket machine. Never a guess presented as an answer.
3. **Build shape:** an engine check, shown on the trip page as a card and handed to Bento Man as a tool result (approach 1 below).
4. **Cash:** advice plus Bento's own totals per day (option B below). Bento never claims a particular place is cash-only.

## Goals

- For a saved trip, say for each pass whether it would pay for itself on this plan, with the arithmetic: the covered fares it replaces, the pass price, the difference.
- For short regional passes, pick the best window of consecutive days in the trip.
- Say what the verdict leaves out (unpriced rides, rules not modelled) and send the traveller to the official source or the ticket office for that part.
- Per day, show what Bento has planned in entry fees and local fares, with general cash advice.
- Bento Man answers "should I get a JR Pass?" and "how much cash?" from the same result, never from its own knowledge of prices.

## Non-goals

- Selling passes, linking to resellers, or comparing reseller prices.
- Non-JR passes (Hakone Freepass, Kintetsu Rail Pass, Tokyo Subway Ticket, Kansai Thru Pass). They can be added later in the same table shape.
- Green Car passes and child prices (adult ordinary only; the card says so).
- A full trip budget (hotels, food, shopping).
- Recording which places take only cash.

## Anti-goals (a failure even if it works)

- A confident "yes, buy it" or "no" that rests on a price or a coverage rule Bento has not checked.
- A figure that looks exact when it is estimated (rides priced by distance show as "~¥", as fares do today).
- A pass price with no source and no date checked.
- Bento Man stating a pass price, a saving or a coverage rule that the tool result did not hand it.
- Any wording that makes Bento's information feel unreliable: lead with what Bento did check, then what to confirm (the owner's caution-copy preference: disclaimers lead with what's reliable).

## Approaches considered

1. **Engine check + trip page card + Bento Man tool (chosen).** One pure function compares the trip's JR rides with each pass; the trip page shows the result; Bento Man gets it as data. Prices in a dated, sourced table in code, like `src/lib/transit/fares.ts`. Chosen because the trip page is where the decision is made, and prices in code get the same review as fares.
2. **Bento Man tool only.** Smaller, but travellers only get the answer if they think to ask.
3. **As 1, with prices in the database and an admin page.** Updates without a deploy, but needs a migration and an admin screen; prices change about once a year, so not yet worth it.

Cash: **A** (advice only, no amounts) was considered; **B** (advice plus Bento's planned totals per day) was chosen because the totals are honest numbers the engine already has.

## The design

### Pass table

A new module (suggested `src/lib/transit/passes.ts`) holds one entry per pass:

- id, name (English, plus Japanese name for the ticket office), days (and whether consecutive), adult ordinary price in yen;
- coverage: which operators and which lines/services are covered, and which are not (e.g. Nozomi and Mizuho excluded from the national pass; Tokaido Shinkansen excluded from the Tokyo Wide Pass; Tobu–JR through trains only in one direction);
- `checkedOn` (date) and `source` (official URL) for the price and for the coverage;
- `rulesNotModelled`: short plain lines the card shows (e.g. "Seat reservations and the Nozomi ticket are extra").

Passes in scope, each verified on its official page at build time (prices found on 5 December 2026 came from blogs and resellers and disagree, so none of these is settled):

| Pass | Days | Found (to verify) | Covers Bento cities |
|---|---|---|---|
| Japan Rail Pass (national) | 7 / 14 / 21 | ¥50,000 / ¥80,000 / ¥100,000 | all JR legs; not Nozomi/Mizuho |
| JR Kansai-Hiroshima Area Pass | 5 | ¥17,000 | Osaka, Kyoto, Nara, Himeji, Okayama, Fukuyama, Hiroshima; Miyajima ferry (JR West). Kibitsu (Kibi Line) and Onomichi (the line past Fukuyama) not counted: JR West's page doesn't name those lines |
| JR Kansai Area Pass | 1–4 | to verify (sales channel may have changed in Sept 2026) | Osaka, Kyoto, Nara, Himeji |
| JR TOKYO Wide Pass | 3 | ¥16,000 or ¥15,000 | Tokyo area, Nikko (JR→Tobu direction), Kawaguchiko; not Tokaido Shinkansen |

If a pass can't be verified on an official page, it is left out of the table (and the builder says so), rather than included with an unchecked price.

### The check

A pure function (suggested `src/lib/engine/passes.ts`) takes the trip's planned rides and the pass table and returns, per pass:

- `coveredJpy`: the fares of rides the pass would cover, over the best window of its days (consecutive dates of the trip; the national pass's window is its length or the whole trip if shorter);
- `window`: the dates chosen;
- `price`, `saving` (`coveredJpy - price`, may be negative);
- `fareKind`: "exact" only when every covered ride had an exact fare;
- `uncertain`: rides in the window Bento couldn't price, or rides where a rule isn't modelled (named, not just counted);
- `verdict`: `pays` (saving > 0 and nothing uncertain could flip it), `does-not-pay` (saving ≤ 0 even counting nothing uncertain in the pass's favour… see below), or `check` (the uncertain part could flip it, or the price is past its re-check age);
- the `checkedOn` and `source` of the price.

Rules:

- A ride counts as covered only if its operator and line/service are in the pass's coverage. A Nozomi ride does not count for the national pass. The card may note that a Hikari runs the same route (where Bento's data has one) and how much longer it takes; the check does not silently re-route.
- Rides come from the same engine output the trip page already shows: intercity moves and day trips (`RouteLeg`s carry `operator`, `line`, `fareJpy`) and in-day rides. In-day `TravelLeg`s today carry only `lines` strings and a total fare, not each ride's operator and fare; the builder adds a per-ride breakdown (operator, line, fare, exact/estimate) without changing what is shown today.
- `does-not-pay` only when the saving stays ≤ 0 even if every uncertain ride were assumed covered at a generous estimate; otherwise `check`.
- A price older than a fixed age (suggested 12 months from `checkedOn`) turns any verdict into `check`, with the official link.
- Fares are per adult; the card says "per adult".

### On the trip page

A "Rail passes" card on the trip page (placement: alongside the trip's travel/fare information; builder's call, matching existing tiles). Sketch:

```
RAIL PASSES · per adult
Japan Rail Pass, 7 days        doesn't pay on this plan
  JR fares it would cover ~¥31,400 · pass ¥50,000 · ¥18,600 more
  Your Tokyo–Kyoto trains are Nozomi, which it doesn't cover.
Kansai-Hiroshima Area, 5 days  pays on 9–13 Mar
  ~¥21,300 of JR fares · pass ¥17,000 · saves ~¥4,300
Prices checked 5 Dec 2026 on the official pages (links).
Not checked by Bento: seat reservations, Tobu trains to Nikko.
Ask at a JR ticket office (みどりの窓口) or see the pass page.
```

Order: passes that pay first, then `check`, then `does-not-pay`. Passes that cover none of the trip's rides are not shown (one line: "No other JR pass covers this plan's trains"). Wording follows the caution-copy tone: what Bento checked first, then what to confirm.

### Cash, on the trip page

Per day, from the existing `DayPlan.placesJpy` and `DayPlan.faresJpy` (and the day's intercity fare, which the pass card already counts separately):

```
MONEY ON THE DAY · what Bento planned
Mon 9 Mar   entries ¥2,400 · local fares ~¥900
Tue 10 Mar  entries ¥1,000 · local fares ~¥620
Not a full budget: meals, shopping and hotels aren't in it.
Small restaurants, shrine offerings, rural buses and stalls often take
cash only. 7-Eleven ATMs accept most foreign cards. IC cards top up with cash.
Whether a place takes cards: ask there, or check its official site.
```

Whether this is its own card or part of the passes card is the builder's call (one card "Passes and money" is fine). The advice lines are fixed copy, not engine facts; they must not name a place as cash-only.

### Bento Man

A tool (suggested `check_rail_passes`) returns the check's result and the day totals as data: verdicts, figures already formatted with "~" where estimated, `checkedOn`, the official URLs, the uncertain items, and the fixed "where to check" lines. The prompt gets a rule: answer pass and cash questions only from this tool; when the result says `check` or lists uncertain items, say what Bento checked and where to confirm (official page, みどりの窓口, ticket machine). Prompt changes are measured against the live prompt with a live eval (scenarios to add: pass doesn't pay; regional pass pays; uncertain → points to the ticket office; cash question → day totals + advice, no cash-only claims). Eval runs need the owner's OK (each eval call is held against the monthly spend cap, [costs](../40-non-functional/costs.md)).

## Calls made after the builder check (Claude's, for the owner to check)

A reviewer (Codex) read this as a builder would on 5 December 2026 and asked four questions; each is settled here without changing what gets built.

1. **Which rides are checked.** The same ones the trip page shows. Intercity moves and day trips come from the same live route computation the travel-day card already uses. In-day rides are recomputed from the graph between the saved stops in their saved order, the way the planner made them; where that can't be done for a ride, it is listed as uncertain, not dropped. No new storage.
2. **Estimated fares and the verdict.** A covered fare marked estimate carries a margin (suggested ±10%). If the saving could change sign within the margins, the verdict is `check`, not `pays` or `does-not-pay`.
3. **Rides priced together.** The fare engine prices a run of consecutive rides on one operator as one fare. Such a run counts as covered only when every ride in it is covered; a run that is partly covered goes in `uncertain`, named. Savings are the fares of covered rides and runs, never a share split out of a run. One ride that leaves a pass's area (Tokyo – Hiroshima on the Kansai–Hiroshima pass) stays `uncertain`, and counts for at most the fare of the part inside (`partFares`, `transit/passes.ts`).
4. **Through fares over two trains.** Each of the two rides keeps its own fare and the pair carries the through fare's saving (`Ride.twoTrainFare`). A pass covering some of the pair saves those rides' fares less the saving, never below nothing: without the pass the rest would be bought on its own. The sure part comes from rides it covers, the possible part from rides it might cover, so a pass is never called worth it on a train it only might cover. Counted once per journey, in the window holding it.
5. **Who can use a pass.** Bento doesn't ask nationality or entry status, and won't. The verdict is "would pay on this plan"; the card carries one fixed line: who can buy these passes (visitors on a foreign passport, per each pass's official page) with the link. No new traveller questions.

## Constraints

- The engine owns every number (D8); the model may not state a fact it wasn't handed (§04).
- No new migration expected: everything is computed from the existing plan. If the builder finds one is needed, stop and ask.
- Places and pass data stay in the public repo; no secrets.
- Existing behaviour and figures on the trip page, print sheet and shared sheet are unchanged unless listed here. The print and shared sheets don't get the cards in this round (a possible follow-up).
- One change per branch; failing test first; Codex reviews every PR; owner OK before push, merge, eval or live database changes.

## Left to the builder

- File names, card placement and styling, matching nearby components.
- The exact per-ride breakdown shape on in-day legs.
- The best-window search (trips are at most a few weeks; brute force over windows is fine).
- The exact re-check age (12 months suggested) and the "generous estimate" for uncertain rides in the `does-not-pay` test.
- Splitting into PRs (suggested: 1 pass table + check with tests; 2 trip page cards; 3 Bento Man tool + prompt + eval).
