---
type: non-functional
status: accepted
implementation: shipped
code:
  - bento/src/lib/guards/spend.ts
  - bento/src/lib/bento-man/cost.ts
  - bento/supabase/migrations/0014_spend_reservations.sql
  - bento/supabase/migrations/0052_spend_holds.sql
  - bento/src/lib/admin-overview.ts
  - bento/src/lib/bento-man/evals/spend.ts
last_reviewed: 2026-12-30
---

# Costs and caps

## Target

| # | Requirement |
|---|---|
| C1 | AI spend can never pass a **monthly cap per user** (`BENTO_MONTHLY_SPEND_CAP_USD`, default **$20**) or the **monthly cap for everyone together** (`BENTO_GLOBAL_MONTHLY_SPEND_CAP_USD`, default **$50**) |
| C2 | A **spend hold** is taken before every model call, sized to the most that call can cost, and settled with what it really cost |
| C3 | Holds are taken under a database lock, so parallel requests see each other |
| C4 | A forgotten check can't spend money: `reserveSpend` throws instead of returning a flag |
| C5 | Every model call the app, its drafting script or the Bento Man evaluation script (`scripts/eval-bento-man.ts`) makes is recorded in `api_usage` against the caps. The two scripts hold against the monthly cap for everyone together (no user), as kind `draft` and `eval`; a used-up budget stops the run before the model is asked. The evaluation still uses the live site's Gemini quota, so run it only with the owner's OK |
| C6 | A used-up budget, the traveller's or everyone's, stops only Bento Man and "Read it". Saved trips and bookings, the day view and its edits, Add a place, Re-plan this day, the ready-made and blank trips, Download plan, the shared sheet and the booking form by hand call no model and never take a hold, so they keep working. "Plan a Japan trip" still makes the trip and saves its answers, but the route it asks for needs Bento Man, so that waits |

Details agents must keep:
- A request over the usual 40,000-token ceiling gets a hold its own size, never a smaller one.
- Input is priced at the dearer of the input and cache-write rates.
- A chat turn takes a hold per model call and ends politely when none is left.
- A call that never reached the model settles with nothing.
- A hold that is never settled (the process died, or every try to settle failed) keeps counting at its full estimate until its month ends (0052; before, it stopped counting after 10 minutes, so a crashed call's real cost could leave the caps). The call may have reached the model and cost up to its hold, so this is the safe direction. Settings → Admin shows how many there are this month (holds over 10 minutes old, `unsettled_spend_holds`) and what they hold.
- `settle()` (`spend.ts`) sends one round per hold: a try that fails is retried, up to three tries, 250 ms then 1 s apart, starting only in the first 5 s, so the chat turn's deadline still holds. The first call's figures are the settlement. A later call (the chat route gives back its unused first hold with nothing at the end of every turn) waits on that round and sends nothing, even after a failed round: it can't wipe a real cost, and a second round can't take the route past its 120 s. A retry is safe because `settle_spend` only touches a hold still marked `reserved`: a settlement the database already applied makes a repeat match no row.
- The month starts at midnight UTC whatever the database's timezone setting (`date_trunc('month', now(), 'UTC')`, 0052). A call is filed in the month its hold was taken, so one held at 23:59 UTC on the last day and settled after midnight counts in the old month.
- What a refusal says (`copy.server`): the chat says not enough of the traveller's (or the shared) budget is left this month for this, that it may be back in a few minutes and otherwise starts fresh on the 1st of each month at 09:00 Japan time (the month starts at midnight UTC, 0052), and lists what still works. It shows no sums of money, no single date and no "next month": at 08:00 on 1 January in Japan, "next month" would read as February. One line covers three cases: a month truly spent, another request's hold that settles within minutes (0014 sums live holds with settled spend), and too little left for a long conversation's next call. The database can't tell them apart. The chat says this even when the turn's first call needed a bigger hold than the one the route took and that hold was refused inside the turn, never a generic failure. "Read it" says it can't read just now and to fill the form in by hand (`readerCapped`). The three are plain lines, so analytics name them (`reasonOf`), never send them. `scripts/draft-backgrounds.ts` prints its own line with the project's sum (`background-draft.ts`), not the traveller's. A turn stopped between tool rounds keeps its own closing line in `chat.ts`: it is saved and read back to Bento Man, so it changes only with the eval.
- Keep the price table in `cost.ts` current, or the cap lies. Gemini is priced at the paid rate even on the free tier, so the cap is conservative. Gemini 3.8 Flash and 3.6 Flash cost twice as much from 1 January 2027: `cost.ts` switches by itself at midnight UTC, so holds and recorded costs double together (a usual chat call's hold goes from $0.12 to $0.24).

## Holds that were never settled: what the owner does

1. **See them.** Settings → Admin, "This month": "N AI calls this month never recorded what they cost, so the $X set aside for them counts in full until the month ends." These are holds over 10 minutes old, still marked `reserved`. Each one counts at its full estimate against its traveller's cap and the shared cap until the month ends (midnight UTC on the 1st, 09:00 in Japan), then stops counting by itself.
2. **What they mean.** One of two things, and the row alone can't tell which:
   - **The call ran, but its cost was never recorded:** the process died, or every try to settle failed (the log says `settle_spend failed`). The model may really have cost up to the hold. Leave these: counting them is the point.
   - **No model was ever asked (an orphan):** `reserve_spend` waited on its lock past the app's 15 s write limit, the app gave up and refused the request, but the database still committed the hold afterwards. Nothing settles it. The log shows a request refused with "Supabase request timed out" around the hold's `created_at`, with no model call for that traveller then.
3. **List them** (read only):
   ```sql
   select id, user_id, kind, cost_usd, created_at
   from api_usage
   where model = 'reserved'
     and created_at >= date_trunc('month', now(), 'UTC')
     and created_at < now() - interval '10 minutes'
   order by created_at;
   ```
4. **Release only holds known to be orphans.** This is a **change to the live database**: do it only when the owner has decided to, in the Supabase SQL editor, naming each id checked in step 2. A hold whose call did reach the model takes up to that much real spend out of the caps when released.
   ```sql
   begin;
   delete from api_usage
   where id in (101, 102)                            -- the ids checked in step 2
     and model = 'reserved'                          -- never a settled call
     and created_at < now() - interval '10 minutes'; -- never a call still running
   -- It reports how many rows it deleted: commit only if that is the number of ids given.
   commit;
   ```
   Doing nothing is also safe: they stop counting when the month ends.

## How it's checked

- `bento/src/lib/guards/__tests__/spend.test.ts`.
- With each cap used up: `bento/src/app/api/chat/__tests__/route-budget.test.ts`, `bento/src/app/api/parse-booking/__tests__/route-budget.test.ts`, and `bento/src/app/trips/budget-used-up.test.ts` (no surface above reaches the spend guard or a model, and opening a saved trip, Plan a Japan trip (making the trip), a blank and a ready-made trip, the day's edits, Add a place and Re-plan this day run with every hold refused).
- Settings → Admin shows this month's AI spend (the cap's own sum), the holds never settled and the live model: `bento/src/lib/admin-overview.test.ts`.
- 0052's text: `bento/src/lib/db/spend-holds.test.ts`. Its behaviour (an 11-minute-old hold still counts, a settlement sent three times is recorded once, the month's turn, three database timezones, who may call the functions) was run on a throwaway PGlite database built from the earlier migrations' own statements, with and without 0052; that run is not in CI.

## Evidence

- Migration `0014_spend_reservations.sql` (holds under a lock); `0052_spend_holds.sql` (holds count until settled or the month ends; the month in UTC); `spend.ts`; `cost.ts`.

## Running costs (estimates from the original spec, not maintained)

| Item | Estimate |
|---|---|
| Model tokens per completed trip plan | $0.50–1.50 on Opus 5 with caching; lower on a cheaper model |
| Maps and transit | About $0: open data, built in |
| Supabase | $0 on the free plan, $25 a month on Pro |
| Vercel | $0 on Hobby, $20 a month on Pro |
| Curation | About 150 hours of work, the real cost of the project |

Actual costs, plans and billing are kept privately.

## Known gaps

- Performance and cost per trip haven't been measured against real use.
- Abandoned holds can lock people out until the month ends. With a usual chat hold of $0.24 (Gemini 3.8 Flash from 2027), about 83 never-settled holds fill one traveller's $20 and about 208 fill the $50 for everyone. A background draft's hold (`scripts/draft-backgrounds.ts`, kind `draft`) is about $1.63, sized for Gemini's whole input window, so about 31 abandoned ones fill the $50 for everyone. If that ever happens, the admin page shows it; a long but finite life for a hold (for example 3 days) is the one commented line in 0052's `spend_since_month_start`, applied as a new migration.
- A hold can be orphaned without any model call: `reserve_spend` commits after the app's 15 s write limit gave up on it (the steps above release such holds by hand).
