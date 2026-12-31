---
type: feature
status: accepted
implementation: shipped
code:
  - bento/src/app/trips/[id]/day-box.tsx
  - bento/src/app/trips/[id]/day-actions.ts
  - bento/src/app/trips/[id]/hold-to-drag.ts
  - bento/src/lib/engine/retime.ts
  - bento/src/lib/engine/day-stats.ts
  - bento/src/lib/engine/travel-day.ts
  - bento/src/lib/bento-man/trip-view.ts
  - bento/src/app/trips/[id]/add-place.tsx
  - bento/src/lib/engine/fit.ts
  - bento/src/lib/trips/swap-days.ts
  - bento/src/app/trips/[id]/swap-actions.ts
  - bento/src/app/trips/[id]/swap-days.tsx
  - bento/src/app/trips/[id]/hold-to-swap.ts
  - bento/src/app/trips/[id]/day-strip.tsx
last_reviewed: 2026-11-30
---

# The day view (the box)

## Summary

Each day of a trip is drawn as **a bento box**: a lacquer frame of compartments, each sized to the time its stop takes. So an over-packed day *looks* over-packed before you read a word. The train is written on the frame between compartments, lunch sits in the first gap, a gap of over two hours says "Free time" and what it waits for ("Nothing planned until Dotonbori at 17:30."), and a dashed line shows where the day's time runs out.

## User journey

1. On a trip page (`/trips/<id>?day=YYYY-MM-DD`), a strip shows every date of the accepted route, with a bar for how full each day is.
2. The traveller opens a day and sees its box.
3. They can drag stops into a new order (on a phone: hold a stop, then drag it), move them up or down, pin, unpin or remove them. These apply at once.
4. Or they ask to **re-plan this day**: the engine chooses again around what's pinned, and the result comes back as a [proposal](proposals-and-diffs.md). When a pinned stop can't be planned with any more, the message names it. A saved place whose name Bento can't read shows as "A saved stop", here and on the shared sheet, never as its id.
5. Or they **add a place** they want to go: see below.
6. Each stop has Map and Directions links to Google Maps.
7. Or they **swap two days' plans**: see below.

## Acceptance criteria

- A traveller's own edit (drag, pin, remove) applies at once, and the day is re-timed by the engine (`retime.ts`) with real train legs, never by the screen and never by a model.
- Re-timing makes no choices: the order is the traveller's, and the times follow.
- Only `planDay` chooses stops, and it always returns a proposal.
- A tile's height is time (about a pixel a minute); tiles past the day's time budget carry an "over" mark.
- Stats for the day (active time, the over-budget point, the lunch gap, free time) are summed from what's stored; nothing is invented.
- Map links are plain Google Maps links: the place's name (Japanese when known) and city, or a train journey's two stations. **Nothing reaches Google until the traveller opens one,** and the privacy page says so.
- A stop has a map link only while its place is still public.

## The no-undo warning

Swapping two days and moving a stop have no undo (the owner's call: a warning instead). Before either change is made (**Swap** on the two-day sheet, a stop dropped by mouse or finger, or the up and down buttons) a pop-up says so: "There's no undo for swapping days or moving stops."

- **Understood** works only once "I understand. Don't show this again." is ticked. Then the change is made, and the warning isn't shown again in that browser (the `bento_no_undo` cookie, 1 year), for days and stops alike.
- **Close** cancels the change and leaves the plan as it is; it closes the two-day sheet too. Escape does the same. A tap outside the pop-up does nothing.
- Pin, Remove (which asks on its own), Add a place and a re-plan don't show it.
- A move held by the warning still carries the day it was made on, so a day that changed meanwhile refuses it.

## Moving a stop on a phone

With a mouse, a stop is dragged at once: dropped on another stop, it takes that stop's place, so it can go first or last, and two stops next to each other swap either way. A finger's drop, the mouse's and the up and down buttons all use the one ordering rule (`moveTo` in `hold-to-drag.ts`); a drop on itself saves nothing. With a finger, the traveller **holds a stop still for about half a second** (450 ms): it lifts (solid, outlined, a slight grow unless reduced motion is on, and a short buzz where the phone allows), follows the finger, and lands where it is let go. The stop it would land on gets a dashed outline. Letting go saves the new order through the same edit as a mouse drag (`reorderDay`), and the engine re-times the day.

- **A swipe still scrolls.** Moving the finger more than 10 px before the hold ends cancels it, and so does the page starting to scroll; the page is held still only once a stop has lifted.
- Near the top or bottom of the screen (64 px), a lifted stop scrolls the page, faster the closer it is to the edge. Only the finger holding the stop counts: a second finger or a mouse doesn't steer it.
- **A drop never saves a stale order.** The lift remembers the day's order. If the day changes before the drop (an up or down tap, a refresh), the drag is cancelled and nothing is saved, and so it is if the held stop disappears or anything moves the stops on the page (a booking block, a free-time tile, a stop's height, something above the box). While a stop is lifted, or any stop edit (a reorder, Pin, up, down, Remove) is on its way, the other edits and holds wait until it has finished, whether it worked or failed.
- Pressing a button, the Map link or "About this place" never starts a hold.
- **A pen doesn't hold-and-drag.** A pen can scroll the page without the touch events that keep it still under a lifted stop, so it uses the up and down buttons.
- A pinned stop moves like any other, as with the up and down buttons: re-timing never starts it before its pinned time (later only if the stops before it run on), and the others follow.
- The up and down buttons stay, for keyboards, screen readers and pens.
- The rules are pure and tested (`hold-to-drag.ts`); the box only feeds them pointer events, scrolls and the cards' positions. On any device with a touch screen a stop's text can't be selected, so a long press doesn't select it.

## Adding a place

Each planned day in a city Bento can plan ends with an **Add a place** button. It opens a sheet (a bottom sheet on a phone, which rises with the on-screen keyboard so the search stays in sight; a modal dialog that keeps focus inside, closes on Escape and gives focus back): the traveller searches Bento's places in that day's city by English or Japanese name (verified places only, read through `places_public`) and picks one. The match and its order are Bento Man's own name rules (`places/name-search.ts`): the English name from the start of any of its words (accents, macrons, case, hyphens and spaces ignored, so "kiyomizudera" finds Kiyomizu-dera but "era" finds nothing), the Japanese name anywhere, a kind ("temple", "寺") by the place's category, best match and best-known first (`placesForDay` sends each place's signature, so the sheet ranks a search as Bento Man's lookups do). Place ids are never searched here. Places already on the day go last, and an empty box lists every place. The list is read again each time the sheet opens: until it answers there is nothing to pick, after a failed read only the error shows (close and open it again to retry), and an answer meant for an earlier opening is ignored, so a place from an old list can't be picked.

The server checks it against the day in the engine, never a model ([engine](../30-software/engine.md#adding-a-place-by-hand-fitplace)): open that day, a ticket held if one is needed, nothing it can't share a day with, open when the day reaches it, an evening place reached near its evening, the day's end and time budget, the stops already there kept on time and before closing, and not across town from its neighbours. It goes in at the spot in the traveller's order where it fits best.

- **It fits:** it is added at once and re-timed like any edit. The sheet says what's true about it there, from the engine's own clauses, and no more ("Good call. It's on your way between Nanzen-ji and Gion; matches history & castles. Shoren-in goes in at 11:20."). With nothing true to praise it just says it fits and when.
- **It doesn't fit:** nothing changes yet. The sheet lists each reason in the planner's words ("closed on Mondays", "the day would run 1h 20m over its 8h", "best kept for a different day from Fushimi Inari Taisha") and offers **Add anyway** or **Not now**. Added anyway, it goes in at the same spot and the day shows its usual warnings (the over-budget line and marks), and under the stop what's off about it ("Closed on Mondays", or "open, but its Ninomaru Palace is shut that day" when a named part of an open place is shut on that date), worked out again whenever the page is drawn, so it stays after the sheet closes and goes once it no longer applies (a ticket booked, the stop moved). The download prints the same lines under each day's stops, worked out the same way for every day, so a printed plan never looks cleaner than the box. The companions' shared sheet prints the ones that rest on the place itself ([trip sharing](trip-sharing.md)).
- If the day changed between the check and the write (another tab, an accepted proposal; its stops or its city), nothing is added: "This day changed while Bento was checking, so nothing was added. Look at the day and try again." If the save timed out, the sheet says Bento couldn't confirm it, never that nothing changed.
- A leg Bento has no route for is said either way ("No route on record from … — assumed 45 min").
- A place already on that day can't be added twice. An evening-only place is added pinned at its evening start.

**A place Bento doesn't know.** When the name typed isn't one of the matches, the sheet offers to add it as the traveller's own stop (the owner's call: free text too). It says plainly that Bento can't check its hours or the travel time, asks how long (an hour unless changed, 30 minutes to 4 hours; keyboard focus moves to that field, which a screen reader reads with the line about what Bento can't check; Back returns to the search and Escape closes the sheet), and adds it at the end of the day, never "fits". The result lists what the day's clock can still say (over budget, past the day's end). On the day it reads "Not one of Bento's places, so its hours and the travel to it aren't checked."; the legs to and from it are the re-timer's 45-minute guess, written on the frame as "Travel time unknown — the day allows 45 min" and counted in the day's time. It has no Map link. One name is one stop a day. If the add is refused (the day, its city or the trip's route or dates changed while Bento was checking), the sheet says so and offers "Try again", which goes back to the stop with the name and the length still there (`custom-stop-step.ts`). The download and the companions' sheet show it with the same line. A re-plan keeps it at its time, as a fixed block the new stops fit around (the owner's call); a start later than it leaves it where it is, with a warning that the day reaches it late. Bento Man sees it in the trip as its name and key.

## Swapping two days

The traveller can trade two days' plans (owner review, point 3; "any two days"). On a phone they **hold a day's tab** in the strip and drop it on another day's tab; everywhere, **Swap with another day** under the day's heading opens the same sheet with a list of the other days (a keyboard, a screen reader, a mouse and a pen use this; on a touch screen the line beside it says "On a phone, hold a day and drop it on another to swap them.").

- **The hold** is the day box's (`hold-to-swap.ts`, pure and tested): 450 ms still lifts the tab (a ring, a slight grow unless reduced motion is on, a short buzz where the phone allows); moving more than 10 px first, or the strip or the page scrolling, cancels it, so a swipe scrolls the strip; a mouse and a pen never hold; only the holding finger counts. Near either end of the strip a lifted tab scrolls it. The tab it would land on gets a dashed outline. Letting go on its own tab, between tabs or after the days changed asks nothing, and the tab's link doesn't open; a plain tap still opens the day.
- **The route never changes.** Each date keeps its bed (the stay whose nights hold it) and its move (a travel day stays a travel day). Only the two dates' plans, the day's city and its stops (free-text ones too, with their names), trade places, each re-timed for its new date by the engine.
- **Before anything changes**, the sheet says for each day, from the trip's data only, why it is where it is: a travel day ("It's a travel day, from Osaka to Kyoto."), a day trip ("It's a day trip to Kyoto from Osaka."), a pin ("Kiyomizu-dera is pinned at 14:00."), an evening stop, a booking tied to it (title and time), and a stop's rule on the other date in the planner's words ("On Fri 27 Nov, Kyoto National Museum: closed on Fridays."). Then what the move does: the same city fits or runs over; another city becomes a day trip from that date's bed, with the train there and back said and taken out of the day ("It becomes a day trip to Kyoto from Osaka: about 30m there and 30m back by train, taken out of the day."), too long when the trains take over half the day ("5h on trains there and back is too long for one day of 8h."), or no train on record, said; onto a travel day, the move's time ("That's a travel day, from Osaka to Kyoto: the move takes about 1h 30m of it.") and how far over it runs. With no tie on either day: "Nothing ties either day to its date, so they can swap freely." Then **Swap** or **Keep as is**.
- **Bookings are never changed.** A ticket for a stop that would move, or a booking planned into a day whose plan would move, is listed under "Double check these bookings" ("Kiyomizu-dera ticket is booked for Thu 26 Nov, but Kiyomizu-dera would move to Fri 27 Nov."). After the swap the booking stays on its date and is marked as no longer matching the plan: in its day's box, above the box of the day its stop moved to, and in the Bookings list ("Booked for 26 Nov, but Kiyomizu-dera is now on 27 Nov."). It goes once the stop is back (see [the vault](booking-vault.md)).
- **One write, only onto what the sheet showed.** The swap is worked out again when the traveller says Swap; if the days, the route or the trains changed since the sheet (a hash of what it read), or the database finds either day changed under the trip lock, nothing is written: "The days changed since Bento checked them, so nothing was swapped. Look again." A write that timed out says Bento couldn't confirm it.
- **The same rule afterwards:** the day box, Bento Man's re-plan (`replan_day`, `plan_days`), an edit's re-timing and the ready-made planner all read a date's travel the sheet's way (`dayTravel`, through `travelDayMoves`; see [the engine](../30-software/engine.md), "One travel rule for a date"), so the train time the sheet takes out is kept by them afterwards. A swap is never refused for being too long, only said.

## Travel days

On the day a traveller moves to their next stay, the planned day in the new city starts after the move (checking out, the train, leaving bags), so its first stop is later and it holds fewer stops ([engine](../30-software/engine.md#travel-days)). The box and the day strip measure it against that shorter day, and the travel-day card says the time the plan allows for it, to five minutes ("The plan allows about 1h 30m to move from Osaka: checking out, the train and leaving your bags."). With no train time it gives no figure: the train card already says Bento has no train for it, and the plan's warning says the guess once. Re-planning or editing the day keeps the move, and a day saved before travel days allowed for it moves after it then; the card says so ("This day now starts about 10:30, after you could arrive from Osaka. Say a start time to change it"). If the city list can't be read, an edit re-times the day with no move rather than failing. A day with no time left after the move reads as full, never as a broken bar. If the train data can't be read, the day is measured as a whole day and the line is left off. On a day spent in a stop on the way (Himeji), the card above the day has the train there, and the train on to the next stay sits below the day's stops ("After the day here: on to Hiroshima"), so it never reads as leaving first.

**Day trips.** A saved day trip has the same two places: "Day trip from Matsumoto" above the day has the ride there, and "After the day here: back to Matsumoto" below it the ride back (`dayTripRides`, `train-list.tsx`), each with its fare, its notes (book the bus both ways, the last boat) and directions. Both go as Bento suggests, with no choice to make, as the planner times them. On a day the way in or out is shut for the season there are no cards: the line above the day says that. Until 27 Dec 2026 a saved day trip showed no ride at all.

**Time or money.** The fastest way is what Bento plans with, unless a much cheaper way takes at most 10 minutes longer: then it plans with that one. Where a much cheaper way exists (at least ¥2,000 and a quarter less, at most an hour longer), the travel card shows both under "Time or money?", the one the plan uses marked, with each one's time and fare per adult and the difference in round figures. The quicker of the two is called "Faster", not "Fastest": Bento's own way can be up to 20 minutes slower than one with more changes ([transit](../30-software/transit.md)). Picking one:

- is saved for that journey in that direction, and can be changed back. It moves no saved time (the owner's rule, 18 December 2026), and the card says so beside the buttons pressed. Picking the way Bento goes anyway saves it as the traveller's own;
- shows what it does to the day. While the slower way is picked, the card names any stop it gets there too late for, and any later pinned stop the day could then not reach in time, with both times;
- is refused, with nothing saved, when the choice was changed somewhere else in the meantime.

**Fly, or go without flying?** Where a flight is one of the ways, this takes the place of "Time or money?": a journey never asks both. It is asked wherever there is also a way without flying, however slow, unless the flight is more than an hour slower. Bento goes the faster way until the traveller picks. Each button has its time (a flight's includes the airports) and fare per adult, or says the fare isn't fully known; the line under them names which is faster and which cheaper. The way without flying is the one Bento would go if there were no flight. All the rules above hold, for whichever way is the slower. A way that would arrive after midnight says that instead of listing the stops it misses; so does a ride on after the day's stops, whichever way it goes, counted from the end of the last one; it suggests the faster way only if that arrives before midnight. The re-time button is never offered for times past midnight.

**Flights and boats with few a day.** The travel card says when the day's journey can't be made that day: a flight or an island's last boat that has gone by the time they get there, or an arrival after midnight, even where there is nothing to choose. Where setting out a little earlier (7:00 at the soonest) catches it, or saves two hours of waiting or more, the card gives the time to leave and the day is timed from that ride. A longer wait that can't be helped is said. An edit never moves a saved day to midnight because of a ride that has gone: the day keeps its times and the card says what is wrong. The time the plan allows for the move includes the wait. The swap sheet says it too, for a plan landing on such a date.

**"Re-time this day to start about 12:35"** appears on the ride there when a stop is too early for the picked train, or just after a pick that would move the day's start (earlier too, back on the faster train). It times the whole day again from the arrival, as the planner does: lunch, openings and the legs between stops. It doesn't keep a later start the traveller had chosen, so it names the new start first. A pinned stop keeps its time. It writes nothing if the day is no longer what the page showed (checked in the same write as the save) or the trains aren't (checked when it starts), and it says the day was re-timed only while the saved day matches the picked train. The two checks are not one: a pick changed somewhere else between the start and the write can still go through with the day timed for the old train. The same window is open for a swap and for accepting a proposal, a date-changing one included; the card then shows the day out of step with the pick, and re-timing again puts it right.

The shared sheet shows the day's times, not the choice.

In code: `engine/cheaper.ts` and `waysBetween` in `engine/route.ts` (which ways are offered), `lib/trips/ride-choice.ts` (the re-timed day and the notes), `ride-actions.ts` and `ride-choice-card.tsx` beside the trip page, `trips.ride_picks` (migration 0044).

## What it doesn't do

- No live maps inside Bento: all planning data is local.

## Failure behaviour

- If a day no longer fits after an edit, the box says so (the over-budget line and marks).
- **A stop edit is written only onto the day the page showed.** Every reorder, up, down, Pin and Remove sends a hash of the day as the page showed it (`daySeen`, worked out on the server; the day itself never goes to the browser). If the day changed since (another tab, an accepted proposal, a swap), is gone (deleted, or the trip's dates moved), or changes between the edit's read and its write (its stops or its city, checked under the trip lock, migration 0038, or the trip's route or dates, 0054), nothing is written and the page says: "This day changed since the page showed it, so nothing was changed. Look at the day and try again." A write that timed out says Bento couldn't confirm it, never that nothing changed.

## Code and tests

- The box: `bento/src/app/trips/[id]/day-box.tsx`; the edits: `day-actions.ts` (tests: `day-actions.test.ts`), the hash they check: `bento/src/lib/trips/day-seen.ts`; the checked write: `replace_day_items_checked` (migrations 0036, 0038 and 0054's seven-argument version, which also takes the route and dates the edit read); re-timing: `bento/src/lib/engine/retime.ts`; day stats: `engine/day-stats.ts`.
- Adding a place: the sheet `add-place.tsx`, the actions `placesForDay`, `addPlaceToDay` and `addCustomStop` in `day-actions.ts`, the free-text key `bento/src/lib/bento-man/custom-stop.ts`, the column `itinerary_items.custom_name` (migration 0036), the check `bento/src/lib/engine/fit.ts`, the search `bento/src/lib/trips/place-search.ts` (on the shared rules in `bento/src/lib/places/name-search.ts`). Tests: `add-place.test.ts`, `engine/__tests__/fit.test.ts`, `trips/place-search.test.ts`.
- Swapping two days: the planner `bento/src/lib/trips/swap-days.ts`, the actions `swap-actions.ts` (`checkSwap`, `swapDays`), the sheet `swap-days.tsx`, the hold `hold-to-swap.ts` and the strip `day-strip.tsx`, the database call `swap_day_plans` (migration 0037). Tests: `trips/swap-days.test.ts`, `swap-actions.test.ts`, `hold-to-swap.test.ts`, `db/swap-days.test.ts`.
- The no-undo warning: the pop-up `swap-warning.tsx`, its rules `swap-warning-gate.ts`, the cookie `no-undo.ts` and `swap-warning-actions.ts`. Tests: `swap-warning-gate.test.ts`, `swap-warning-actions.test.ts`.
- Map links: `bento/src/lib/maps/links.ts`.
- Design: palette, motion and fonts in [design](../20-design/README.md).
- Agent rules: [bento/CLAUDE.md](../../../bento/CLAUDE.md), "Day view (P7)".

Source: spec §13 (P7); `bento/README.md` "The day view".
