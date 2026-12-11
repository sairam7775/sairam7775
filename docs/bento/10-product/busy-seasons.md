---
type: feature
status: accepted
implementation: shipped
code:
  - bento/src/lib/trips/busy-seasons.ts
  - bento/src/components/busy-note.tsx
last_reviewed: 2026-12-11
---

# Busy seasons

## Summary

In New Year, Golden Week and Obon most of Japan travels at once: hotels and trains fill, and prices rise. Bento says so as soon as a traveller picks dates, and again on the trip page. The design, the owner's decisions and the official sources are in [busy seasons](../60-direction/busy-seasons.md).

## What the traveller sees

- **Under the dates** on the guided form, the ready-made trips, the blank trip and "Edit trip": a note for each season the trip overlaps. With only a rough month, it gives the season's dates and suggests others.
- **On the trip page:** the same words on a card, with "Not a problem". It goes once the season or the trip is over, by the date in Japan. Bookings lists a dismissed one with "Bring it back".

## Acceptance criteria

- New Year is 25 Dec to 5 Jan, Golden Week 24 Apr to 6 May and Obon 7 to 16 Aug, every year, worded "about". Any day of the trip counts, first and last included.
- A note never stops anyone picking those dates.
- A dismissal is for that season and year (key `busy:<season>:<year it starts>`, kept with the gap dismissals).
- Cards are never gaps: they don't change "Nothing is missing", the count of blocking gaps or Bento Man's tip.

## What it doesn't do

- Cover cherry blossom, autumn leaves, Silver Week or long weekends.
- Change Bento Man's prompt or tools, the print sheet or the shared sheet.
- Know which places close at New Year: it says to check opening hours.

## Keeping it right

Each January, when JR publishes its next all-reserved Nozomi periods, check them against the dates in `busy-seasons.ts`.

## Code and tests

- Dates and words: `bento/src/lib/trips/busy-seasons.ts` (pure; tests `__tests__/busy-seasons.test.ts`); every word is `copy.trips.busy` in `bento/src/copy/en.ts`.
- The note: `bento/src/components/busy-note.tsx`, inside `DateRangeInputs` and the two other forms; tests beside it.
- The card: `bento/src/app/trips/[id]/busy-cards.tsx`; tests beside it, including where `dismissGap` goes afterwards.
