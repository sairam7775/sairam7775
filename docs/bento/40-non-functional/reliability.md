---
type: non-functional
status: draft
implementation: partial
code:
  - bento/supabase/migrations/0015_atomic_trip_edits.sql
  - bento/src/lib/bento-man/provider.ts
  - bento/src/app/api/cron/
  - bento/supabase/race-tests/
  - bento/src/lib/maintenance/
last_reviewed: 2027-01-02
---

# Reliability

## Target

| # | Requirement |
|---|---|
| R1 | **No half-applied plan:** accepting a proposal and changing dates are each one database step, refused if the trip changed meanwhile ([proposals and diffs](../10-product/proposals-and-diffs.md)) |
| R2 | **Never show success that didn't happen:** every write's result is checked, and the traveller is told when it failed |
| R3 | **The model failing doesn't break planning:** busy-server errors are retried twice before anything has streamed; quota or lasting overload moves to the next model; the budget running out ends the turn politely |
| R4 | **Account deletion finishes even if analytics deletion fails:** a queued retry runs daily, up to ten times, and the person is told the truth |
| R5 | **A sign-in limiter that can't answer refuses the attempt** (fail closed), so a database problem never removes the limits |
| R6 | A database backup and restore procedure: **none: no backups are taken.** The owner has deferred the decision. Supabase's Free plan has no backups (daily backups are for Pro, Team and Enterprise; point-in-time recovery is a paid add-on), so data deleted or overwritten on live can't be restored ([emergencies → data lost or corrupted](../50-operations/emergencies.md#data-lost-or-corrupted)) |
| R7 | **The owner can pause Bento without a code change:** read-only (plans open, nothing is written) or down (a maintenance page, 503), and a banner on every page, from environment variables alone, so they work when the database is what is down ([deploying → emergency switches](../50-operations/deploying.md#emergency-switches)) |

## How it's checked

- Database functions tested on PGlite before being applied (migrations 0015, 0028, 0029, 0030, 0031; one connection, so two requests truly at once are not exercised).
  - 0030 (`renew_trip_share`): all migrations replayed on one PGlite connection, run as the owner, another account, no account and `anon`, including a forced insert failure and the "until the trip ends" re-check. Two renews were run one after another only: PGlite has one connection, so renews really at the same moment, and a renew meeting a trip deletion, were not exercised.
- Two writes at once: the race bench (`npm run test:races`, [data model](../30-software/data-model.md#two-writes-at-once)) runs them on two connections to a real Postgres with every migration, 20 times each, in CI too.
- Unit tests for the provider's retry and fallback: `bento/src/lib/bento-man/__tests__/provider.gemini.test.ts`.
- The health check: `bento/src/app/api/health/route.test.ts` (up, refusing, throwing, slower than 2 s, once per 5 s however often asked, down, read-only) and the journey's read-only and down runs.
- Migration undos: `bento/supabase/race-tests/undo.test.ts` runs each migration → its undo → the migration again on the bench and compares the schema.
- The switches (R7): `bento/src/lib/maintenance/*.test.ts` (the proxy's answers at each level, every server action run under both levels against a database that throws if touched, every route handler listed against the guard, the crons), `bento/src/components/notices/site-notices.test.ts`, and the journey's runs under `readonly` and `down`.
- `knowledge/checklists/verification.md` (shared knowledge base) for every change.

## Evidence

- Migrations `0015_atomic_trip_edits.sql`, `0016_date_proposals.sql`, `0028_trip_dates_guard.sql`, `0030_renew_trip_share.sql`, `0031_stale_proposals.sql`, `0054_trip_fingerprint.sql`.
- The analytics-deletion retry: `bento/src/app/api/cron/` (Vercel cron, needs `CRON_SECRET`).

## Known gaps

- "Refused if the trip changed meanwhile" holds for writes at the same moment through the functions 0054 adds, which the app calls. Until 0054 is live, the app falls back to the old functions (it tells by the API's answers), and with them a stop added during a route accept or a date change can be saved outside the trip or under the old city, and an older route-only proposal can delete a stop saved since (the race bench asserts these faults of the old functions).
- No backups (R6). Supabase's Free plan takes none ([Supabase: database backups](https://supabase.com/docs/guides/platform/backups); [pricing](https://supabase.com/pricing): automatic backups not included on Free, 7 days on Pro, 14 on Team). It also pauses a project after a week of low activity, with a warning email first; a paused project keeps its data and can be resumed for up to a year ([Supabase: free plan pausing](https://supabase.com/docs/guides/platform/free-plan-pausing)). What to do in each case: [emergencies](../50-operations/emergencies.md).
- No uptime or error-rate target, and no alerting beyond the emails Vercel and Supabase send by default; `/api/health` (200 when the database answers, 503 when it doesn't or while down) is there for a free outside uptime check ([emergencies → nobody noticing](../50-operations/emergencies.md#nobody-noticing)); none is set up.
- A switch (R7) needs a redeploy: a few minutes, not seconds.
- Migrations from before 2 January 2027 have no undo script, except 0057 and 0062 ([deploying → undoing a migration](../50-operations/deploying.md#undoing-a-migration)).
