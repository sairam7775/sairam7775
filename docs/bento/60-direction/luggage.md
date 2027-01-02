---
type: overview
status: accepted
last_reviewed: 2026-12-10
---

# Luggage: design (Q8)

Answers [open question](../00-start/open-questions.md) Q8: big cases on the Shinkansen, and sending bags ahead. Facts are as of 10 December 2026 (main at `d237efc`).

## Why

First-time visitors find out about two luggage rules too late ([Japan rules](../30-software/japan-rules.md)): a big case needs a special seat booked ahead on some Shinkansen, and a hotel can send a case on to the next one. Bento knows each change of city and the trains it uses, so it can say so on the right date.

## Owner decisions (9–10 December 2026)

1. **Don't ask about bags.** Nothing new is stored; the note is worded "if you have a big case".
2. **Cards on the Bookings page,** one per change of city, which the traveller can dismiss.
3. **Each card links to a page that shows how it's done,** with pictures of Bento Man.
4. **Pictures:** rich, animated pictures of Bento's characters, for this and later how-to pages, made with whichever image tool gives the best result. Gemini's image models refused the key's free quota, so Codex makes them.
5. **Animation:** separate layers moved by the page, not video.

## Goals

- For each change of city, say whether a Shinkansen with the big-case rule is on the way, and when bags can be sent ahead.
- One page that a first-time visitor can follow without knowing any Japanese.

## Non-goals

- Asking for or storing case sizes.
- Bento Man answering luggage questions. His prompt and tools don't change.
- Coin lockers, airport delivery, same-day delivery, and bags on local trains and buses.

## Anti-goals (a failure even if it works)

- Saying a change of city has no Shinkansen when Bento couldn't work out its trains.
- A rule or price without an official source and the date it was read.
- Luggage notes making a fully booked trip look as if something is missing.
- A picture needed to understand a step: the words alone must be enough.

## What the official pages say (read 10 December 2026)

| Fact | Source |
|---|---|
| Length + width + height over 160 cm and up to 250 cm needs a seat with an oversized baggage area, on the Tokaido, Sanyo, Kyushu and Nishi Kyushu Shinkansen. Over 250 cm can't be brought. | [JR Central](https://global.jr-central.co.jp/en/info/oversized-baggage/) |
| The seat costs no more than an ordinary reserved seat. Without one, the fee is ¥1,000. Unreserved cars don't have these seats. | JR Central |
| Book online, at a reserved-seat ticket machine or at a JR ticket office. With a JR Pass, ask at the office. | JR Central |
| Online, these seats can be booked from one month before travel, and not by the earlier pre-sale request. | [smartEX](https://smart-ex.jp/en/entraining/oversized-baggage/) |
| 160 cm or less needs no booking. | JR Central |
| The oversized baggage rules don't apply to strollers; one needs a seat here only to use the oversized baggage area (read 2 January 2027). | JR Central |
| Both hotels must agree: the first must be able to send the case and the second to receive it. It should arrive at least a day before the stay there begins. | [Yamato FAQ](https://faq-en.kuronekoyamato.co.jp/app/answers/detail/a_id/6074/) |
| Delivery is as early as the next day. Price depends on size and distance; a 160-size case from a Tokyo Station counter to a Kyoto hotel is from ¥3,160. | [Yamato](https://www.global-yamato.com/en/hands-free-travel/) |

The original spec's ¥2,000–2,500 is out of date. Yamato's "a day before the stay" matters: the case has to leave about two days before the traveller does, so they need a small bag for those nights.

## Approaches considered

1. **Cards on the Bookings page (chosen).** Dismissible, dated, and where the spec put it.
2. **A note on the train in the day plan.** Seen at the right moment, but can't be dismissed and repeats on every move.
3. **A section in the "Passes and money" card.** Cheap, but hidden in a card about money.

Pictures: drawing in code (exact but plain) and paid video clips (richest, but they cost money) were turned down for generated layers.

## The design

### Cards

One card per change of city: each pair of neighbouring stays (cities with at least one night), dated the day the traveller arrives. Trains come from the existing route calculation between the two cities, through any zero-night stop between them.

The card has up to two parts, worked out separately. With neither, there is no card.

| Part | Shown when |
|---|---|
| Big-case seat | A ride on the way is on a Tokaido, Sanyo, Kyushu or Nishi Kyushu Shinkansen |
| "Check whether your train is a Shinkansen" | The trains couldn't be worked out |
| Send it ahead | The stay being left is 2 nights or more, so the case has time to arrive the day before the traveller |

Sketch:

> **WORTH KNOWING**
> **Kyoto → Hiroshima, 24 Nov: got a big case?**
> This trip uses the Sanyo Shinkansen. A case over 160 cm (length + width + height) needs a seat with luggage space, booked ahead at no extra cost. Or send it ahead from your hotel, by 22 Nov.
> [Show me how]   Not a problem

- **Separate from gaps.** Luggage cards use the gap card's look and the same dismissal, but sit in their own list after the gaps. They don't count towards "nothing missing", the trip page's bookings bar or Bento Man's tip on this page.
- **Dismissal key:** `luggage:<from>:<to>`, so it lasts through a date change, like the existing `move:` key. No migration.
- **A trip whose end date has passed, or that has no dates,** shows no cards.
- **A failed read** leaves the cards off and the page works.

### The page: `/guides/luggage`

Public, like `/about`. Words live in `src/copy`. Three sections, each with one picture and two to four short steps:

1. **Is your case big?** Add length, width and height. 160 cm or less: nothing to book. 161–250 cm: book the seat. Over 250 cm: it can't go on.
2. **Book a seat with luggage space.** Where to book; the Japanese to show staff (特大荷物スペースつき座席); put the case behind the last row; ¥1,000 without one.
3. **Or send it ahead.** Ask both hotels; send it about two days before you move; keep a small bag; the example price.

It ends with the sources and "Checked 10 December 2026". "Show me how" opens this page in the same tab.

### Pictures

Each scene is a fixed picture plus one or two cut-out layers, made with Codex from the approved Bento Man.

| Scene | What moves |
|---|---|
| Measuring the case | The tape runs up the case; Bento Man leans in |
| Last row of the train | The case rolls into the space behind the seat |
| Hotel desk | The case slides across to the staff; Bento Man waves |

- Plays once when it comes into view, then rests, like the mascot (WCAG 2.2.2). With reduced motion, only the resting picture shows.
- CSS only, no new library. At most 300 KB a scene. Each scene has alt text and no text in the picture.
- The scene component is reusable, for later how-to pages.
- The owner sees scene 1 moving before scenes 2 and 3 are made.

## Order of work

1. **PR 1:** the page and its pictures. No trip data.
2. **PR 2:** the cards, linking to it.

## Testing

- Cards: failing tests first, for each part and their combinations, plus a zero-night stop, dismissal, no dates, a past trip, and that gap counts and Bento Man's tip don't change.
- Page: opens signed out; light and dark; 390 and 1280 px; reduced motion; contrast.
- Live: the test account's trips, on Bookings.

## Left to the builder

File names, exact layer splits and final wording, within the above.
