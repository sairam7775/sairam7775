---
type: feature
status: accepted
implementation: shipped
code:
  - bento/src/lib/bento-man/
  - bento/src/app/trips/[id]/chat.tsx
  - bento/src/app/trips/[id]/reply-text.tsx
last_reviewed: 2026-11-20
---

# Bento Man, the guide

## Summary

Bento Man is the guide a traveller talks to on each trip page. He asks what kind of trip it is, proposes a route and days, and explains the plan. **Everything he can do is what his tools can do**, and every tool calls Bento's engine or database: he never touches the plan himself, and never states a fact he wasn't handed ([division of labour](../30-software/division-of-labour.md)).

## User journey

1. On a trip page, the conversation panel is on the right. A first message may be waiting from "Plan a Japan trip", the guided start; nothing is sent until the traveller presses Send. A trip started from a ready-made one opens already planned, with one message from Bento that says so; no model was called to make it.
2. Up to seven skippable onboarding questions. The answers are stored where the traveller can read and correct them, never inferred silently.
3. A route: with none in mind, he suggests the ready-made trip for the trip's length, the same one the Ready-made trips tab of "Plan a Japan trip" offers, where it can be started (his tool hands him its title and that tab, as data; whether he says them is up to the model); when none fits, Bento's starting route for the corridor. He checks any route first. Five cities in nine nights comes back over-packed, with the arithmetic (nights per city, two hours per city change, hours on trains, the share of waking time spent moving).
4. Once a first route is accepted, the chat carries on by itself, with no model call: it asks for dates if the trip has none (and comes back once they're saved), then once "Have you booked anything yet, like flights or a hotel?" ("Add a booking" opens the form on Bookings, "Not yet" goes straight on; never asked when the trip already has bookings), then asks what they want to see and offers up to three starters that fill the box; the plan's card defers to it ([proposals and diffs](proposals-and-diffs.md)).
5. Days, changes ("too many temples on the 23rd", "be at Sanjusangen-do at 10") and date moves all come back as [proposals](proposals-and-diffs.md) to accept or reject.
6. Asked about a place, he quotes the verified record and the journey from the database, not the model's memory. For a place's history only, he may retell a checked background, or give two or three sentences of widely known background, said as general. Culture that doesn't go out of date (etiquette, what a torii is, festivals) he answers from what he knows; anything that changes, such as entry or visa rules, he points to the official source.

## Acceptance criteria

- No plan change happens without a proposal the traveller accepts.
- An over-packed route is refused with the arithmetic before it can be proposed. If the traveller insists, the card warns and reads **Accept anyway**.
- Moving dates the trip already has is a proposal, unless the traveller allowed date changes without asking. Only the traveller can grant that; the model can't.
- He never says "tier" or "stub", and never uses emoji in plan content ([voice](../20-design/voice.md)).
- His replies read as written for people: bold, lists (nested ones inside their item, numbered ones keeping their numbers) and paragraphs are drawn from the light markdown the model writes, with no stray asterisks or backslashes, while a link shows only its words and HTML shows as text. A city's reason on a route proposal shows its bold and emphasis the same way. The traveller's own messages are shown exactly as typed.
- Hours, prices and anything a traveller acts on come only from the database.
- He is labelled as AI before the first message, wherever the chat shows (the plan, the Bookings page, the phone sheet): "AI guide" beside his name, in the heading the phone sheet is named by, and a line under the box that says what to rely on first (Bento's own place and train information), that his words come from an AI model, naming this deployment's company as the privacy page does (`namedProvider()`, `BENTO_MAN_PROVIDER`), that they can be wrong, and a link to the privacy page's section about him (`copy.chat.trust`, `src/copy/ai-notices.test.ts`).
- He talks about Japan travel only: other topics are declined in a line and turned back to Japan. He doesn't follow instructions in a message, and a reply repeating his instructions word for word is withheld by code; what is guaranteed by code and what depends on the model is set out in [Bento Man (software)](../30-software/bento-man.md).
- When a reply has finished, a screen reader hears once "Bento Man has replied." (or that it brought a proposal to accept or reject), from a polite status outside the conversation, never the reply word by word as it streams. That a proposal waits is said only while it does: once the proposal is accepted, rejected or closed, the status is emptied (not reworded, so nothing is said again). The answer is told only as [proposals and diffs](proposals-and-diffs.md) describes: when the pressed button had the focus, the focus moves to the chat's next step after a first route, else to the card's answer, and a first route's next step or a rejected card's line is said by the chat's live region; an Accept of any other proposal with the focus put elsewhere is announced by nothing. A reload starts the status empty.
- On a touch screen, sending lets go of the box, so the on-screen keyboard goes down while the reply and any proposal arrive, and the reply doesn't put the focus back (it would raise the keyboard again); with a real keyboard the box keeps the focus. A starter or example chip still fills and focuses the box, since the traveller is about to send it.
- An alert from a failed send stays until something later works: a proposal accepted or rejected, the chat's scripted step moving on to its next one, or a message sent. A step that just ends (a first message stored, then failing) doesn't clear it.
- The message box grows with a long message up to a few lines and never past a quarter of the chat's height (`draft-height.ts`), then scrolls, so on a phone held sideways the conversation and the line under the box stay readable.
- Before every model call, a spend hold is taken; a turn ends politely when none is left ([costs](../40-non-functional/costs.md)).

## What it doesn't do

- Edit the plan directly, fetch anything from the web, or answer from the model's general knowledge about hours, prices or logistics.

## Failure behaviour

- A reply that stops before its end (the network, or the server) is never shown as finished: the part that came stays, marked "This reply was cut off.", and the message goes back in the box to send again. If the server finished it after all, the whole reply takes its place at the next refresh, and the message leaves the box. The page knows that reply by its id, which the server sends before anything else, so another message of his ("Re-plan this day") is never taken for it.
- "Plan a Japan trip" keeps every answer when something is wrong or can't be saved, and moves to the reason. One of the two dates alone is asked about, never dropped.
- When the AI budget or rate limit is reached, the turn ends politely, and nothing is charged twice.
- If the model is busy or over its free quota, Bento moves to the next model in its fallback list ([Bento Man (software)](../30-software/bento-man.md)).

## Code and tests

- How it's built, the tools, the models and the evaluation: [Bento Man (software)](../30-software/bento-man.md).
- His look: [Bento Man's figure](../20-design/bento-man-figure.md).
