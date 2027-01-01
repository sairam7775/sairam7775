---
type: feature
status: accepted
implementation: shipped
code:
  - bento/src/components/tour/
last_reviewed: 2027-01-01
---

# The walkthrough (tours)

## Summary

Each page has a short tour that starts on the first visit and points at the parts that matter. It only points: it never changes data.

## Acceptance criteria

- One tour per page (`steps.ts`), started on the first visit.
- A step points at an element marked `data-tour="<name>"`, or shows as a centred card if that element isn't on the page.
- The card is placed again whenever the window changes size, smaller or larger (a phone turned either way), for its full height (`naturalHeight`), and is never taller than the window: past that its words scroll while Skip, Back and Next stay fixed at its foot, on screen (`cardFrame` in `place.ts`).
- A tour waits while the analytics question is open (this deployment has analytics and the browser hasn't answered): the banner sits at the foot of the screen and the tour's dim layer covers everything, so on a phone the two overlapped and Allow and No thanks couldn't be tapped. Once answered, either way, the page draws again and the tour starts. Every page with a tour (the trips list, a trip's plan, its Bookings) uses `PageTour` (`page-tour.tsx`), which a test checks.
- Seen tours are remembered in a cookie (`bento_tour`), read on the server so nothing flashes in.
- Settings → "Show the tour again" clears it, so each tour starts again. There's no Tour button in the header.
- The trips tour's second step points at the "Plan a Japan trip" card (`new-trip`) and says the blank trip is a tab on that page.
- The plan's tour follows the page and ends on planning: Bento Man (`chat`), dates (`edit-trip`), the bookings bar (`vault`, "Bookings, when you're ready"), then the day box (`day-box`), and a last card that is true in every state (ask Bento Man anything, replay from Settings). The Bookings tour follows its page too: a centred card on what the page is for (the form below, and what it lists as the trip takes shape), then its way back to the plan (`back-to-plan`, near the top), where it ends; its words are true whether the page is calm or not (a trip within two weeks never is). It doesn't start when Bookings opens straight onto its form from the chat's question (`?add=`) or comes back from a save (`PageTour`'s `hold`); it starts on a later plain visit. A test checks each step's target is marked on its page, and the Bookings steps' order on it.
- The tour's words follow [Bento Man's voice](../20-design/voice.md).

## What it doesn't do

- Change data, or block the page.

## Code and tests

- `bento/src/components/tour/`. If an anchor named in a step is renamed or removed, update the step.
- Agent rules: [bento/CLAUDE.md](../../../bento/CLAUDE.md), "Walkthrough".
