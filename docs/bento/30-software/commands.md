---
type: overview
status: accepted
code:
  - bento/package.json
  - bento/scripts/
  - bento/e2e/
last_reviewed: 2026-12-31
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
| `npm test` | Vitest, once (`src/**/*.test.ts` and the journey's own `e2e/**/*.test.ts`) |
| `npm run test:races` | The race bench: installs its own packages (`supabase/race-tests/package.json`, not the app's), then runs two writes to one trip at once on a throwaway real Postgres with every migration ([data model](data-model.md#two-writes-at-once)) |
| `npm run journey` | One traveller's way through the production build in Chrome, against a fake Supabase (see below) |
| `npm run mascot` | Rebuild Bento Man's animation files after changing the art |
| `npm run map` | Rebuild the [network map](network-map.md) after changing a transit or places seed |

**Before calling a change done:** `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` all pass.

**On every pull request,** GitHub runs lint, typecheck, the tests, the race bench and the browser journey (on a production build, with today's content policy and with the stricter script policy enforced) on the merged code (`.github/workflows/bento-checks.yml`), and Vercel runs the build. Main accepts a change only when the `bento` check passes, and that check waits for every one of those parts, the journey included.

## The browser journey

`npm run journey` (`bento/e2e/journey.ts`) builds the app for production, starts a fake Supabase on this computer (`e2e/fake-supabase.ts`: password sign-in, the session check, and reads of rows held in memory, from `e2e/fixture.ts`), then `next start`, then the installed Google Chrome through `playwright-core` (`CHROME_PATH` picks another browser). Its steps: the home page draws signed out; a trip's address sends a signed-out visitor to sign in; signing in through the form lands on that trip's plan, with its saved stops; there, at a phone's 411×801, the first-visit tour waits until the analytics banner is answered (a real tap on No thanks, which fails if anything covers it), then starts; Bento Man's chat says he is an AI guide, with its line and privacy link, before any message; the plan's link opens the Bookings page, which lists the booking; the plan and the Bookings page are each loaded whole as well, so their hydration is checked; and the booking form's "Read it" is described by its note. On the way it checks what only a browser shows: the Edit trip button, held down with the mouse, tints and sinks to 97% and lets go when released off it (so nothing is clicked), and the built stylesheet gives the press tint a plain fallback of none, never a solid fill; the tour's card keeps its buttons on screen as the window turns from landscape to portrait and back, on a step that points at something and on one that doesn't; a mouse drop of the first stop on the last sends the order with it last (the day's fingerprint is then spoilt on its way, so the server refuses it as from an older day and nothing is written); "Add a place" offers nothing from its last opening while its read of the day is held back; a made-up reply, answered in the browser, is announced once per reply over two replies; choosing "Add … as your own stop" from the keyboard moves focus to the length field, and Escape gives it back to Add a place; a seven-line message on a phone held sideways (568×320) leaves the conversation room; with the window at a Pixel 10's 411×801 and an on-screen keyboard leaving 461 px (played by shrinking `visualViewport`, as Chrome on Android and Safari on iPhone report one; no real keyboard opens), the chat box, Send, Close and the small print under the box, and Add a place's search and its "as your own stop" offer, are all above the keyboard; and a booking's date fields are wide enough for a whole date at 1024 px. It also checks, at 360×740 and 412×915 and held sideways at 740×360 and 844×390, on the plan, an undated plan, Bookings and Bookings opened onto the form, that no link, button or field whose centre is on screen rests under the Ask Bento Man dock (by touch point, with `elementFromPoint`), that the page's scroll padding is at least the dock's height, that with a keyboard played up the dock steps below the page (and back, with nothing on the page moving), and that scrolled to the end the page's last lines end above it; that a first route arriving as a made-up reply (stored in the fake as `/api/chat` stores a turn) has the reply status say a proposal waits until Accept and say nothing after it, or after a reload; that Accept on a first route (and Not yet after it) moves the focus to the chat's next step, whose accessible name (read from Chrome's accessibility tree) is the question itself, without the live region saying it again (and no longer holding the bookings question once Not yet moves the focus on), and Reject (on a fourth fixture trip) to the card's header, named "Rejected: " and the proposal, clearing the alert a cut-off send left, with the line on what to say instead said once and its starter only filling the box, and not said again when a send after it is cut off before a word and the card comes back (the live region watched for 1.5 s after the refresh); that a desktop keeps the chat box focused after a reply; and, in a touch-only phone context (no mouse), that after Send (by tap; in Chrome a tap moves the focus anyway, and Safari on iPhone's tap path is not covered) and after the keyboard's Enter the box doesn't have the focus, and the reply doesn't put it back, while a starter still focuses it, and that focusing a field on the page moves the dock aside, a played keyboard closing with the field still focused brings it back, typing again moves it aside, and leaving the field brings it back. After that it loads Settings and its Personal, Appearance and Privacy pages, the privacy, terms, cookies and about pages and the guides, the trip's print page, a shared trip (the fake's `shared_trip` answers the fixture's `SHARE_TOKEN`) and the plan in the dark theme; then, in a second browser, a visitor taps Allow on the home page and posthog-js starts (it must try to send something; its requests to `/ingest` are stopped in the browser, and the console errors that causes are expected there, but a content-policy violation still fails).

It fails on:

- an error in the browser console or an uncaught one, hydration errors (React #418 and its kin) included;
- a content-policy violation, seen in the page (one only reported, in report-only mode, too), and it waits for the browser's reports to reach the server before judging;
- the wrong policy headers for its mode (below), or a script on a page without that request's nonce;
- a request from the browser to anywhere but the app;
- a network connection from the build or the server to anywhere but this computer (`e2e/offline.mjs`, loaded into both), such as the analytics proxy or a model. It covers fetch, http, https, net and tls (and so Next's rewrite proxy), and lets through only this computer's addresses and local sockets that name nothing but a path; `e2e/offline.test.ts`, run with `npm test`, checks each way in a child Node without contacting anything outside (until 31 December 2026 an `http` or `https` request slipped past it, because Node passes those a `path` too);
- anything but a warning on the server's error output;
- a read naming a column, in `select`, an embedded table or a filter, that the fixture's rows for that table don't have (a table the fixture holds no rows for can't be checked).

The build and the server get only made-up values: Supabase's address and keys for the fake, a booking key made for each run, a made-up analytics key (so the consent question is asked, as live; the journey answers No thanks, so PostHog is never downloaded) with `BENTO_ANALYTICS_PROXY=off`, which builds the app without its `/ingest` proxy to PostHog (`next.config.ts`): the journey checks that `/ingest` answers 404 from the app before it starts, and stops and reports any request to it from the browser, so not even a served build, tapped "Allow" on a phone, can send anything to PostHog, and no model or email key, so Bento Man is never called. They never read `bento/.env.local` or the other `.env` files, locally too (Next.js is told the environment is already loaded; the journey checks first that Next.js still honours that). The build it leaves in `.next` is the journey's, so build again before using `npm start`.

`JOURNEY_CSP=enforce npm run journey` runs it all with the stricter script policy enforced (`BENTO_CSP_STRICT`, [security](../40-non-functional/security.md)), and `JOURNEY_CSP=report-only` with it only reported beside today's; unset, it runs with today's policy only, as live, and checks that no nonce or report-only policy is sent. Before the browser starts, each mode fetches four pages and checks the headers (one enforced policy; in a strict mode, a nonce and no `'unsafe-inline'` in its `script-src`), that every `<script>` carries that request's nonce, and that no nonce repeats. Pull requests run the journey twice, side by side: unset and `enforce` (a matrix in `bento-checks.yml`), and the `bento` check needs both. Run `report-only` by hand when a change touches the proxy or the policy.

`JOURNEY_SERVE=1 npm run journey` builds and serves the same way but opens no browser, so the build can be checked by hand, for example on a real Android phone through `adb reverse`; it prints the trip's address and the made-up sign-in, and Ctrl+C stops it. `JOURNEY_APP_PORT` and `JOURNEY_SUPABASE_PORT` change the ports (3417 and 54329). Checking presses on that build in Chrome's phone emulation: use touch taps only. One mouse click on the page stops `:active` showing on later touch taps until the page is reloaded, so a check that mixes the two sees nothing and wrongly reports no feedback. A quick tap shows its pressed look when the finger lifts; a held touch shows it after Chrome's press delay (about 180 ms in emulation).

**It can't hang.** Nothing in the journey waits without a limit (`e2e/processes.ts`, tested by `e2e/processes.test.ts`). The build and each `next start` run in their own process group. A stop (each restart for the emergency switches, and the end of the run) sends SIGTERM, kills the whole group if the server is still up 10 s later, then waits up to 10 s for the port to close, and fails the run naming the server if it still won't go. That matters because `next start` answers SIGTERM by closing its HTTP server and exits only when every connection has closed: Node never counts a connection that hasn't sent a whole request as idle, and closing the server turns off the timer that would have timed it out, so one connection a browser opened and didn't use keeps the old server running for as long as the browser holds it (the journey's build, still running 30 s after SIGTERM, exited within 10 ms of the client letting go), and a busy one keeps it until 5 s after its last answer. The journey used to wait for the exit without a limit, and in CI it hung after the banner step until GitHub cancelled the job at 10 minutes; now the run prints `note: the app server didn't exit within 10 s of SIGTERM …` and carries on with the same checks. Node's own requests from the journey give up after 20 s, and closing Chrome at the end gets 15 s (a Chrome slow to close, seen once in ten runs on a heavily loaded computer, is a note, not a failure, since every check is done; it is killed as the journey exits). The whole run, build included, has `JOURNEY_DEADLINE_MS` (6 minutes, inside the job's 10): past it, the journey says which step or phase it was in, prints the server's last 40 lines (and saves its log) and fails. However it ends, passed, failed, past the deadline, or stopped by Ctrl+C or SIGTERM, it leaves no `next` server, build worker or Chrome running (Playwright kills Chrome when the journey exits). In CI, don't read the server's absence from GitHub's "Terminate orphan process" list as proof it had exited: the runner appears to find leftovers by an environment variable of its own, and the journey starts the server with a clean environment without it.

A failure leaves a screenshot and the server's log in `bento/.journey/` (`JOURNEY_SCREENSHOTS=1` keeps one per step too); in CI they are the run's `journey-failure-off` or `journey-failure-enforce` artifact. A page that reads a table the fixture doesn't hold gets an empty list, and the journey prints the request: add rows to the fixture when a page needs them to draw.

What a green run doesn't prove: anything the database decides (RLS, constraints, triggers, the functions behind a write: the fake checks no policy and keeps no write); that the fixture's columns and embedded rows match the real schema (it checks only that pages ask for columns the fixture has); pages and actions beyond these steps, the chat's replies included; real phones (a resized desktop Chrome is not one), other browsers and screen readers.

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
