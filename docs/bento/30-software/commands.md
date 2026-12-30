---
type: overview
status: accepted
code:
  - bento/package.json
  - bento/scripts/
  - bento/e2e/
last_reviewed: 2026-12-30
---

# Commands

Run in `bento/`.

| Command | Does |
|---|---|
| `npm ci` | Install the locked dependencies |
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run typecheck` | Route type generation, then `tsc --noEmit`. Bare `tsc` fails on a clean checkout |
| `npm run lint` | ESLint |
| `npm test` | Vitest, once |
| `npm run test:races` | The race bench: installs its own packages (`supabase/race-tests/package.json`, not the app's), then runs two writes to one trip at once on a throwaway real Postgres with every migration ([data model](data-model.md#two-writes-at-once)) |
| `npm run journey` | One traveller's way through the production build in Chrome, against a fake Supabase (see below) |
| `npm run mascot` | Rebuild Bento Man's animation files after changing the art |
| `npm run map` | Rebuild the [network map](network-map.md) after changing a transit or places seed |

**Before calling a change done:** `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` all pass.

**On every pull request,** GitHub runs lint, typecheck, the tests and the race bench on the merged code (`.github/workflows/bento-checks.yml`), and Vercel runs the build. GitHub also builds the app for production and runs the browser journey on it (`.github/workflows/bento-journey.yml`).

## The browser journey

`bento/e2e/journey.ts` starts a fake Supabase on this computer (`e2e/fake-supabase.ts`: password sign-in, the session check, and reads of rows held in memory, from `e2e/fixture.ts`), then `next start`, then the installed Google Chrome through `playwright-core` (`CHROME_PATH` picks another browser). It checks four things: the home page draws signed out; a trip's address sends a signed-out visitor to sign in; signing in through the form lands on that trip's plan, with its saved stops; and the trip's Bookings page lists its booking. It fails on any error in the browser console, any request that leaves this computer, and anything but a warning on the server's error output.

It needs no keys and reaches no live service: the app is given made-up Supabase keys and no model key, so Bento Man is never called. The Supabase address is built into the app, so build for the fake first:

```
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54329 NEXT_PUBLIC_SUPABASE_ANON_KEY=journey-anon-key npm run build
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54329 npm run journey
```

It refuses any other address, and a build made for one. A failure leaves a screenshot and the server's log in `bento/.journey/` (`JOURNEY_SCREENSHOTS=1` keeps one per step too); in CI they are the run's `journey-failure` artifact. The fake checks no policy, so this says nothing about RLS. A page that reads a table the fixture doesn't hold gets an empty list, and the journey prints the request: add rows to the fixture when a page needs them to draw.

## Scripts

| Script | Does |
|---|---|
| `npx tsx scripts/plan-day.ts [date] [--pin id@HH:MM]` | Plans a day for the owner profile ([engine](engine.md)) |
| `npx tsx scripts/route.ts <from> <to>` | A route over the transit seed, without a database ([transit](transit.md)) |
| `npx tsx scripts/export-places-seed.ts` | Drafted places → `supabase/seed_places_draft.sql` ([curation](../50-operations/curation.md)) |
| `npx tsx scripts/export-transit-seed.ts` | Transit seeds → `supabase/seed_transit.sql` (a test fails if either seed SQL file is out of date) |
| `npx tsx scripts/eval-bento-man.ts [--only id]` | The Bento Man evaluation against a real model (costs quota; ask first) |
| `npx tsx scripts/grant-admin.ts <email>` | Grants curation access (needs the service-role key; ask the owner before using it on the live project) |
| `npx tsx scripts/import-geography.ts [--apply]` | Wikidata enrichment for seeded cities (dry run by default) |
| `npx tsx scripts/import-fx-rates.ts` | Exchange rates |
| `npx tsx scripts/draft-backgrounds.ts` | Drafts place backgrounds with Gemini, within the spend cap |
| `node scripts/render-icons.mjs` | Every logo and icon PNG ([logo](../20-design/logo.md)) |

The docs vault has its own check: `node tools/docs-check/check-docs.mjs` from the repo root.
