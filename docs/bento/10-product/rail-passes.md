---
type: feature
status: accepted
implementation: partial
code:
  - bento/src/app/trips/[id]/passes-card.tsx
  - bento/src/lib/trips/passes-view.ts
  - bento/src/lib/trips/trip-rides.ts
  - bento/src/lib/engine/passes.ts
  - bento/src/lib/transit/passes.ts
  - bento/src/lib/bento-man/tools.ts
last_reviewed: 2026-12-12
---

# Rail passes and money on the day

## Summary

Step 5 of the [traveller's journey](traveller-journey.md): "Do I buy a JR Pass? How much cash?" The trip page has a **Passes and money** card. It says, for each JR pass, whether it would pay for itself on this trip's own trains, with the arithmetic, and what Bento has planned per day in entry fees and local fares, with general advice on cash. Every figure comes from Bento's own fares and places; nothing is a general rule of thumb. The design and the owner's decisions are in [rail passes and cash](../60-direction/rail-passes-and-cash.md).

## User journey

1. The traveller opens a trip that has dates and a route. Below the day's plan is the card.
2. **Rail passes · per adult.** If Bento couldn't work out some of the trip's travel (a custom stop, a stop with no station in Bento's data such as Kurama, a journey it can't route, such as a day trip to Takayama), that comes first, once for the whole trip: "Not checked by Bento: this travel, which it couldn't work out. The answers below leave it out.", with each journey named. It sits above the verdicts so a "Doesn't pay" is never read without it. Then one row per pass (the Japan Rail Pass, the Kansai-Hiroshima Area Pass, the JR TOKYO Wide Pass), passes that pay first, then those worth confirming, then those that don't pay. Each row says:
   - the verdict: "Pays for itself on 9–13 Mar", "Could pay for itself on …: worth confirming", or "Doesn't pay on this plan";
   - the arithmetic: the JR fares it would cover, the pass price and the difference ("~¥12,450 of JR fares it would cover · pass ¥17,000 · ~¥4,550 more"), with "~" where a fare is an estimate, and the days counted;
   - what Bento didn't check for that pass: rides it couldn't settle, by name, and the pass's rules it doesn't model (seat reservations, the Nozomi, a Tobu through train);
     a ride on a line the pass may partly cover (a Shinkansen from Kyoto) counts as one it couldn't settle only when it starts or ends in the pass's area, so a Tokyo–Hakata Nozomi never brings up the Kansai–Hiroshima pass;
   - on a "worth confirming" row: ask at a JR ticket office (みどりの窓口, Midori no Madoguchi) or a JR ticket machine, or see the pass page;
   - what to ask for at the ticket office (the pass's Japanese name), who can buy it, and when Bento read the price on the official page, with a link to it.
3. Of the national pass's 7, 14 and 21 days, only the length that saves most is shown (the shorter on a tie).
4. **Money on the day · what Bento planned.** One line per planned day: entries (the stops' entry fees, marked "~" when above ¥0, because stored entry costs are kept only to a band) and local fares (trains between the day's stops), with the number of stops that have no price on record. Then three fixed lines: it isn't a full budget (meals, shopping, hotels and trains between cities aren't in it); where cash is often needed (small restaurants, shrine offerings, rural buses, stalls), that 7-Eleven ATMs accept most foreign cards and IC cards top up with cash; and to ask a place, or check its official site, whether it takes cards.
5. **Asking Bento Man.** "Should I get a JR Pass?" or "How much cash do I need?" in the chat is answered from the same result, through the `check_rail_passes` tool ([Bento Man](../30-software/bento-man.md)): the same verdicts, figures, dates and sources, what Bento checked first, then where to confirm.

## Acceptance criteria

- When a pass's covered fares beat its price on the best window of its days, it reads "Pays for itself on {dates}", with the saving.
- When no window could pay, even with every estimate at its most generous and no unpriced ride, it reads "Doesn't pay on this plan", with how much more the pass costs.
- When an unpriced ride, a part-covered fare or an estimate could change the answer, or the price was read more than a year ago, it reads "worth confirming" and points to the ticket office and the pass page. A stale price says when Bento last read it.
- When no pass covers any of the trip's trains and Bento worked out all of its travel, the card says "No JR pass covers this plan's trains."
- When no pass covers any train it worked out but some travel is unchecked, the card never says that. It says "Bento couldn't work out some of this plan's trains, so it can't say whether a JR pass would pay:", names them, and points to the ticket office and the pass page.
- Travel Bento couldn't work out is named once, above the pass rows, not repeated in each row.
- Estimated figures carry "~"; exact ones don't. A day's entry total above ¥0 always carries "~"; ¥0 stays plain. Prices are per adult, ordinary car.
- No line names a place as cash-only (`copy.test.ts` checks every line built from a name).

## What it doesn't do

- Sell passes, link to resellers or compare their prices.
- Non-JR passes (Hakone Freepass, Tokyo Subway Ticket, …), Green Car passes, child prices.
- A full trip budget, or which places take cards.
- Suggest a Hikari for a Nozomi to make the national pass pay.
- Appear on the print or shared sheets (a later round).

## Failure behaviour

- If the trip's rides can't be worked out (a read fails), the card is left off; the rest of the page is unchanged.
- A trip without dates or a route has no card.
- Travel Bento can't work out (a custom stop, a stop with no station, a journey it can't route) is named once at the top of the card under "Not checked by Bento", and that day's local fares are marked "~".

## Code and tests

- Card: `bento/src/app/trips/[id]/passes-card.tsx`, wired in `bento/src/app/trips/[id]/page.tsx`.
- Rows in words: `bento/src/lib/trips/passes-view.ts` (`passesView`, `passRows`, `moneyRows`); tests `bento/src/lib/trips/__tests__/passes-view.test.ts`.
- Rides and day money: `bento/src/lib/trips/trip-rides.ts` (`tripRides`); tests `__tests__/trip-rides.test.ts`.
- The check and the pass table: `bento/src/lib/engine/passes.ts`, `bento/src/lib/transit/passes.ts` ([transit](../30-software/transit.md)).
- Words: `copy.trip.passes`, `copy.trip.money` in `bento/src/copy/en.ts`.

## Related decisions

- [Rail passes and cash: design](../60-direction/rail-passes-and-cash.md) (owner decisions, 5 December 2026).
- [Japan rules](../30-software/japan-rules.md): the JR Pass and cash rows.
