---
type: feature
status: accepted
implementation: shipped
code:
  - bento/src/lib/vault/
  - bento/src/app/trips/[id]/vault/
  - bento/src/app/api/parse-booking/
last_reviewed: 2027-01-01
---

# The booking vault and gaps

## Summary

The traveller keeps their bookings in the trip's **vault** (flights, hotels, trains, tickets, restaurants and anything else), and Bento **names what's still missing**, in plain sentences. Bookings are only ever what the traveller adds: nothing is fetched from an airline or hotel. That removes sign-in with third parties, scraping and most of the security risk in one decision, and leaves the gap detector as pure logic over the traveller's own data.

## User journey

1. **Bookings is a side page; the plan is the main one.** Accepting a route, the first one included, leaves the traveller on the plan, where the next step is planning their days ([proposals and diffs](proposals-and-diffs.md)). After a first route the chat asks once, "Have you booked anything yet, like flights or a hotel?": **Add a booking** opens the form here, open and set to a flight (`?add=flight#add-booking`); the form has no "no kind" state, so its kind choice, **What is it**, is the first thing in it, where a flight chosen for the traveller is seen and changed at once. **Back to planning your days** is at the top of the form's block, on its own line at the left (well above the Ask Bento Man dock on a phone), under the confirmation once saved; both arrivals bring that block to the top of the screen (once more after the page settles if it is still at its top and the traveller hasn't touched, scrolled or pressed a key); back on the plan the chat goes on to the places. The first-visit tour waits for a later plain visit when the page opens onto the form (`?add=`). **Not yet** goes straight on. Either answer is kept (`gap_dismissals`, `bookings:asked`, never a gap), and a trip with bookings isn't asked. They open the vault from the bookings bar on the trip page, under the day strip, and its main button, **Back to planning your days**, right under Bento Man's bubble (near the top on a phone, well above the Ask Bento Man dock), takes them back (the header's "← Plan" does too). An old address from when the first route opened the vault (`?welcome=1&accepted=…`) still opens it, tidied to the plain address.
2. **Bento Man sits at the top** (`bento-man-card.tsx`, `lib/vault/bento-man-tip.ts`): one tip from the most serious gap, and up to three questions for gaps he can help with. A question, or a gap card's **Ask Bento Man**, opens his chat on the same page (beside the vault on a wide screen, as a sheet on a phone) with the question in the box. Nothing is sent until the traveller presses Send. These are page words only: none of them is part of what Bento Man is told. If a proposal accepted in the chat here changes the days or the route, the note under it links to the plan ("See it on your plan →", the earliest day it planned).
3. **Calm until a day is planned** (`lib/vault/calm.ts`). While the trip has no dates or no day has a stop, whatever is already booked (a traveller's own stop counts), the page shows no unbooked night as blocking: no "N blocking" badge, no hatched nights, no gap cards, and a shorter intro. It says "Nothing recorded yet." and that there's no rush, and Bento Man says the same, with what comes first: dates, then the route, then the days. On a route where Bento can't plan any city's days yet, neither says anything waits on planned days: the page lists what's missing two weeks before the trip (the page's city read carries each city's coverage for this). Neither ever says nothing needs booking: the nights are real as soon as there are dates. On a same-day trip (both dates the one day, so no nights) neither mentions nights or beds: they say bookings go here as they are made and that the page lists anything still missing as the trip takes shape. The form keeps the one **Add a booking**. The plan's bookings bar is quiet the same way: "Nothing recorded yet. Add bookings here as you make them.", no count, no red nights. **A trip that starts within 14 days** (`SOON_DAYS`, Japan date, or has started) with dates and nothing booked is never calm, nor is one arriving that soon with no leaving date yet. With something booked it lists it, and the words say the bookings are kept and what the page lists as the trip takes shape, never "Nothing recorded yet" (the plan's bar says how many are kept), and a booking whose dates all fall outside the trip's says "These dates are outside your trip." under it (a flight or a ride gets a day's grace either side: the flight there may leave the day before, the one home land the day after). Once a day has a stop the ribbon and the gap cards are back as below. The gaps are still worked out the same way all along; only how the pages show them waits. If the days or the bookings couldn't be read, or the check couldn't read everything, the page is never calm on a guess and shows as below, saying so.
4. They add a booking: type it in, or paste a confirmation and let Bento fill the form for them to check.
5. A ribbon shows one bar per night, solid where covered and hatched where not. Under it, sentences such as: "You have nowhere to sleep on the night of 26 November. Your Kyoto hotel runs through the 25th and the next booking starts on the 27th." With no dates, the ribbon says there are no nights to cover yet, with **Add dates**, which opens the plan's edit panel. A same-day trip (dates set, arriving and leaving the same day; `sameDay` on the gap report) has dates and simply no nights: the ribbon says "You arrive and leave on the same day, so there are no nights to cover." with no link, and neither Bento Man's tip nor the plan's bookings bar asks for dates (with nothing missing, they say no night needs a bed). A trip with an arrival date but no leaving date yet (the form allows it; `arrivalOnly` on the gap report) has no nights because they can't be counted, not because it has no dates: the ribbon says "This trip has an arrival date but no leaving date yet, so its nights can't be counted." with the same **Add dates**. While its arrival is more than 14 days away the pages are calm (step 3): Bento Man's tip says the leaving date comes next, and the plan's bookings bar shows its calm line ("Nothing recorded yet. Add bookings here as you make them.", or how many bookings are kept). Once the arrival is 14 days away or less they are never calm, as for any trip: the tip and the bar name the most serious gap first (no flight, while none is booked) and, with nothing missing, ask for the leaving date, never for dates. These are page words only: nothing Bento Man is told changes.
6. They can drag a booking into one of its days, where it sits as a fixed block at its booked time.
7. A gap they've seen and chosen to live with can be dismissed. It's kept, not deleted.
8. Under the gaps, **luggage cards** say what to know about a big case on each change of city ([luggage](luggage.md)). They aren't gaps: they never count as something missing, and they can be dismissed and brought back the same way.

## Acceptance criteria

- **Three things must stay covered:** every night needs a bed, every city change needs a way to get there, every timed-entry place needs a ticket. An unbooked city change is worth knowing, no more: by train it is usually fine to leave, while a journey the plan makes by air says to book the flight early. Its "Add a booking" opens the form with both cities chosen. A flight between two cities doesn't count as the traveller's flight to or from Japan, so the reminder about those stays, unless it is on the trip's first or last day, or the night either side, or lands on the first day: that is taken for the flight in or home (one ticket with a connection, say).
- **Gap severity:**
  - **blocking:** the trip doesn't work (a night with no bed; a required ticket not held, whatever its window);
  - **closing:** a recommended booking's window is running out;
  - **worth knowing:** probably fine.
- The detector tells "never needed a booking" from "not booked yet". A temple with no ticket isn't a gap.
- Consecutive uncovered nights are one gap per city, not one per night; a run crossing cities is split, so each names its city.
- "Today" is the date in Japan (`tokyoToday`, `bento/src/lib/japan-date.ts`), so a day turns over at midnight there, not at 9am.
- A gap's key is stable between runs, because dismissals are stored against it.
- Whether a booking covers a place's ticket uses one shared rule for the gap detector and the planner, so they never disagree: a linked place, or an activity that day whose title contains the place's name. Never "any ticket that day", and never a bed or a flight, even one saved with a place. A ride counts only when it is linked, for a sightseeing train that is itself a planned stop.
- A ticket card's "Add a booking" shows a ticked box, "This is the ticket for …". Only while it is ticked is the booking saved as that place's ticket. A pasted confirmation unticks it, since it may be for another place; the traveller can tick it again. So does changing the kind to a ride.
- **"Saved" means the database said so.** A save, or putting a booking in a day or taking it out, that changed no row says the booking is gone.
- A cost is read as `12,500` or `12,500.50` (`vault/amount.ts`). Anything else, `12.500` included, is refused with a message, never dropped or guessed.
- **A booking that no longer matches the plan** (two days swapped, a stop moved): a dated booking that holds a planned stop's ticket by the shared rule, asked on the booking's own date, while that stop is planned only on other dates. One gap per booking and stop, each matched place judged on its own, key `booking-moved:<booking>:<place>:<the stop's date>`, so a dismissal sticks and the gap goes once the stop is back on the booking's date (worked out from the data on every read; no column). Always worth knowing: a visit with no ticket on its new date already has the blocking "needs a ticket" card, and one a new ticket covers isn't blocked, so there is one blocking card per problem. It reads "Kiyomizu-dera ticket is booked for 24 November, but Kiyomizu-dera is now on 26 November." and the booking is marked in the Bookings list and in the day box (on its date and on the stop's new one). The booking itself is never changed or moved; a stay is never counted.
- **The flight in sets the first day's start.** A flight from abroad that lands on the trip's first day, or a booked ride into the first city that day, keeps the planner from putting a stop before it gets in plus the time to reach the city (2h 30m after a flight, then the train on if it lands in another city; 45 min after a ride), and the day says so, or that the day is for arriving when nothing fits after it. The day box, "Add a place", the swap and the download say when a stop is before it. Which booking counts is read from its kind, dates and cities, never its title. With no time on the booking, nothing is assumed: the day is planned as usual and asks for the time. A start the traveller names stands. Details: [engine](../30-software/engine.md), "The first day's booked arrival".
- A booking can only be planned on a date it covers. A stay sits in every day it covers (check-in, staying, check-out); an overnight flight sits in both days.
- An unknown time is shown as a date alone, never as midnight.
- A date field is never narrower than a whole date: where the form is narrow, its time field moves under it.

## What it doesn't do

- Fetch bookings from anywhere, or connect to airline or hotel accounts.
- Show a booking reference in lists (they're masked, such as `•••902`), or put a stored one in a model prompt or a log.

## Failure behaviour

- Without the encryption key configured, the vault still saves everything except the reference, and says so. It never stores a reference in the clear.
- **If the plan's days or places can't be read,** the ticket checks can't run. The page keeps what it did find and says "Bento couldn't check everything." with **Try again**. Neither the page, Bento Man's card nor the plan's bookings line says that nothing is missing (`GapReport.incomplete`, `bookingsBarLine`).
- **If the trip, its bookings or the chat can't be read,** the page is "That didn't load." with a retry, never "not found": only a trip that isn't there, or isn't theirs, is a 404 (`foundTrip`, `lib/trips/found-trip.ts`).
- A pasted confirmation that can't be read leaves the form for the traveller to fill. Bento saves nothing until they press Save.
- Beside **Read it** (and tied to it for screen readers) a note says what pressing it does before it is pressed: what Bento takes out first, that the rest, names included, goes to Anthropic (Claude) to fill in the form, that the reader sees nothing else of the trip, that anything else can be deleted from the paste first, and, after "Bento saves nothing until you press Save", to check each field because the reader can misread an email. Its words match the privacy page's and `redact.ts` (`copy.vault.form.readNote`, `src/copy/ai-notices.test.ts`). It says "Bento saves nothing", never "nothing is saved": what Anthropic keeps under its own terms isn't stated here.
- A save that is refused or fails says why beside the button, and everything typed stays in the form. If the answer never comes back (offline, signed out, the database too slow), Bento says it couldn't confirm the save and to check in another tab first, because it may have been saved (`send-booking.ts`).
- Changing the form or the pasted text while a confirmation is being read stops that reading: its answer fills nothing in, and the form says so. Save waits while one is being read.

## Safety

- References are encrypted at rest (AES-256-GCM, a random nonce per record), decrypted only to show the traveller their own booking.
- A pasted confirmation is first stripped of **labelled** references, emails, phone numbers and long card or ticket numbers (`redact.ts`). This is best effort: an unlabelled reference can still reach the model, and the reader accepts one it finds. It's read by a model call with **no tools, no trip state and no history**, so a malicious paste has nothing to steer. The result is checked against a schema and only fills a form the traveller reviews.
- **Stored** references never go into a prompt or a log. Text the traveller types into the **chat** isn't redacted, so a reference pasted into the chat reaches the chat model.

More in [privacy](../40-non-functional/privacy.md) and [security](../40-non-functional/security.md).

## Code and tests

- Gap detection (pure, tested): `bento/src/lib/vault/gaps.ts` (the booking-moved gap and its notes, `movedBookingNotes`: `vault/__tests__/booking-moved.test.ts`); the shared ticket rule: `vault/match.ts`. Reads that fail: `vault/store.test.ts`, `app/trips/[id]/vault/gap-list.test.ts`.
- Encryption: `vault/crypto.ts`; redaction before parsing: `vault/redact.ts`; the reader: `vault/parse.ts`.
- The form's rules (pure, tested): `bento/src/app/trips/[id]/vault/booking-draft.ts`; its saves: `vault/actions.ts`, tested in `src/app/__tests__/booking-saves.test.ts`.
- Agent rules: [bento/CLAUDE.md](../../../bento/CLAUDE.md), "The vault (P8)".

Source: spec §11; `bento/README.md` "The vault"; the progress history, "What P8 actually holds".
