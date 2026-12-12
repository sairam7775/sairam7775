---
type: feature
status: accepted
implementation: shipped
code:
  - bento/src/app/guides/[slug]/page.tsx
  - bento/src/app/guides/tips.ts
  - bento/src/lib/trips/arrival-guides.ts
  - bento/src/components/app-header.tsx
last_reviewed: 2026-12-12
---

# Japan tips pages

## Summary

A short public page for each step of the [arrival checklist](arrival-checklist.md), saying how to do it. Anyone can open them, with no account. `/guides` lists them all, with the [luggage guide](luggage.md).

They're general help, so they're reachable from anywhere, whatever the trip:

- **Guides** in the shared signed-in header, on every page that uses it, the trips list included (not the print page, which has its own controls). Beside a back link on a phone it's a book icon, named for screen readers, as Settings is a gear; on the trips list it's the word.
- **Guides** on the home page, signed in or out.
- "Show me" on each step of a trip's arrival checklist, straight to that step's page.

| Page | Checklist step |
|---|---|
| `/guides/visa` | Check whether you need a visa |
| `/guides/arrival-forms` | Fill in your arrival forms online |
| `/guides/medicines` | Check your medicines are allowed |
| `/guides/phone-data` | Sort out your phone's data |
| `/guides/train-cards` | Get a train card |
| `/guides/cash` | Take out some yen |
| `/guides/airport-to-hotel` | Plan the way to your first hotel |
| `/guides/passport` | Carry your passport |

## Acceptance criteria

- Each page has numbered steps, "Good to know", the official pages it comes from and the date they were read, then links to the other pages.
- Japanese to show or say is marked as Japanese (`lang="ja"`), with its sound and meaning.
- It reads the same with JavaScript off. Any other address under `/guides` is a 404.
- The words name no year; only "Checked" does.

## What it doesn't do

- Have pictures yet. The owner's rule for how-to pages is animated pictures of Bento Man, as on the luggage guide.
- Cover more topics. The wider [Japan tips](../60-direction/japan-tips.md) plan lists them.
- Change Bento Man's prompt or tools.

## Keeping it right

Once a year, and when a rule changes, read the pages in `tips.ts` again, fix the words and move the date. The medicine and visa pages matter most.

## Code and tests

- Words: `copy.guides.tips` in `bento/src/copy/en.ts`. Official pages: `bento/src/app/guides/tips.ts`. Addresses: `bento/src/lib/trips/arrival-guides.ts`.
- Pages: `bento/src/app/guides/[slug]/page.tsx` and `bento/src/app/guides/page.tsx`; tests `bento/src/app/guides/guides.test.ts`.
- The links: `bento/src/components/app-header.tsx` and the home page's header in `bento/src/app/page.tsx`; tests `bento/src/components/app-header.test.ts`.
