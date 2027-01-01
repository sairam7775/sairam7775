---
type: feature
status: accepted
implementation: shipped
code:
  - bento/src/lib/bento-man/diff.ts
  - bento/src/app/trips/[id]/proposal-card.tsx
  - bento/supabase/migrations/0015_atomic_trip_edits.sql
  - bento/supabase/migrations/0016_date_proposals.sql
  - bento/supabase/migrations/0031_stale_proposals.sql
  - bento/supabase/migrations/0041_stale_date_proposals.sql
  - bento/supabase/migrations/0054_trip_fingerprint.sql
  - bento/supabase/migrations/0061_accept_days_on_moved_dates.sql
last_reviewed: 2027-01-01
---

# Proposals and diffs

## Summary

The failure of every chat-based planner: the traveller spends an hour refining a plan, asks for one change, and everything regenerates, so their edits vanish. Bento's plan is **structured data, never chat text**. Bento Man never rewrites it. He asks the engine, and the engine returns a **proposal**: a change shown as a diff, which the traveller accepts or rejects.

## User journey

1. The traveller asks for something ("too many temples on the 23rd", "be at Sanjusangen-do at 10", "add a night in Nara").
2. Bento Man calls the engine and shows a proposal card. Each stop is marked **kept**, **new**, **moved** or **out**, with what was left out and why.
3. The traveller presses **Accept** or **Reject**. Nothing changes before that.
4. Accepting applies the whole proposal at once. Pinned stops stay where they are.
5. If it was the trip's **first route** (the trip had no cities before), the traveller is taken to the [booking vault](booking-vault.md) next, where Bento Man suggests what to book. Every later proposal leaves them on the plan.

## Acceptance criteria

- A proposal changes nothing until the traveller accepts it.
- An accepted proposal is applied as **one database step** (`apply_proposal`, migration 0015). It succeeds or fails as a whole, with no half-applied plan.
- Moving dates the trip already has is a proposal too, unless the traveller allowed date changes without asking. Accepting a date change together with the rest is also one step (`apply_proposal_with_dates`, 0016), refused if the trip changed since it was proposed. Within one chat turn, Bento Man changes the dates before planning days, never after: once a day is planned in the turn, a date move is refused, even for a traveller who lets dates change without asking, so the turn's own date change never puts a day it planned on another city's night. That rule covers only Bento Man's own calls. If the dates are moved somewhere else (another tab) while a turn is running, accepting catches it (0061): a proposal with days is set aside when the trip's dates are no longer the ones its turn read, even when no saved stop moved (see "What changed since it was made" below).
- A pinned stop survives re-planning.
- Each stop's reason is built from the engine terms that moved its score ([engine](../30-software/engine.md)), so the sentence is true by construction.
- An over-packed route is a conversation first: it's refused with the arithmetic. If the traveller insists, the card says it's over-packed and the button reads **Accept anyway**.

## What it doesn't do

- The model never writes to the itinerary tables. `acceptProposal` is the only writer of route and day changes from the chat.
- Starting a ready-made trip ("Plan a Japan trip", then "Start this trip") goes through the same step: the engine's plan is stored as a proposal with the trip's first message and applied at once, because pressing Start is the traveller's acceptance ([engine](../30-software/engine.md), "Ready-made trips"). It is not a second way to write an itinerary.
- It doesn't regenerate untouched days.

## Failure behaviour

- A **date change** that would put a planned stop on a day it's closed, or a ticketed stop on a day with no ticket, is refused with the reason (`shift.ts`). Accepting other proposals doesn't re-check those rules; the engine checked them when it made the proposal.
- A date proposal is refused if the trip's dates changed since it was proposed, and a proposal can't be accepted twice.
- Each day of a proposal records the day as it was saved when the proposal was made (its `base`): the stops in order, with pins, start times, durations and the travel to each, the things a hand edit changes. It is the saved day even when Bento Man planned against a route proposed in the same turn, which may give that date to another city. Accept compares every base with the day as saved now, inside the database, under the same trip lock as hand edits. If any day differs, the whole proposal is set aside: no route or day changes, and that card closes. This also catches a suggestion saved after a hand edit but computed before it. The traveller sees "The plan has changed since I suggested this, so I've set my suggestion aside. Ask me again and I'll plan from how it looks now."
- A proposal that **also moves the dates** is checked the same way (0041). Its days are always planned on the new dates, because Bento Man can't change the dates after planning days in the same turn, so each day's base is the day saved on its date before the shift (the new date minus the shift). The check runs before anything moves: if a day differs, the dates stay as they were too, and the card closes with the same sentence. A move the dates themselves can't make (a stop closed or a ticket missing on the new date) is refused first, with that reason, and the card stays open, in both stores.
- Each day of a proposal also records **the trains the traveller had picked** when it was worked out (`ridePicks`, from `trips.ride_picks`, 0044; absent for none). If any pick has changed by the time it is accepted, the proposal is set aside with the same words as a changed day. The app checks this just before the database step, not under its lock: for a pick made in that moment, the travel card warns about any stop the train gets there too late for.
- **What changed since it was made (0054).** A proposal also keeps what the trip was when the turn that made it read it: a fingerprint of its dates, its route and its days with stops (`proposal_seen`, stamped with the first read of the request, never a later one; but when the turn itself moved the dates, without asking as the traveller allowed, before it proposed anything, it is stamped with what that change left the trip as, worked out by the database under the trip lock, so its own date change never makes its own proposal look stale; when it had already proposed a route before its own date change, only the dates of the stamp are taken from that change, so the days it then plans on the new dates aren't read as moved elsewhere, while the route is still judged by the read it was worked out on. That holds only when nothing else had changed the trip since the turn began: a stop another tab saved before or just after Bento Man's own change is never counted as seen, and a rename never re-stamps). Accepting compares it with the trip now, under the trip lock (`accept_proposal`, `accept_proposal_with_dates`):
  - nothing changed: applied as before, including the days its route gives to another city, which it knew about;
  - the route changed (another Accept, in another tab): set aside, since it was worked out on another route and would silently undo that one;
  - the dates changed and it carries days (0061): set aside, since its days were planned on the dates its turn read and the date that was a Kyoto night may now be an Osaka one. It doesn't matter whether it was stored before or after the move: the Edit trip form closes the day proposals it finds when it saves new dates, and this catches the ones it couldn't see yet (stored later, or between its read and its save). A proposal with no days (a route alone) survives a date change as before;
  - only the days changed: still applied if every day carries a base and its route would remove no day with stops (an empty day loses nothing); otherwise set aside. So a stop added after a route proposal is never deleted by accepting it, even though the proposal has no day of its own to compare;
  - a date proposal: set aside after any change, since moving the dates moves every day and was checked against every day. Its own new dates are not a change: they are compared with the dates its turn read, so a date proposal with days applies when nothing else moved.
  A proposal stored before 0054 has no fingerprint: each of its days must carry a base, its route must start from the route there is now, and its route may remove no day with stops. So no proposal, however old, is applied unchecked (the gap once left open for proposals from before 0031 is closed too). Set aside means the same sentence and the card closes. A traveller can rewrite `proposal_seen` on their own message through the API; that only changes how their own trip's proposals are judged.
- **If the answer doesn't reach the database,** the traveller is told. An Accept that can't read the proposal changes nothing and says so; a Reject that isn't saved says the proposal may still be waiting. "Already answered" is said only when it was.
- Each proposal is checked on its way into the conversation log and again on its way out.

## Code and tests

- The proposal format and checks: `bento/src/lib/bento-man/diff.ts`.
- The card: `bento/src/app/trips/[id]/proposal-card.tsx`.
- The database steps: migrations 0015, 0016, 0028 (`update_trip_dates` refuses a trip that moved meanwhile), 0031 (day bases), 0041 (day bases on a date proposal, checked on the pre-shift dates) and 0054 (`accept_proposal` and `accept_proposal_with_dates`, which judge a proposal by what changed since and then call the two functions before them; until 0054 is live the store, told by the API that they don't exist (`PGRST202`), calls those two directly) and 0061 (`accept_proposal` also sets aside a proposal with days whose turn read other trip dates; the same arguments and results). **For 0061 the code goes first, then the migration:** the code from before keeps the old dates in the stamp of a turn that proposed a route, then moved the dates itself without asking, then planned days, so with the migration first that correct proposal would be set aside. Cards stored that way by the code from before and still open when 0061 lands are set aside too, and the traveller asks again. Since 0031, `apply_proposal` returns `'applied'` or `'stale_day'`; for `'stale_day'` it closes the proposal and returns normally, so the close commits, and every other failure still raises and rolls back. Since 0041, `apply_proposal_with_dates` returns the same two values, and returns `'stale_day'` before the dates move. `SupabaseStore.applyProposal` maps `'stale_day'` from either to the sentence above. No value (null, or an empty string, which is how Postgres prints void) counts as applied, because the function before 0031 returns nothing and either raises or has applied, so for 0031 the code and the migration could go live in either order. **For 0041 the code goes first, then the migration:** code from before 0041 ignores what `apply_proposal_with_dates` returns, so with the migration first it would report a refused date proposal as accepted, though nothing changed. Any other value means the outcome is unknown: the traveller reads "Check the plan below: I couldn't confirm whether that went through. If it didn't, ask me again.", and both the plan and Bookings are refreshed. So does an `apply_proposal` or `apply_proposal_with_dates` call that hit the Supabase time limit (15 s for a write), since it may have committed after the app stopped waiting (`OutcomeUnknownError`). A date change from the trip's edit form that times out the same way says "We couldn't confirm whether the change was saved. Check the trip's dates before changing them again." and refreshes the trip. Bento Man's `set_trip_dates` returns `saved: "unknown"` with a note to claim neither, not an error, so the honesty net doesn't contradict a change that may have landed. A read that times out shows the usual "couldn't be saved" words, never the timeout's own text. The bases are compared in one total order on both sides (sort order, place id, start minute, then the other compared fields; text in byte order, empty values last), so stops that share a sort order can't make an untouched day look changed. The base stays in the stored proposal; the page and the chat stream get proposals without it (`proposalForClient`).
- The race bench (`bento/supabase/race-tests/checked-writes.test.ts`, a real Postgres with every migration) runs 0054's and 0061's cases: a day proposed before another tab moved the dates is refused, stored before or after the move, and after a move of only the start or only the end; a day proposed after the move, a route with no days and a date proposal with days still apply. `memory-store-seen.test.ts` and `dates-after-days.test.ts` hold the same cases for the memory store and Bento Man's tools.
- Tests: `bento/src/lib/bento-man/__tests__/stale-proposals.test.ts` (the memory store, including a route change and day plans in one turn, and a date change and a re-planned day in one turn) and `bento/src/lib/db/stale-proposals.test.ts` and `stale-date-proposals.test.ts` (the migrations' text and grants). 0041 was also run on PGlite with 0028 and 0036 as the signed-in role: an unedited day applies and moves the dates; a day edited since returns `'stale_day'`, keeps the dates and the edit, and closes the card. The same cases on the function before 0041 lose the edit. The SQL was also run on PGlite, all migrations replayed, as the signed-in role, on a single connection: two Accepts truly at once were not exercised.
- The rules agents keep are in [bento/CLAUDE.md](../../../bento/CLAUDE.md), "Bento Man (P6)".

## Related decisions

- [D8: own the reasoning, rent the language](../70-decisions/d08-own-the-reasoning.md)
