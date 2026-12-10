---
type: feature
status: accepted
implementation: partial
code:
  - bento/src/app/guides/luggage/page.tsx
  - bento/src/app/guides/luggage/scenes.ts
  - bento/src/components/guide/scene.tsx
last_reviewed: 2026-12-10
---

# Luggage guide

## Summary

First-time visitors find out late that a big case needs a special seat on some Shinkansen, and that a hotel can send it on to the next one. The page at `/guides/luggage` shows how to do both, in plain words with a picture a section. The design, the owner's decisions and the official sources are in [luggage](../60-direction/luggage.md). Built so far: the page. Not yet: its picture files, and the cards on the Bookings page that link to it.

## User journey

1. Anyone opens `/guides/luggage`; no account is needed. Nothing in the app links to it until the Bookings cards are built.
2. **Is your case big?** (`#size`): add up the case's length, width and height, and see which of three sizes it is.
3. **Book a seat with luggage space** (`#seat`): where to book, the Japanese to show the staff, where the case goes, and the cost of not booking.
4. **Or send it ahead** (`#send`): ask both hotels, when to send it, what to keep, and an example price.
5. The official pages it comes from, and the date they were read.

## Acceptance criteria

- The page opens signed out.
- Every step reads without its picture, and with JavaScript off.
- Each section is an ordered list of two to four steps, with the ids `size`, `seat` and `send`.
- The Japanese phrase is marked as Japanese (`lang="ja"`).
- Every rule and price is from an official page linked at the foot, with "Checked 10 December 2026".
- A picture moves once, when it comes into view, and ends on the resting picture. With reduced motion it never moves.

## What it doesn't do

- Ask for or store the size of a case.
- Cover coin lockers, airport or same-day delivery, or local trains and buses.
- Change what Bento Man says: his prompt and tools are the same.

## Failure behaviour

- A picture that doesn't load leaves an empty panel of the same size; the words around it don't move.
- If any of a picture's files doesn't load, or scripts don't run, the picture stays still.

## Code and tests

- Page: `bento/src/app/guides/luggage/page.tsx`; tests `page.test.ts` beside it.
- Pictures: `bento/src/components/guide/scene.tsx` (`Scene`, reusable for other guides), listed in `bento/src/app/guides/luggage/scenes.ts`, with their motion in `bento/src/app/globals.css` (`.scene-*`); started by `play-in-view.ts` beside it; tests `scene.test.ts` and `play-in-view.test.ts`. Their files are in `bento/public/guides/<name>/`, at most 300 KB a picture (`scene-assets.test.ts`).
- Words: `copy.guides.luggage` in `bento/src/copy/en.ts`.

## Related decisions

- [Luggage: design](../60-direction/luggage.md) (owner decisions, 9–10 December 2026).
- [Japan rules](../30-software/japan-rules.md): the luggage rows.
