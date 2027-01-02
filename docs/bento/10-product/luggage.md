---
type: feature
status: accepted
implementation: partial
code:
  - bento/src/app/guides/luggage/page.tsx
  - bento/src/app/guides/luggage/scenes.ts
  - bento/src/components/guide/scene.tsx
  - bento/src/lib/vault/luggage.ts
  - bento/src/app/trips/[id]/vault/luggage-cards.tsx
last_reviewed: 2027-01-03
---

# Luggage guide and cards

## Summary

First-time visitors find out late that a big case needs a special seat on some Shinkansen, and that a hotel can send it on to the next one. The Bookings page has a card for each change of city where either matters, and the page at `/guides/luggage` shows how to do both, in plain words with a picture a section. The design, the owner's decisions and the official sources are in [luggage](../60-direction/luggage.md). Released 11 December 2026.

## User journey

1. On a trip's Bookings page, under the gaps, a "Worth knowing" card names the move and its date: book a seat with luggage space, or check whether the train is a Shinkansen when Bento couldn't work it out, and the last day to send a bag ahead. **Not a problem** puts it in the list of things set aside, where it can be brought back.
2. **Show me how** opens `/guides/luggage` in the same tab. Anyone can open that page; no account is needed.
3. **Is your case big?** (`#size`): add up the case's length, width and height, and see which of three sizes it is.
4. **Book a seat with luggage space** (`#seat`): where to book, the Japanese to show the staff, where the case goes, and the cost of not booking. A stroller isn't a big case, so it needs a seat here only if the traveller wants the space behind it.
5. **Or send it ahead** (`#send`): ask both hotels, when to send it, what to keep, and an example price.
6. The official pages it comes from, and the date they were read.

## Acceptance criteria

- One card at most for each change of city, on the day the traveller arrives: the seat part when a ride is on a Tokaido, Sanyo, Kyushu or Nishi Kyushu Shinkansen (or the "check" part when the trains aren't known), and sending ahead when the stay being left is two nights or more and there is still time. With neither, no card.
- Cards are never gaps: shown or dismissed, they don't change "Nothing is missing", the count of blocking gaps or Bento Man's tip.
- A dismissal lasts through a date change (key `luggage:<from>:<to>`, kept with the gap dismissals).
- A trip with no dates, or a move already past (by the date in Japan), has no card.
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

- If the trip's state or its trains can't be read, there are no luggage cards and the rest of Bookings works.
- A picture that doesn't load leaves an empty panel of the same size; the words around it don't move.
- If any of a picture's files doesn't load, or scripts don't run, the picture stays still.

## Code and tests

- Cards: what they say is `bento/src/lib/vault/luggage.ts` (pure; tests `vault/__tests__/luggage.test.ts`), shown by `bento/src/app/trips/[id]/vault/luggage-cards.tsx`, with the trains read by `load-luggage.ts`; tests beside both.
- Page: `bento/src/app/guides/luggage/page.tsx`; tests `page.test.ts` beside it.
- Pictures: `bento/src/components/guide/scene.tsx` (`Scene`, reusable for other guides), listed in `bento/src/app/guides/luggage/scenes.ts` (and the tips pages' in `tips-scenes.ts`), with their motion in `bento/src/app/globals.css` (`.scene-*`); started by `play-in-view.ts` beside it; tests `scene.test.ts` and `play-in-view.test.ts`. Their files are in `bento/public/guides/<name>/`, at most 300 KB a picture (`scene-assets.test.ts`).
- Words: `copy.guides.luggage` (the page), `copy.plan.luggage` and `copy.vault.luggage` (the cards) in `bento/src/copy/en.ts`.

## Related decisions

- [Luggage: design](../60-direction/luggage.md) (owner decisions, 9–10 December 2026).
- [Japan rules](../30-software/japan-rules.md): the luggage rows.
