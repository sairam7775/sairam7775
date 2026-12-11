---
type: overview
status: accepted
last_reviewed: 2026-12-11
---

# Busy-season warning: design (Q9)

Answers the peak-week part of [open question](../00-start/open-questions.md) Q9. The arrival checklist and Kyoto transit stay open.

## Why

In three seasons most of Japan travels at once: hotels fill, trains book out, prices rise and some places close. First-time visitors don't know the dates, and find out after they've booked flights. Bento should say so while the dates can still change.

## What the traveller sees

**A note under the dates,** as soon as they're picked, on every form that takes them: the guided form, the ready-made trips, the blank trip and "Edit trip". It never stops them.

> **Your trip is during New Year (about 25 Dec to 5 Jan).** Trains and hotels fill up and prices rise. Many museums, shops and restaurants close for several days. Book your hotels and train seats early, and check opening hours.

With only a rough month, the note is about part of it:

> **Golden Week is about 24 Apr to 6 May.** Trains and hotels fill up and prices rise then. If you can, pick dates outside it.

**A card on the trip page,** with the same words and a "Not a problem" button. It's for dates that Bento Man set, and for anyone who missed the note. Bookings lists a dismissed card with "Bring it back", like the luggage cards.

A trip that touches two seasons gets one note for each.

## The seasons

| Season | Dates, every year | Extra words |
|---|---|---|
| New Year | 25 Dec to 5 Jan | Many businesses close for several days |
| Golden Week | 24 Apr to 6 May | None |
| Obon | 7 to 16 Aug | Some businesses close or keep shorter hours |

- The dates are JR's own peak periods for 2026–27, when every Nozomi seat must be reserved. They're used every year and worded "about", so nothing expires.
- The words come from the Japan National Tourism Organization (JNTO).
- Once a year, when JR publishes its next dates (the 2026 list came out in January), check them against this table.

## Rules

- A season counts when any day of the trip, first and last included, falls in it.
- The card is hidden once that season has passed, by the date in Japan.
- A dismissal is for that season and year (key `busy:<season>:<year it starts>`, kept with the gap dismissals), so moving the trip to another one shows a new card.
- Cards never count as missing bookings, and never change the "blocking" count or Bento Man's tip.

## Not doing

- Blocking or changing dates.
- Cherry blossom, autumn leaves, Silver Week or three-day weekends. JR also reserves every Nozomi seat on Silver Week and some long weekends, but they move each year and the effect is smaller. They can be added to the list later.
- Changing Bento Man's prompt or tools, the print sheet or the shared sheet.
- A new page, picture, migration or dependency.

## Approaches

1. **Fixed dates each year, worded "about" (chosen).** Simple, and right for trips a year or more ahead. A date near an edge can be a day or two out.
2. Exact dates for each year. Precise, but JR publishes only to March 2027, so most future trips would get no warning until someone updates it.
3. A calendar service. Adds a dependency, and public-holiday lists don't include Obon.

## How it's built

- One pure function holds the three seasons and returns those a range of dates touches. The forms and the trip page both use it.
- `DateRangeInputs` already serves three of the forms, so the note goes in there once. The ready-made picker works out its last day from the trip's length.
- The note is announced to screen readers the way the dates in words are now.
- Every word lives in `bento/src/copy/en.ts`.

## Checks

- Failing tests first: each season's first and last day and the days outside; New Year across two years; a trip touching two seasons; a rough month; no dates; a season already past; dismissing and bringing back; the missing-bookings count unchanged.
- In Chrome on the test account: every form and the trip page, at 390 and 1280 px, light and dark.

## Sources

Checked 11 December 2026.

- JR Central and JR West, [all-reserved Nozomi periods](https://railway.jr-central.co.jp/nozomi/) (Japanese): 24 Apr to 6 May 2026, 7 to 16 Aug 2026, 25 Dec 2026 to 5 Jan 2027.
- JNTO, [FAQ](https://www.japan.travel/en/faq/): the three peak seasons; higher prices, crowded transport, fully booked hotels.
- JNTO, [Business hours and holidays](https://www.japan.travel/en/plan/business-hours-and-holidays/): New Year closures; reduced hours in all three seasons.
