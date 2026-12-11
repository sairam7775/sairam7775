---
type: feature
status: accepted
implementation: shipped
code:
  - bento/src/lib/trips/arrival.ts
  - bento/src/app/trips/[id]/arrival-card.tsx
last_reviewed: 2026-12-12
---

# Arrival checklist

## Summary

A short list of what a first-time visitor sorts out before flying to Japan and on landing, on the trip page, to tick off. It answers the checklist part of [open question](../00-start/open-questions.md) Q9.

## What the traveller sees

One line on the trip page: "Arriving in Japan", the next thing to do and how many are done. Tapping it opens the list:

| Before you fly | When you land |
|---|---|
| Check whether you need a visa | Get a train card |
| Fill in your arrival forms online | Take out some yen |
| Check your medicines are allowed | Plan the way to your first hotel |
| Sort out your phone's data | Carry your passport |

Four of them link to an official page. "Hide this list" takes it away, and Bookings lists it with "Bring it back".

## Acceptance criteria

- It shows on any trip with dates, until the day after the trip starts, by the date in Japan.
- It starts closed, so the day plan stays near the top, and stays open while the traveller ticks.
- A tick is saved with the trip. Ticking again takes it back.
- It never counts as a missing booking: "Nothing is missing", the count of blocking gaps and Bento Man's tip don't change.
- It links only to official sites, and names no year.

## What it doesn't do

- Know the traveller's nationality, airport or medicines: it says what to check and where.
- Cover going home, manners or eating. A [Japan tips](../60-direction/japan-tips.md) page is a future plan.
- Change Bento Man's prompt or tools, the print sheet or the shared sheet.

## Keeping it right

Once a year, open the four links in `arrival.ts`, and check the words against them. Japan plans an online travel permit for visitors who don't need a visa: add it when it starts.

## Code and tests

- What's on the list and when it shows: `bento/src/lib/trips/arrival.ts` (pure; tests `__tests__/arrival.test.ts`); every word is `copy.trips.arrival` in `bento/src/copy/en.ts`.
- The card: `bento/src/app/trips/[id]/arrival-card.tsx`; tests beside it, including `tickArrival` in `vault/actions.ts`.
- A tick is a row in `gap_dismissals` under `arrival:<step>`, and hiding the list one under `arrival:hidden`, as a busy season's dismissal is. No migration.
