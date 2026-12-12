---
type: feature
status: accepted
implementation: shipped
code:
  - bento/src/app/guides/[slug]/page.tsx
  - bento/src/app/guides/tips.ts
  - bento/src/lib/trips/arrival-guides.ts
  - bento/src/components/app-header.tsx
  - bento/src/app/guides/tips-scenes.ts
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

- Each page has a picture under its opening line, then numbered steps, "Good to know", the official pages it comes from and the date they were read, then links to the other pages.
- The picture is Bento Man beside the place the page is about (a ticket gate, a cash machine, a hotel desk). He slides in once when it comes into view and rests, as on the [luggage guide](luggage.md); with reduced motion or no scripts it stays still. It has alt text and no words in it, and the page reads the same without it.
- Japanese to show or say is marked as Japanese (`lang="ja"`), with its sound and meaning.
- It reads the same with JavaScript off. Any other address under `/guides` is a 404.
- The words name no year; only "Checked" does.

## What it doesn't do

- Cover more topics. The wider [Japan tips](../60-direction/japan-tips.md) plan lists them.
- Change Bento Man's prompt or tools.

## Keeping it right

Once a year, and when a rule changes, read the pages in `tips.ts` again, fix the words and move the date. The medicine and visa pages matter most.

## Code and tests

- Words: `copy.guides.tips` in `bento/src/copy/en.ts`. Official pages: `bento/src/app/guides/tips.ts`. Addresses: `bento/src/lib/trips/arrival-guides.ts`.
- Pages: `bento/src/app/guides/[slug]/page.tsx` and `bento/src/app/guides/page.tsx`; tests `bento/src/app/guides/guides.test.ts`.
- Pictures: listed in `bento/src/app/guides/tips-scenes.ts`, alt text as each page's `alt`, files in `bento/public/guides/tips-<page>/` (made with Codex image generation, a base and a cut-out of Bento Man, at most 300 KB each: `scene-assets.test.ts`). The `Scene` component and its motion are described in [luggage](luggage.md).
- The links: `bento/src/components/app-header.tsx` and the home page's header in `bento/src/app/page.tsx`; tests `bento/src/components/app-header.test.ts`.
