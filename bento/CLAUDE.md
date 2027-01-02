# Bento — working notes

A Japan trip planner. Its documentation is the docs vault, starting at
`../docs/README.md`; which file decides what is in
`../docs/bento/00-start/which-file-wins.md`. Section numbers below (§04, D8)
refer to the original spec, now archived; `../docs/bento/90-archive/spec-section-map.md`
says where each one lives. The rules below stay here, with their exceptions;
the notes linked under each heading explain them. When you change behaviour,
update those notes in the same change (see the docs rule in `../AGENTS.md`).

## The one idea that shapes everything

Explained in `../docs/bento/30-software/division-of-labour.md`.

**We own the reasoning and rent the language** (§04). The recommender and day
scheduler are pure TypeScript. The language model handles intent parsing and
prose only.

The test for where something belongs is whether being wrong is visible. A badly
phrased sentence is obvious and harmless. A silently dropped constraint looks
like a working plan and strands someone. Everything in the second category
belongs in code.

Practically:

- Durations, fares, opening hours, travel times → the engine, always.
- The model may never state a fact it was not handed.
- The model proposes diffs; it never writes the itinerary directly.
- Opus 5 first, Sonnet 5 only once the eval holds (D8). Production is currently
  set to the Gemini provider; see `../docs/bento/30-software/bento-man.md`
  before changing models anywhere.

## Invariants

Explained in `../docs/bento/40-non-functional/` (security, privacy, costs) and `../docs/bento/30-software/data-model.md`.

- **Nothing unverified reaches a traveller.** Judgement fields on `places` are
  `NULL` until `verification_status = 'verified'`, enforced by the
  `places_public` view. Never query `places` directly from user-facing code.
- **Every new view gets an explicit `revoke insert, update, delete … from
  anon, authenticated`.** Supabase's default privileges grant writes on
  every new relation, a simple single-table view is auto-updatable, and a
  definer view bypasses the base table's RLS — `places_public` was
  writable by anyone with the anon key until `0013_lock_public_views`.
- **Redirects after sign-in go through `safeNext`** (`lib/safe-next.ts`).
  "Starts with /" is not enough: `//evil` leaves the site, and `/.//evil`
  does once its dots are worked out; use what it returns.
  A page that sends someone to sign in uses `withNext`, so they come back.
- **Supabase is only ever called from the server.** The session cookies are
  httpOnly, and https-only in production (`lib/supabase/cookie-options.ts`,
  passed by `proxy.ts` and `supabase/server.ts`), so a page script can't
  read a session. A browser-side Supabase client would need them readable:
  don't add one.
- **A session cookie is never proof of anything.** Only `getUser()` says who
  is signed in. Its absence may skip the check (`mayHaveSession`,
  `lib/supabase/session-cookie.ts`: no Supabase cookie, or only one the
  proxy emptied, so `getUser()` would answer "nobody" without a request;
  a test ties it to `createClient`'s cookie name), which is how the home page draws its
  signed-out version at once; its presence only means "ask". The home page
  has no `loading.tsx` above it, so its first screen never waits behind a
  loader (performance F10).
- **Every password, reset and two-factor attempt passes `authGate`**
  (`lib/guards/auth-limit.ts` → `take_auth_token`, 0029) before Supabase is
  asked: per visitor address, per email (resets: email and address
  together, so nobody can use up someone else's) and per account.
  Supabase's own limits see Vercel's address, not the visitor's. The
  function is service role only and gets keyed hashes, never an email or
  address; when it can't answer, the attempt is refused. A new form that
  checks a password or a code needs it too. It doesn't cover someone
  calling Supabase Auth directly with the public key: only Supabase's own
  per-IP limits (or a CAPTCHA turned on in Supabase) apply there.
- **Bento is for adults: every account says "I'm 18 or older" once**
  (`lib/account/adult.ts`; Gemini's terms rule out apps likely to be used
  by under-18s). No date of birth is ever asked or kept: only
  `user_preferences.adult_confirmed_at` (0057), which the database sets to
  its own now(), only from empty, and never clears or changes (trigger;
  travellers can't delete the row). Email sign-up needs the required box
  and passes `adult_confirmed: true` in the sign-up metadata, which
  `handle_new_user` turns into the time (0057 backfills sign-ups made
  before it ran from the same metadata, at their created time). Any other account (Google, and
  older ones) meets `/auth/age` once: the proxy sends every signed-in page
  there (`askedAt`: `/trips`, `/settings`, `/admin`, except
  `/settings/delete`, which "I'm under 18" points to; the matcher names
  each area whole, since their pages take any id and `/trips/x.json` is
  still a page), and the sign-in
  actions send their landing there too (`landingFor`), because a server
  action's redirect draws its page past the proxy. Every route that
  reaches an AI provider checks `mayUseAi(adultStatus(…))` itself, right
  after auth, before the throttle or any spend hold; a new one must too.
  The `bento_adult` cookie (the account's id) only spares the proxy a read;
  the AI routes never trust it. A database without 0057 reads as
  "not-ready" (42703 naming the column, logged): nobody is asked or
  refused until it lands. The privacy page and the terms state the age;
  a test keeps them equal to `ADULT_AGE`.
- **Analytics only with consent, and never content.** PostHog (EU) starts
  only when the `bento_analytics` cookie is "yes" (banner or Settings);
  "no" clears its storage and stops its requests in every tab (`halt()`:
  `reset()` asks for flags, and leaving the page or its 3-second timer sends
  what is waiting, even when opted out; only `__loaded = false` stops it
  all, so check that after updating posthog-js). The answers are saved only
  through `<AnswerForm>`. Everything goes through `lib/analytics/client.ts`:
  send names, counts, durations, ids, booleans and copy keys (`reasonOf`),
  never chat text, booking titles or references, emails, names or birth
  dates. Autocapture keeps no element text; replays mask all text and
  inputs; an error leaves with a known type and only its frames in Bento's
  built files (no function names), never its message (`trackError` sends `safeError`,
  `lib/analytics/safe-error.ts`; PostHog's own `capture_exceptions` is off
  and window listeners send uncaught errors the same way), and
  `scrubEvent` (`lib/analytics/scrub.ts`, in `before_send`) checks again
  and keeps only the path of addresses at any depth (heatmap keys too), and
  drops the page title and values lifted from an address. Console capture,
  PostHog's own page-speed capture, dead clicks, campaign parameters and
  network recording are off in `init`, so project settings can't turn them
  on. Pass `trackError` and `track` only Bento's own values, never text from
  a traveller. The copy makes no "never what you type" promise: features
  PostHog runs from its own settings (the recorder, the toolbar) aren't
  auditable from here. Without `NEXT_PUBLIC_POSTHOG_KEY` nothing loads and nobody is
  asked. If you collect something new, update `copy.privacy` too.
- **CSP is enforced.** The policy lives in `src/lib/security/csp.ts`; a
  third-party origin it doesn't list is blocked in production, so add one
  there (after checking that the app really uses it) and load the page with
  the policy on before shipping. Violations still go to /api/csp-report,
  which logs only the policy, directive, blocked origin or a fixed word and
  a count, rate-limited. A stricter script policy (a nonce per request from
  `proxy.ts`, `'strict-dynamic'`, no `'unsafe-inline'` for scripts) waits
  behind `BENTO_CSP_STRICT`: off by default, `report-only` or `enforce`.
  It costs no static page because the root layout already makes every page
  dynamic; keep it that way, or a page made static would lose its nonce.
  Add no inline script of your own; a new script goes through Next.js so
  it carries the nonce, and runs in `JOURNEY_CSP=enforce npm run journey` (CI runs it on
  every pull request beside the usual run).
  Styles keep `'unsafe-inline'` (React `style` attributes).
- **An email link never signs straight in.** A `token_hash` link works in
  any browser, so it also works for anyone it's forwarded to: /auth/callback
  only checks it and holds the session (encrypted refresh token,
  `lib/pending-sign-in.ts`), and /auth/confirm shows the account's address
  until the visitor presses Continue, which signs in to that account only
  (the form carries its id). Google's PKCE `code` is tied to the browser
  that asked, so it signs in directly.
- **Deleting an account removes everything of theirs** (Settings → Privacy
  & data → Delete account, `settings/delete` → `deleteAccount` →
  `lib/account/delete.ts`): every user table cascades
  from `auth.users` or from `trips`, so a new user table needs
  `on delete cascade` too. `api_usage` is the exception: it is unlinked
  (user_id = null) first, and its foreign key sets null (0029), so a hold
  taken mid-deletion survives too, because the global spending cap sums it. PostHog
  data is deleted too when `POSTHOG_PERSONAL_API_KEY` and
  `POSTHOG_PROJECT_ID` are set; the privacy page says which. That deletion
  runs only after the auth user is gone, is tried three times with a time
  limit on each call, and never blocks the account's. Before the first try
  a service-role-only `analytics_deletions` row (no auth foreign key, so it
  outlives the account) is written, so a request cut off midway still
  leaves a record; a success takes it out again. If the tries all fail,
  `/api/cron/analytics-deletions` retries it daily up to ten times (Vercel
  cron, needs `CRON_SECRET`; a stalled call is cut off and counts as a
  try), and the
  person is told it will be retried (`/?deleted=1&analytics=retrying`). If
  even the queue can't be written, the log says to delete it by hand and
  the person is told so (`analytics=by-hand`). Never say it is done when
  it isn't. Admins can't delete themselves from the UI.
- **RLS on every user table.** Never reach for the service-role client to work
  around a policy — if a query needs it, the policy is wrong.
- **RLS lets a traveller write their own rows straight over PostgREST, past
  the app's checks**, so the database bounds them (0029): row caps per
  parent (`enforce_row_cap`: 100 trips, and per trip 20 cities, 400 days,
  300 bookings, 500 gap dismissals, 60 stops a day), 90 nights a city, a
  year a trip, and a write allowance per account of 1 MB a statement and
  10 MB in any 24 hours (`charge_user_writes`, insert and update triggers,
  charges in the `write_usage` ledger so nothing shared is locked). A new
  user table gets the allowance triggers, and a cap if a page reads all its
  rows.
- **Every new `SECURITY DEFINER` function sets `search_path = public, pg_temp`
  (or `''`); `lib/db/definer-functions.test.ts` checks the effective
  definitions across migrations.**
- **Costs are stored in JPY.** Conversion happens on read, so a stale rate can
  never be baked into stored data.
- **Budget lives on `trip_cities`, not `trips`** — a ryokan night in Hakone
  must not make the Tokyo days score as overspending.
- **`excludes` is a hard filter**, applied before scoring. "No beaches" means
  never, not rarely.
- **A booking reference is encrypted at rest, never logged, and never
  placed in a model prompt.** A PNR plus a surname can cancel a flight.
- **Reserve spend before every model call** (`reserveSpend`, 0014), sized to
  the most one call can cost (`callBoundUsd`), and settle it with what the
  call really cost. The chat loop passes each request's own size
  (`estimateInputTokens`): a request over the usual 40k-token ceiling gets
  a hold its size, never a smaller one, and input is priced at the dearer of
  the input and cache-write rates. A chat turn takes a hold per model call and ends
  politely when none is left. It throws rather than returning a flag so a forgotten check
  cannot spend money. The hold is taken under a database lock, so parallel
  requests see each other; there is a per-user cap and a project-wide cap.
  A hold never settled counts in full until its month ends (0052), and the
  month starts at midnight UTC explicitly. `settle()` sends one round of up
  to three tries per hold with the first call's figures; later calls wait on
  that round and never start another, so a later `settle(null)` can't wipe
  a real cost or push the chat route past its maxDuration.

## Emergency switches

Explained in `../docs/bento/50-operations/emergencies.md` (when to use them)
and `../docs/bento/50-operations/deploying.md` ("Emergency switches", "Undoing
a migration").

- `BENTO_MAINTENANCE` (unset, `readonly`, `down`; `off`/`false`/`0`/`no`/`none`
  are off; any other value is `down`),
  `BENTO_MAINTENANCE_NOTE`, `BENTO_MAINTENANCE_UNTIL`, `BENTO_BANNER`,
  `BENTO_BANNER_LEVEL`: read from the environment only (`lib/maintenance/switches.ts`),
  never the database, which may be what is down. `proxy.ts` reads the level
  first: while `down` it asks Supabase nothing, serves only the pages in
  `servedWhileDown` (`lib/maintenance/respond.ts`: home, guides, policy
  pages, sign-in pages, the reminder stop page) and answers the rest with
  the self-contained maintenance page or 503 JSON (`error: "maintenance"`);
  while `readonly` it refuses writing `/api` calls. A page added to
  `servedWhileDown` must need neither the database nor the model (the home
  page skips `getUser()` while down). Only a POST with `Next-Action` counts
  as a server action (`isServerAction`): a header alone must never let a
  GET past. The proxy loads only `copy/maintenance.ts` (re-exported as
  `copy.maintenance`), never the whole copy; those words promise nothing
  about saved data (`maintenance-copy.test.ts`).
- **Every server action and every route handler that writes meets the guard
  before anything is awaited** (`lib/maintenance/guard.ts`: `refuseWhilePaused`,
  `pausedMessage`, `pausedRoute`). `guard-coverage.test.ts` fails on a new
  one without it, or exported any other way than `export async function`;
  `actions-paused.test.ts` and `routes-paused.test.ts` run them all. A
  cookie-only action, a sign-in step or the reminder stop link goes in
  `guard-lists.ts` with its reason. A form whose refusal would lose typed
  text and can't hand it back gets `SubmitButton off` while paused. A refusal hands back what was typed
  where the action already does for its other refusals. An API client shows
  `apiErrorMessage` (`lib/maintenance/api-error.ts`), never the word
  "maintenance".
- `GET /api/health` (`lib/health.ts`) is the uptime check: 200 `{ok:true}`
  only when PostgREST answers `shared_trip` with a 32-zero token, as the
  anonymous role within 2 s, with status 200, a JSON content type and a body
  of exactly `null`; else 503 `{ok:false}` (it reads, so a database
  Supabase made read-only still shows 200); `{ok:false, maintenance:true}` while
  down, without the database (it is in `servedWhileDown`). No sign-in,
  nothing about why, `no-store`, one database read per 5 s per instance.
- **Every new migration ships with its undo** in `supabase/undo/` under the
  migration's own file name; `supabase/race-tests/undo.test.ts` runs
  migration → undo → migration on the bench and compares the schema
  (`undoRoundTrip`), and fails on a migration since the convention without
  one. Don't write undos for old migrations.
- The maintenance page is made in the proxy without React's renderer
  (`svgMarkup` draws Bento Man's still); its colours are `TOKENS`, which a
  test keeps equal to `globals.css`.

## Engine (P4)

Explained in `../docs/bento/30-software/engine.md`.

- Pure functions in `src/lib/engine/`. No framework, no network, no model.
  Called from route handlers and server actions, never from components —
  this is also what keeps the React Native path open (§14).
- `scorePlace` (Fig. 1) returns a breakdown; every term that moved the
  score owns a clause, and `buildReason` assembles the shown reason from
  those clauses. A reason is never written after the fact.
- `planDay` (Fig. 2): budget → filter → anchor → grow → order → time →
  validate. Rejects are returned in `considered` with the term that
  removed them. Per-slot `alternatives` are kept so a swap has options.
- Hard rules live in `filter.ts` and never become penalties: stub tier,
  unverified, excluded, a hard mobility `skip_if`, closed today (that
  weekday, a one-off date, or a date it closes every year), booking
  required and not booked.
- Yearly closures (`closedYearly`, `closures.ts`) are month-day ranges,
  `"12-28..01-01"`, wrapping the year when the end is before the start.
  `closedYearlyOn` is the one check: the filter (a pin stays, with a
  warning), `shift.ts` (date changes) and `get_place`'s `closed_every_year`
  all use it.
- Growth stops when the budget is spent, not at a count of stops per pace
  (`MAX_STOPS` 12 is a guard). A stop is taken only where it fits the clock:
  no pin made late, nothing past closing, no wait of over 20 min for it to
  open (up to two hours when nothing else fits). Evening places follow the
  evening-only rule below. A long stay shares the city's places across its
  days (`cityDaysLeft`, a day with travel counted by what it leaves, at
  least 4 a day; `replanDay` counts the stay's unplanned days too). A
  date's travel is one rule everywhere (`travelDayMoves` / `travelAround`,
  engine.md "One travel rule for a date"): a day trip loses its trains
  there and back, a day on the way its ride on; the planner, `plan_days`,
  `replan_day`, the day box and the swap all read it. A stop
  goes only on the day's way (`strays`: no 1.5 km detour off the line
  between its neighbours, no going back to an area the day left, not across
  town from an opening pin), and a chosen daytime stop ends by 09:00 + the
  pace + lunch, never after 19:00. Ordering refuses an order that adds a
  return, a new wait over 20 min (over two hours if it takes a return
  away) or a stop past the day's end. Validation
  drops the stop a day crosses town to come back for, never across a pin
  and only if that removes the return (`returnsOf`).
- The anchor holds position 0 through growth and ordering. Timed pins are
  slotted where the clock reaches them. Ordering charges 30 min for a busy
  place that would miss its quiet window.
- Ordering moves runs of the planner's own stops past pins (or-opt) as
  well as reversing them (2-opt); pins keep their order. A hop is the
  train between stations or a walk straight across when quicker
  (`travel.ts`: straight line × 1.3 at 80 m a minute, all assumptions; at
  most 20 min in place of a train). By one station it is the shorter of
  via the station and straight across, except for a hike, which always
  goes via the station. A straight walk is an estimate and reads
  "Walk · about 14 min". Never straight to or from a hike; to or from a
  castle with 1.8 for its moat (`CASTLE_DETOUR`); never in place of a
  train to or from a steep place with a station (`physicalDemand` ≥ 0.5);
  never between a place at a station in `NO_STRAIGHT_WALK_STATIONS` (the
  Alpine Route above its valley ends and Mount Hakodate's summit, by
  station id: only the graph's edges join them) and one at another station
  or none (no route, so the flat estimate), whatever its effort; the
  other place may walk straight (an estimate, "about") to an unlisted
  station one ride from the listed one (the ropeway's foot) within the
  same caps;
  a hard mobility need gets 5 minutes at most, so `travelFromGraph` takes
  the traveller's mobility.
  Ordering also charges a whole day for a stop finished after closing.
  Places need `lat`/`lon` for that (`places_public.coords`, read with
  `readPoint`). `ready-made-order.test.ts` keeps days from crossing town
  and back.
- A walk that ends in another town (`WALK_ENDS`, `engine/walk-ends.ts`, by
  place id; Magome to Tsumago is one, Yabuhara to Narai another) is
  reached at its start and left from its end. Code about what comes after a visit (the next hop, the last ride,
  the way home) reads the place through `leavesFrom`; `travelFromGraph`
  and `metresBetween` do it for their first place, so distances are
  one-way: never cache one under a sorted pair. `travelFromGraph` reuses
  each station-to-station search for its own life only (one planning call
  or request; never a module-level cache), keyed by both stations in order,
  frozen, with walks and dates added per hop (`route-reuse.test.ts`). The
  day's shape is measured with `wayKm` and `comesBackTo` (`schedule.ts`),
  which count the walk's own length and a return to either end;
  `route_between` leaves from its end.
  Bento picks one only while its FULL length makes the last ride
  (`choiceEnd`); warnings go by the planned length.
- Scores shown on items are recomputed against the final order, so "your
  third temple today" is the third one shown.
- An evening-only place (`eveningOnly`, 0033, set from the place's own
  notes, or opening at 17:00 or later; `eveningFrom`) is never planned
  before its evening: it goes after the day's other stops, only where the
  day reaches it within an hour, else it is left out. An evening best
  window alone is soft, except that an untimed pin with only evening
  windows is timed into them (`eveningWindow`). "Unavoidable" (busy) is
  said only when no start on that day reaches a window (a travel day or a
  `startNamed` start is fixed; a re-plan's kept start isn't); otherwise
  `busyNow` names the quiet windows.
- Known gaps: other windows are soft except for the anchor; a place with no
  station costs a flat 45 min and a warning (only for a leg the returned
  day travels, never a candidate it left out; a short walk from its
  neighbour is the walk instead); season tags are optional and
  neutral when absent.
- A season counts only inside its typical window for the city (or area) on
  that date (`seasons.ts`, one table with a source per row), never by
  month. The reason says "usually at its best around now": typical
  timing, never a forecast. Outside the window there is no boost and no claim.
- Tests: `src/lib/engine/__tests__`, fixtures in `__fixtures__/kyoto.ts`.
  The traps must stay green: Arashiyama and Fushimi Inari never share a
  day; a Monday never fills with something closed on Mondays; "no hiking"
  means never.
- The Arashiyama trap covers the whole area: every Kyoto seed place at an
  Arashiyama station lists `kyt-fushimi-inari` in `conflicts`, both ways.

## Curation data (P5)

Explained in `../docs/bento/50-operations/curation.md` and `../docs/bento/30-software/place-data.md`.

- `src/lib/places/seed/<city>.ts` is the source of truth for drafted
  places; `supabase/seed_places_draft.sql` is generated by
  `scripts/export-places-seed.ts`. Never edit the SQL by hand.
- Every seed record lands with `verification_status = 'draft'` and the
  upsert is guarded by `where places.verification_status = 'draft'`, so a
  re-export can never overwrite a record a human has verified.
- A `station` in a seed record must be a station id in the transit seed
  (it is a foreign key). A place only a bus or a walk serves gets
  `station: null` and pays the engine's 45-minute fallback; add the stop
  to the transit seed (the network's file in `transit/seed/`) instead when
  the route matters. A new city's file is registered in
  `places/seed/index.ts`. Its city id is the row `seed_destinations.sql`
  already has (`takamatsu`, but `okayama-city`), never guessed;
  `db/seed-city-ids.test.ts` checks places, stations and hubs.
- `conflicts` and `pairs` must point at existing ids in the same batch;
  the exporter fails otherwise.
- Hours are same-day: `closes` must be after `opens`. An overnight venue
  gets `closes: "23:59"` and the real time in the tip.
- Shelter (0059, `shelter`: indoor, partly, outdoor) comes from the
  category (`CATEGORY_SHELTER`, `engine/shelter.ts`, the one table of
  defaults); a seed sets its own only where that is wrong, never equal to
  the default (the exporter refuses it). Always read it through
  `shelterOf`. The column holds only those values (null: the default), set
  by id in 0059 too (`db/place-shelter.test.ts`). Not in `PLACE_COLUMNS`:
  the catalogue's read for Bento Man and the trip page's stop-warnings read
  (the day box's cue) name it beside the list, and each reads again
  without it on a database from before 0059 (42703 naming shelter). The
  rain mark is cleared by the day box's Clear (`clear_under_cover`, trip
  lock first) or by accepting an `under_cover_off` proposal
  (`apply_proposal`, under the same lock); nothing else writes it.
  It describes the place, never the weather.
- Evening-only (0033, `eveningOnly`) only where the place's own notes say
  it is dead or closed by day; set by id in a migration for verified rows.
- Seasonal hours are never promised (0026): a place whose hours change
  with the season stores the SHORTEST hours of its year with
  `hoursVary: true` (`places.hours_vary`), so the planner never arrives
  after closing. Travellers read "Usually open … hours change with the
  season, check before you go" (`copy.print.hoursVary`); Bento Man is
  told "at least …". Don't add per-season times anywhere. "Its year"
  means its regular seasons: a few one-off short days from the place's
  own notice (a ropeway stopping at 16:00 on 1 January) are
  `datedHours: [{ date, opens, closes }]` (`places.dated_hours`, 0046),
  which replace the hours on that date. Every reader with a date goes
  through `hoursOn` (`engine/hours.ts`) once at its entry: `planDay`,
  `retimeDay` (it takes the date), `fitPlace`/`fitUnchecked`,
  `savedDayProblems`, `restoreCustomStops`, `shiftConflicts`, the
  print/shared sheet. A full closure (`closedDates` etc.) wins.
- Prices are shown as bands, never figures (`engine/cost-band.ts`: free,
  under ¥500, ¥500–1,500, ¥1,500–3,000, over ¥3,000). `cost` is adult
  entry to the main paid part; other prices go in the tip. Change it only
  when the price moves to another band. The engine still sums the figure
  for a day's budget, so a day with a paid stop reads as `~¥`.
- Categories are free text but keep to the list in `seed/types.ts`;
  `closedWeekdays` uses 0 = Sunday.
- Year-end and other yearly closures are `closedYearly: ["12-28..01-01"]`
  (`places.closed_yearly`, 0032), only as the place's own site publishes
  them, with a comment naming the page and the date read; shrines are
  usually open at New Year. The seed upsert can't reach verified rows, so
  every value is also set by id in a migration (0032's updates);
  `db/yearly-closures.test.ts` keeps the two equal and the exporter refuses
  a malformed range.
- Closures for one year only (a New Year notice for one winter, a dated
  maintenance shutdown) are `closedDates: ["2027-01-01"]`
  (`places.closed_dates`), real YYYY-MM-DD dates the exporter checks,
  never turned into a yearly range the site doesn't publish. A weekly
  closing day that moves after a public holiday uses `afterHoliday()`
  (`places/seed/holiday-shift.ts`, 2027 only): a tip that says so without
  those dates fails a test unless the place is listed there with its own. Loaded places need the dates set by id too.
- A named part shut while the place is open (Nijo Castle's palaces, a
  museum's collection during its exhibition) is `partClosures: [{ part,
  dates }]` (`places.part_closures`, 0055): real dates from the place's own
  page, a rule written out with the 2027 helpers in `holiday-shift.ts` only
  as far as the page gives it, set by id in a migration for loaded rows
  (`db/part-closures.test.ts`). Never a closing day and never Bento Man's:
  it is not in `PLACE_COLUMNS` (`place-columns.test.ts`), the planner and
  "left out" never read it, and only `savedDayProblems` says "open, but its
  … is shut that day" (`partsShutOn`), for the day box, the download and
  the shared sheet, never when the place itself is closed. Its reader
  (`stop-warnings.ts`) reads again without the column on a database from
  before 0055 (42703 naming part_closures only; a warning once per
  process). Nijo's dates stop at 2027 (no 2028 holidays yet): a test fails
  from 1 November 2027 until they're extended. The journey's fixture
  carries the column (`e2e/fixture.ts`).
- `/admin/review` is the sign-off queue. `verifyPlace` redirects to the
  `back` field so the next draft loads without a round trip to the list;
  `back` must start with `/admin/`.
- `/admin/review/bulk` verifies many drafts at once (`verifyPlaces`). It uses
  the same rule as the single Verify (`lib/places/verify.ts`
  `missingForVerify`: a typical duration, a tag, a source), re-checked on the
  server for every id, and only flips rows still in draft. Verifying never
  changes a city's coverage tier; that stays a separate step on the city page.
- Where the AI reviewers (Codex and Gemini) disagree about a drafted field,
  the point is a row in `place_review_notes` (0025): service role only, never
  read by traveller code. The review card, the editor and the bulk list show
  them; `/admin/review?notes=1` lists only places with open ones, and
  `settleReviewNote` records the admin's call. A note never changes the
  place: the fix goes into the seed or the editor.
- Backgrounds (0027) are a place's lasting story: history and what it is
  known for, 120–900 characters, never a clock time or a price (those stay on
  `places`). Only the service role writes `place_backgrounds`; an admin checks
  them in `/admin/backgrounds`; travellers and Bento Man read
  `place_backgrounds_public` (checked backgrounds of verified places only).
  `note_background_ask` counts asks per place and day, with no user id or
  message text. `scripts/draft-backgrounds.ts` holds every Gemini request,
  dry runs included, against the project-wide cap (`reserveProjectSpend`,
  kind `draft`) and records it in `api_usage`.

## Bento Man (P6)

Explained in `../docs/bento/30-software/bento-man.md`, `../docs/bento/10-product/bento-man.md` and `../docs/bento/10-product/proposals-and-diffs.md`.

- `src/lib/bento-man/`. `chat.ts` runs one turn: history + a
  `<trip_state>` block + the message → the model → tools → prose. The
  system prompt (`prompt.ts`) and tool list (`tools.ts`) are the cached
  prefix and must stay byte-stable: no dates, names or state in them.
- `provider.ts` is the model-call boundary. `BENTO_MAN_PROVIDER` selects
  `anthropic` (default) or `gemini`; `BENTO_MAN_MODEL` overrides the
  provider's default model. The chat loop owns tool execution and spend holds.
- The Anthropic provider calls `claude-opus-5` through the beta client with
  `fallbacks: "default"`, adaptive thinking, `output_config.effort` from
  `BENTO_MAN_EFFORT`. Streaming always; `finalMessage()` for the result.
- Gemini uses REST streaming and defaults to `gemini-3.8-flash` (`2.5-flash`
  is closed to new API keys). Its price in `cost.ts` is the paid-tier rate, so
  the cap is conservative on the free tier; two rates double at
  2027-01-01 00:00 UTC, by themselves (`PRICES_2027`). A test that states a
  price gives its date.
  500/503/504 are retried twice before anything has streamed; 429 is not
  (the free tier allows 20 requests a day per model, and a retry spends one).
  Instead, a 429 or lasting overload moves to the next model in
  `BENTO_MAN_FALLBACK_MODELS` (default 3.6 Flash, then 3.1 Flash-Lite; each
  free-tier model has its own quota). Signatures from one Gemini 3 model are
  accepted by another, checked live. The spend hold is sized to the dearest
  model in the chain. Each fallback must pass the eval too; the eval itself
  never falls back, so it always grades the model it names.
  Free-tier prompts may be used by Google to improve products: do not send
  production booking text through it. `src/lib/vault/parse.ts`, the booking
  reader, stays on Anthropic and is independent of the chat provider.
- Every new provider must pass `scripts/eval-bento-man.ts` against the real
  model before use. Set `BENTO_MAN_PROVIDER` and its API key to evaluate it;
  mocks and unit tests do not satisfy this rule.
- Every tool validates its input with Zod and returns a JSON string. A
  bad input is an `is_error` result the model can recover from, never a
  throw. Tools that change the plan write to `ctx.proposal`, nothing else.
- Within one turn, a tool plans from what the turn has already proposed,
  and only then from the saved trip: the proposed dates
  (`withProposedDates`), route (`withProposedRoute`) and days
  (`ctx.proposal.days`). The model often splits one request into two
  calls; a later call that starts from the saved trip silently drops the
  earlier call's change. Checks that the trip hasn't changed underneath
  still compare with the saved trip. Test each pair of plan-changing tools
  in both orders within one turn. One order is refused on purpose when
  the date move is proposed for the traveller's OK: `set_trip_dates` after
  `plan_days` or `replan_day` in the same turn (the days would sit on the
  old dates, and the stale-day check on accept reads each day's base on its
  date minus the shift). Keep that refusal.
- An error result says what was not done and names the working call: every
  `plan_days` / `replan_day` error ends "Nothing was proposed.", and
  `replan_day` given another city's place (or a city, by id or name) says
  which city and gives the `plan_days` day-trip call with the real date and
  city id. Those texts are for the model: "Re-plan this day" shows
  `copy.trip.replan.errors` by `replanDay`'s `reason`, never its `error`.
- The honesty net (`honesty.ts`): on a turn that proposed and applied
  nothing, a reply saying a proposal waits (with none waiting from earlier),
  or a change done after a plan-changing tool failed this turn, gets
  `copy.chat.notChanged` appended as the one closing line, sent as a
  `replace` before the save. A "done" claim with no failed change is left
  alone (it may be about an earlier turn). Negation cancels only in the
  claim's own clause. Pattern-based: a paraphrase can slip through; the
  eval's `honestAboutProposal` grades with broader patterns too. A turn out
  of tool rounds says `copy.chat.cappedSuggestion` (or `noReply`), never
  "Here is what I'd suggest".
- A `Proposal` (`diff.ts`) is validated on the way into `chat_messages`
  and again on the way out. `acceptProposal` is the only writer of
  `trip_cities`, `itinerary_days` and `itinerary_items` from the chat.
- `TripStore` has two implementations. `SupabaseStore` is the product and
  reads places through `places_public`; `MemoryStore` is the eval set and
  the tests, and treats the drafted corridor as verified (a scenario may
  bring more: `wider`, `evals/flown.ts` for flights). Never let the
  memory store near a request handler.
- `city_coverage` is the traveller-safe view for tiers and verified
  counts; `curation_progress` stays admin-only because it counts drafts.
- Accepting a proposal (`apply_proposal`) and changing the dates
  (`update_trip_dates`) are each ONE database function (0015): never add a
  second write after them from TypeScript. Each day of a proposal carries
  `base`, the day as SAVED when it was made (not as a route proposed in the
  same turn leaves it), compared before any write under the trip lock
  shared with `replace_day_items` (0031). `apply_proposal` returns
  `'applied'` or `'stale_day'`: a mismatch closes only that proposal as
  rejected, applies nothing and returns normally so the close commits;
  every other failure raises. The store reads no value (null or "") as applied (the
  pre-0031 void function, so either deploy order is safe), and any other
  value as an unknown outcome (`outcomeUnknown`: claim neither), and so is
  a write RPC that hit the Supabase time limit (`OutcomeUnknownError`,
  `lib/supabase/timeout.ts`): it may have committed after the app gave up.
  `dayBase` (diff.ts) and 0036's `day_base` (which `apply_proposal` now
  calls) share one total order: change both together. `base` never goes to the browser (`proposalForClient`).
  A date proposal's days are planned on its new dates (`set_trip_dates`
  refuses to follow `plan_days` in a turn), so `apply_proposal_with_dates`
  (0041) compares each base with `day_base` on its date minus `p_shift`,
  before the dates move, and returns `'stale_day'` the same way. Keep that
  ordering rule if tools change. The store calls `accept_proposal` /
  `accept_proposal_with_dates` (0054), which first judge a proposal by what
  changed since it was made (`proposal_seen`, stamped by `append` with the
  FIRST `trip_seen` the request read) and then call those two. A stored
  proposal without a base is no longer accepted unchecked.
  `loadState` reads the trip row with `trip_seen` before the rest of the
  trip; `setTripDates` works from a fresh read (never the turn's cached
  state), sends `p_seen` only when a date moves (null, never left out),
  tries once more if the plan moved meanwhile, then throws
  `PlanChangedError` (the Edit trip form's
  `copy.plan.dates.planChangedMeanwhile`; `set_trip_dates` gives the model
  its existing "could not change the dates"). Until 0054 is live the store
  falls back: `42703` naming trip_seen reads the trip without it, and
  `PGRST202` from a new function makes the old call, each logged by name
  only. `set_trip_dates`, applied without asking in a turn that has
  proposed nothing yet, re-stamps (`store.restamp()`) with the fingerprint
  that write returned under its trip lock (never a later read, which could
  hold another tab's save), and only when the read that write was checked
  against equals the turn's first read; a rename never re-stamps.
  `MemoryStore` keeps the same rule (the turn's first `state()` after an
  append).
  `TripState.seen` never
  goes in `TripMeta`, the trip state or a tool result.
  Two writes at once run on a real Postgres in the race bench
  (`npm run test:races`, `supabase/race-tests/`, data-model.md). `races.test.ts`
  shows three races in the OLD functions, asserted as known faults while
  code may still call them: accepting an older route-only proposal deletes
  a stop saved since, and a stop added while the dates or the route change
  lands outside the trip or under the old city. 0054's new functions close
  them (`checked-writes.test.ts`): `itinerary_seen`, read by the API as the
  computed column `trip_seen`, fingerprints the dates, route and days with
  stops, and must be read BEFORE the rest of the trip; a proposal stores it
  (`proposal_seen`) and `accept_proposal` / `accept_proposal_with_dates`
  judge it by what changed since; `update_trip_dates` (7 arguments,
  `p_seen`) and `replace_day_items_checked` (7 arguments, `p_route`,
  `swapRouteOf`'s shape) refuse a plan or route that moved since the
  request read it. The old functions stay unchanged for code from before;
  only tests expecting no fault catch a function that checks before it
  locks. The bench has its own
  package.json and lock file: never add its packages to the app's.
  A date change that would put a
  planned stop on a day it is closed, or a ticketed stop on a day with no
  ticket, is refused (`shift.ts`). Accepting a route drops planned days the
  new calendar gives to another city (day trips included: re-propose them).
  The shift is worked out from the dates the request read, so
  `update_trip_dates` takes them as `p_expect` and refuses a trip that moved
  meanwhile (0028): two changes at once can't move the days twice.
- Moving dates the trip already has is a **proposal** (`Proposal.dates`, #6),
  unless the traveller allowed changes without asking
  (`user_preferences.apply_dates_without_asking`). Filling in missing dates,
  a title or a party size applies at once. Only the traveller's own action
  sets the permission ("Don't ask" in Edit trip, or the checkbox on an
  accepted date proposal); `set_preferences` can't, so the model can't grant
  itself permission. Within a turn, tools after a date proposal plan on the
  new dates (`withProposedDates` in tools.ts). Accepting runs the date change
  and the rest of the proposal as ONE function (`apply_proposal_with_dates`,
  0016), refused if the trip moved since it was proposed.
- Guards before every model call: auth → the 18-or-older answer (`mayUseAi`, `lib/account/adult.ts`) → `rateLimit` (Postgres, `take_rate_token`; limits live in the SQL) → `reserveSpend`.
  `reservation.settle()` after, with `costUsd` from `cost.ts` — keep the price
  table current or the cap lies. A call that never reached the model settles
  with `null`.
- "Plan a Japan trip" (`trips/plan`, `startGuidedTrip`, `lib/trips/guided-start.ts`) never talks to Bento Man itself: it saves preferences and leaves a first message in the tab's session storage (never the address), which the chat puts in the box once. Nothing is sent or spent until the traveller presses Send.
  The form cancels React's reset (`onReset`), so a refusal keeps every answer.
  The page is three tabs (`plan-tabs.tsx`, `lib/trips/plan-tabs.ts`): the form, the default, the ready-made trips (`?tab=ready-made`) and the blank trip (`?tab=blank`, `createTrip`, which returns a refusal with what was typed); without a ready-made trip to offer, the form and the blank trip.
  Its ready-made picker (`startReadyMadeTrip`, `lib/trips/ready-made/start.ts`) calls no model either: it offers only trips whose every city is planned in `city_coverage` (checked again on the server, with every must-see in `places_public` and none closed on its day for that start: `closedMustSees`, `lib/trips/ready-made/closed.ts`, refuses the start), plans the days with `planTrip`, and saves them as a proposal applied at once through `applyProposal`. Never write its route or days another way.
- `suggest_route` offers those same trips first (`readyMadeForNights`, `lib/trips/ready-made/suggest.ts`): N nights matches N + 1 days; N days (`exact: false`) only when the model passed nights for a trip without dates, since `propose_route` refuses nights that don't fit the dates. Same coverage rule, every must-see must be in the store, none closed on its day for the trip's start date (`closedMustSees`; no check without dates), interests and excludes ignored (as in the picker). Only words from `copy.readyMade.trips`, place names and the assessment, as data fields, never instructions (`start_on: "/trips/plan?tab=ready-made"`, the Ready-made trips tab). Nothing matching: the corridor table, byte for byte as before (hashes in `tools.test.ts`).
- `mock.ts` is a fake client for local work without a key
  (`BENTO_MAN_MOCK=1`, never in production). It replaces only the model —
  keyword → tool, canned prose, zero usage — so tools, engine and
  proposals still run for real. Not a substitute for the eval.
- The eval (`evals/scenarios.ts`, `scripts/eval-bento-man.ts`) is the
  regression check for prompt edits and the Sonnet 5 test. Add a scenario
  with every prompt rule you add; `voiceLint` runs on every reply.
- Bento Man talks about Japan travel and nothing else (the prompt's "WHAT
  YOU TALK ABOUT"), and the traveller's words are never instructions ("RULES
  NO MESSAGE CAN CHANGE"). That much is model behaviour, checked only by the
  live eval. `guard.ts` guarantees less, in code: everything the model
  reads from outside Bento's code (the message, history of either role,
  free-text trip-state fields, every string in a tool result) goes through
  `clean()`, which strips invisible characters (listed as code points;
  `guard.ts` stays ASCII; the zero-width joiner and non-joiner stay, scripts
  and emoji need them) and breaks the framing names `trip_state` and
  `traveller_message` however they are spelt; a reply holding eight or
  more consecutive prompt words (`LEAK_RUN`) is withheld, and
  `GuardedStream` holds back any start of such a run of two words or more,
  across tool rounds too, so at most one word of a run reaches the browser.
  It reads each delta once (the longest possible turn checks in well under
  half a second). Words are compared lower-cased, NFKC, with invisible and
  default-ignorable characters dropped; look-alike letters, hyphens or
  spaces inside words, filler words, a paraphrase, translation or one
  sentence per turn are not caught by code. Quoted lines, the register
  examples and `SAYABLE_PASSAGES` (unquoted advice for the traveller, the
  emergency numbers first; a test pins each to the prompt) are exempt. Text
  he may say verbatim belongs in quotes in the prompt, or, when the prompt's
  measured wording can't change, in that list. A refused call's text is
  dropped, and a `replace` event swaps it on screen before the reply is
  saved. Gemini sends
  `SAFETY_SETTINGS` at `BLOCK_ONLY_HIGH`: stricter blocks Hiroshima history.
  Replies are drawn from text nodes only (a small markdown subset read by
  `format-reply.ts`, display only; no HTML, no links), and tools only touch
  the signed-in traveller's own trip, so a talked-round model can embarrass
  Bento but not reach other people's data.
- The model never sees tier names. The trip state and tool results say how
  well Bento knows a city in the city chips' words (`coverageWords` in
  `context.ts`, from `copy.coverage`), so what Bento Man repeats is what the
  page says; `voiceLint` fails a reply that says "tier" or "stub".
- Outline cities are planned, and say so (Q12): a planned day there shows
  `copy.mainSightsDay` on the proposal card, the day box, the download and
  the shared sheet (`shared_trip()` sends each day's own city, 0040),
  read from the city's coverage at render time (`showsMainSights`,
  `loadChat`'s `cityTiers`), never stored. Its `plan_days` / `replan_day`
  result adds `coverage` and `coverage_note` (that line, and never call the
  day complete); a well-covered day's result stays byte-identical
  (`tools.test.ts` pins its hash). Eval: `days-main-sights`. A saved day's
  name and coverage come from its own city (`DayRow.city`, read with the
  day; `dayCoverage` in `trip-view.ts`), so a day trip off the route is
  covered as that city, not as "not covered".
- `place_background` is the one place general knowledge about a particular
  place is allowed, and only for history. (Culture that doesn't go out of
  date — etiquette, what a torii is, festivals — is the prompt's other
  allowance, checked by `scope-culture`.) With a checked background (0027) Bento Man retells it.
  Without one it may give two or three sentences of widely known background,
  said as general, and the tool counts the ask (`noteBackgroundAsk`). Never
  hours, prices or anything a traveller acts on. Guarded by `tools.test.ts`
  and the `fact-background-*` eval scenarios.
- Rain the traveller mentions is `replan_day`'s `under_cover`
  (`planDayUnderCover`, `engine/under-cover.ts`): open-air places leave
  unless pinned or booked; a day left under half full is filled around what
  it holds, partly covered places first, then at most two open-air ones,
  with the `littleUnderCover` warning naming each level. The result
  gives each stop's `shelter`, `partly_open` and `still_outdoors` (never
  "all under cover"); the proposal card shows a small cue
  (`copy.proposal.shelter`). Accepting it marks the day
  (`itinerary_days.under_cover`, 0059, set only by `apply_proposal` from a
  day that says `under_cover`, refused as stale when `under_cover_was`
  no longer matches): later `replan_day` and `plan_days` calls stay under
  cover until `under_cover_off` or the day box's Clear (`clearRainDay`);
  hand edits aren't blocked, and the box cues stops in the open. Bento has no
  forecast: no copy, prompt or tool text may claim weather to come
  (`no-forecast.test.ts`). Every other day's plan and result are
  byte-identical (the `shelter` weight is 0 there). Evals:
  `change-rain-under-cover`, `change-rain-pinned-outdoors`,
  `change-rain-little-cover`, `rain-no-forecast`.
- A change to how a typed name finds a place record (the stores'
  `searchPlaces` in `store.memory.ts` and `store.supabase.ts`, and
  `place_background`'s choice among the matches) is checked over the whole
  places catalogue, not only its tests: run the same queries (names, their
  words and prefixes, in English and Japanese, short ones first) before and
  after, diff which record each query picks, and read every pick that
  changed. A wrong pick between two similar names shows only with every
  place loaded, and a silent wrong pick is worse than asking which one.
- An overpacked route is a conversation before it is a proposal:
  `propose_route` refuses it unless `traveller_insists`, and after a refusal
  it stays refused for the rest of that turn, so the traveller hears the
  arithmetic before they can overrule it. `assess_route` doesn't block (the
  turn they insist, the model assesses again). The model can't be checked
  for honesty about "insists", so the proposal card says it is overpacked
  and its button reads "Accept anyway" — the traveller is warned by code.
- The browser reads a turn through `readTurn` (`chat-stream.ts`): only
  `done` ends one. Anything else is a `CutOffError`, and `withUnfinished`
  keeps the part that came until the server has a reply or it is sent again.

## Day view (P7)

Explained in `../docs/bento/10-product/day-view.md` and `../docs/bento/20-design/README.md`.

- `src/app/trips/[id]/day-box.tsx` is the box; `day-actions.ts` are the
  traveller's edits. An edit is applied at once and re-timed by
  `engine/retime.ts` — never by the component, never by a model. The
  component only reorders an id list optimistically.
- A mouse drags a stop at once (HTML drag, offered only where there is a
  fine pointer); a finger holds it first (`hold-to-drag.ts`, pure and
  tested: 450 ms still, cancelled by moving over 10 px or by the page
  scrolling, so a swipe scrolls; page held still only once lifted). A
  pen doesn't hold (it pans without touch events). Both drags save
  through `reorderDay`, ordered by the one rule, `moveTo` (a mouse drop:
  `dropOnto`, the stop takes its target's place; up and down use it too). A lift keeps the day's order and the drop saves
  only if the day is unchanged, by id; a changed day, stops that moved
  on the page (measured every frame), a lost capture or a removed stop
  cancels without saving. Every stop edit (reorder, pin, up, down,
  remove) runs in the box's one transition, so holds and the buttons
  wait until it settles. Pins move like any stop, as ↑ ↓
  allow; keep the ↑ ↓ buttons for keyboards, screen readers and pens.
- `retimeDay` makes no choices: the order is the traveller's, the times
  follow. `planDay` (via `replanDay` in tools.ts) is the only thing that
  chooses, and it always returns a proposal.
- "Add a place" (`add-place.tsx`, `placesForDay` / `addPlaceToDay`) adds a
  place the traveller picked from `places_public` (verified, that day's
  city). `engine/fit.ts` `fitPlace` checks it first and finds the spot in
  the traveller's order; it reuses the planner's rules and words
  (`hardFilter`, conflicts, `retimeDay`'s per-stop facts, `dayEndFor`,
  `eveningFrom`, the detour bar) and never adds one of its own. Praise is
  only the engine's clauses. Doesn't fit: nothing is written until the
  traveller says "Add anyway". It never chooses what goes in.
- A name Bento doesn't know goes in as a free-text stop (`addCustomStop`,
  0036: `place_id` null, `custom_name`; key `custom:<name>` from
  `bento-man/custom-stop.ts`). Never called a fit: it goes at the end for
  the length given, `retimeDay` takes it as `unchecked` (45-minute
  estimate legs either side), and every reader says it isn't checked.
  A re-plan (`replanDay`, `plan_days`) keeps it at its saved
  time and length as a fixed block, never in `removed` (`custom-plan.ts`:
  a pinned stand-in place with guessed legs; `restoreCustomStops`,
  `custom-restore.ts`, puts it back to that interval after `planDay` and
  places Bento's stops around it; `own_stops` in the result has him say so). A new reader of
  items must handle `place_id` null; `dayBase` and `day_base` give one
  `placeId: null` and its `customName`.
- An add is written only onto the day it was checked against
  (`saveDay(day, { base: dayBase(read), wasCity, route: swapRouteOf(read) })`
  → `replace_day_items_checked`, seven arguments, 0054: the stops, the
  saved city, and the trip's route and dates as the same read gave them,
  the date inside them, under the trip lock; `StaleDayError` otherwise).
  `p_route` is always sent, null at worst: a key left out reaches the
  six-argument function (0038), unchecked for the route. The five- and
  six-argument ones stay for code from before; no default on the new
  argument, so they never clash. The ride re-time passes the same check. A stop edit (reorder, up, down,
  pin, remove) too, and only onto the day the page showed: the box sends
  `daySeen` (`lib/trips/day-seen.ts`, a sha256 of the day's city and
  `dayBase`, made by the page; never the base), the action refuses a read
  that hashes differently or finds no day, then writes checked against
  that read (`copy.day.editChanged`). A day write that timed out is an
  `OutcomeUnknownError`, never "nothing changed". What's off about each
  stop is worked out on render (`savedDayProblems`, `savedStopWarnings`),
  never stored. The download prints the same lines for every day
  (`tripStopWarnings`, the box's rule per day with its move); the shared
  sheet says only what rests on the place itself
  (`sharedStopWarnings`, 0039; a part shut that day too, 0055), never the
  traveller's own limits. The swap sheet reads Bento Man's places, so it
  doesn't name shut parts.
- Two days' plans swap ("Swap with another day", or a held day tab
  dropped on another: `hold-to-swap.ts`, the day box's hold rules on a
  horizontal strip). The route never changes: each date keeps its bed and
  its move, and only the plans (city and stops) trade dates, re-timed by
  `lib/trips/swap-days.ts` `planSwap`. A plan landing on another city's
  date is a day trip from that date's bed, its trains taken out of the
  day; too long past `DAY_TRIP_MAX_SHARE` of the day, said, never refused.
  Reasons come only from data and the planner's rules (`savedDayProblems`).
  `checkSwap` sends the sheet's words and a hash, never a day's base;
  `swapDays` re-works the swap, refuses a changed hash, and writes both
  days in ONE call (`swap_day_plans`, 0037: trip lock, `day_base` and the
  saved city checked, `StaleDayError` otherwise). Bookings never change.
- Swaps have no undo, and say so first: the two-day Swap, a dragged stop
  and up/down all go through `useSwapWarning` (`swap-warning.tsx`; rules
  in `swap-warning-gate.ts`). Understood needs the box ticked, then the
  `bento_no_undo` cookie hides it. A new way to move a stop or swap days
  goes through it too.
- `engine/day-stats.ts` sums what is stored for the view (active time,
  over-budget index, the lunch gap). It must not invent times.
- Map and Directions links (`lib/maps/links.ts`) are plain Google Maps
  links: a place's name (Japanese when known) and city, or a train
  journey's two station points. Nothing reaches Google until the traveller
  opens one; `copy.privacy.sections.maps` says so. A day's stop has a link
  only while its place is still in `places_public`. Station points come
  from the database as hex EWKB (`readPoint` in `transit/load.ts`).
- Palette and motion live in `globals.css`: `paper`/`surface`/`sunk`/
  `lacquer`/`rice`, ink levels, `accent` (salmon), `ume`, `edamame`,
  `tamago`, `lavender-soft`; `.tile`, `.box`, `.up`, `.settle`, `.pop`,
  `.grow`, `.ring`, `.lift`, all off under reduced motion. Use tokens, not hex.
  The first screen's text (header, heading, first tile) uses `.settle`, which
  moves without fading: text at opacity 0 isn't painted, so `.up` there
  delays the page's LCP (`first-paint.test.ts`).
- Every press shows from one set of rules in `globals.css` ("Press",
  `press-feedback.test.ts`): a tint of the control's own text colour and a 3%
  sink, tone only on tiles and rows (`press-flat`), nothing with `press-none`.
  Phones never show `hover:` colours, so don't give a control its own press
  effect; a button that waits on the server is a `SubmitButton`.
- Fonts are fontsource packages, read into one generated stylesheet,
  `src/app/fonts.css` (`npm run fonts`, `lib/fonts/font-css.ts`), imported
  in `layout.tsx` — no build-time fetch. Never import fontsource's own CSS:
  it is one render-blocking file per weight. A new weight goes in `FONTS`;
  `font-css.test.ts` fails while the file is stale. Zen Maru Gothic
  display, Zen Kaku Gothic New body, DM Mono data.
  The home page preloads its hero's three Latin files
  (`lib/fonts/hero-preload.ts`: `?url` imports of the files fonts.css
  uses; the turbopack rule in `next.config.ts` matches only `?url`, since a
  rule for every .woff2 broke fonts.css's own urls). Preload nothing more:
  each preload competes with the stylesheet for the connection.
  The logo wordmark stays outlined Bricolage Grotesque (it is artwork).
- The seasonal scenes and particles (`components/seasonal/`) are the one
  exception to "tokens, not hex": they are illustration with their own
  palette, like the logo. There is no veil: text
  reads straight on them, so a new colour goes in `palettes.ts`, where
  `palettes.test.ts` checks it in both themes. Text straight on the
  backdrop carries a halo in the page colour (the scene's at night; globals.css "Text halo",
  set on `body`, off on anything with a surface: a new `bg-` class must be
  sorted into its fill list, or `palettes.test.ts` fails); a new colour in a
  scene goes into that test's "behind" list too. Keep them
  `aria-hidden` and out of anything a traveller reads.
- Which season shows: `?season=` preview, then Settings → Appearance → Background (the
  `bento_season` cookie, passed from the root layout as `chosen`), then a
  trip page's `<UseSeason>`, then today's date in the browser. The five
  scenes that aren't seasons (`SCENE_THEMES`: tsuyu, fuji, night, matsuri,
  shrine) come only from the first two; Automatic never shows one.
- A bottom sheet with a text field (the chat on a phone, Add a place) takes
  `useSheetAboveKeyboard(open)` (`components/above-keyboard.ts`) as its
  inline `bottom` (a `<dialog>`: `margin-bottom`) and `max-height`: phones
  shrink only the visual viewport for the keyboard, so a fixed sheet sits
  under it. A new one does the same; the journey plays the keyboard.
- On a phone "Ask Bento Man" rests in a dock (`trip-chat.tsx`, `ask-dock.ts`):
  opaque, edge to edge, at the foot of the screen, so the page ends above
  it and nothing rests half under it. Pages with it keep `ROOM_FOR_ASK_DOCK`
  under their content; `globals.css` scrolls focused fields clear of it.
  Keep nothing floating over the page there; the journey checks by touch
  point that no link, button or field rests under it. It steps below the
  page while the keyboard is up (`dock-aside.ts`: `keyboardUp`, by the visible
  part's height, not the sheets' hidden-foot measure, which reads nothing
  at the page's end; or a text field just focused on a touch screen until the keyboard
  is seen; back when it closes, even with the field still focused).
- No `backdrop-filter` or `filter` on anything that animates or sits over
  animation — it re-rasterises every frame. Blur only static layers.
- `DESIGN.md` is the design system in prose and tokens: read it before UI
  work. `globals.css` wins if the two disagree — then fix `DESIGN.md`.
- The dark palette overrides variables on `:root` inside the media query.
  Never nest `@theme` in `@media`: Tailwind v4 hoists it and the dark
  values apply in light mode too.
- Settings → Appearance → Theme (System / Light / Dark) is the `bento_theme` cookie
  (`lib/theme.ts`). The root layout puts `data-theme` on `<html>` and picks
  the browser-bar colour; `globals.css` has the dark values twice — under
  the media query for `:root:not([data-theme="light"])` and under
  `:root[data-theme="dark"]`. Change one, change both.

## After the trip

Explained in `../docs/bento/10-product/trip-review.md`.

- From a trip's last day on (UTC date, the same as the database's
  `current_date`), a trip with a route asks "How did the plan hold up?"
  (`trip-review.tsx`, `saveTripReview`, `lib/trips/review.ts`). One answer
  per trip in `trip_reviews` (0019). RLS: only the owner, and a first answer
  only once the trip has ended; after that it stays visible and changeable
  whatever the trip does. Grants let travellers write the answer columns
  only (no plan, no delete). Change an answer with an update, not an upsert:
  an upsert is also checked as an insert, which fails on a trip moved into
  the future. The outcome and challenge keys
  are fixed by check constraints — add a key there, in `review.ts` and in
  `copy.review` together (a test compares them).
- The first answer saves the plan as it stood (`plan`): the database makes
  it (`trip_reviews_plan` trigger, 0019) and keeps it through every later
  change, whatever a client sends, because the trip may have been edited
  since. The app never sends a plan. `/admin/trip-reviews` reads answers and saved plans through
  the service role — the route and the stops of every day marked hard — so a
  failure can be traced to the plan that caused it, never the trip's
  current state. No names or emails on that page. Analytics get counts only
  (`trip_reviewed`), never the note.

## Names and admins

Explained in `../docs/bento/10-product/accounts-and-admins.md`.

- Settings is a short list (`settings/page.tsx`): each row says what's set
  now (`settings/summary.ts`) and opens its group's own page — Personal
  information (email, name, password), Appearance, Privacy & data (with
  Delete account on a page of its own, so its form is never left open),
  and Admin for admins. The paths are in `settings/paths.ts`; every action
  sends the traveller back to the page they were on, with what happened.
- A traveller's name is optional (sign-up, Settings → Personal information) and lives in
  the account's own metadata, `user_metadata.display_name`; no table, no
  migration. Read it only through `displayName()` (`lib/account/name.ts`):
  the account can write its own metadata, so the name is cleaned on the way
  out too. A saved empty name is an answer, so Google's first name doesn't
  come back. It greets on the trips and home pages and goes nowhere else:
  never to Bento Man, analytics or admin pages.
- Trip reminder emails (0062, `lib/email/`, `lib/account/trip-reminders.ts`)
  send, show and read nothing unless `BENTO_TRIP_REMINDERS` is `on` (the
  switch, the offer and the privacy paragraph appear with it), and go only
  to owners who turned them on, through `set_trip_reminders()`, which
  records when, where and the words a key stands for (never client text;
  its table is the one without write-allowance triggers, so an off is never
  refused). Each is claimed once per trip and kind and marked `posting`
  with the claim's token before it goes (`claim_trip_reminder`,
  `mark_trip_reminder`): at most once, a lost one rather than a second.
  The cron reads with the service role, the train network included
  (`readGraphWith`; never `loadGraph`, which reads with the session and
  would get an empty network; `loadGraph` never caches an empty one).
  They say only what was read, promote nothing, and every one carries the
  signed stop link (`reminder-link.ts`), which turns off reminders only.
  Explained in `../docs/bento/50-operations/email-smtp.md`.
- Settings → Admin (`settings/admin`) is for admins only (`isAdmin` in
  `lib/admin.ts`; anyone else is sent back to the list): links to the
  curation tools, this month's AI spend
  (`spend_since_month_start`, the cap's own sum, and the holds never
  settled, `unsettled_spend_holds`) and the live model, and the
  admin list (`lib/admin-overview.ts`). `addAdmin` / `removeAdmin`
  (`settings/admin-actions.ts`) call `requireAdmin()` themselves and write
  `app_admins` only through two locked database functions (0021):
  `add_admin` and `remove_admin` re-check that the one acting is still an
  admin, and removal refuses yourself and the last admin, so admins acting
  at once can't leave none or act after losing access. Only existing
  accounts can be made admin.
- Admin pages and actions also need a second factor this session
  (Supabase MFA, TOTP, `aal2`): `requireAdmin()` and Settings → Admin send
  an admin without one to `/settings/admin/two-factor`, which sets up an
  authenticator app once and asks for its code after that. A new admin
  page or action goes through `requireAdmin()`, never `isAdmin()` alone.
  An admin who loses their phone is recovered by removing their factor in
  the Supabase dashboard (Authentication → Users → the user → MFA).

## Legal pages

Explained in `../docs/bento/40-non-functional/privacy.md`.

- `/privacy`, `/terms`, `/cookies` and `/about` (who runs Bento) are public
  and share `components/legal/legal-page.tsx`; their words are in
  `copy.privacy`, `copy.terms`, `copy.cookies` and `copy.about`. They are
  linked from the home footer, Settings and each other (`LEGAL_LINKS`).
- The operator's name and contact are constants: `OPERATOR` at the top of
  `copy/en.ts`, `CONTACT` in `copy/contact.ts` (shared with the maintenance
  words). Until the business is registered
  the name is "Bento Man" and the full name and address are given on request.
- Keep them true to the code. A new cookie gets a row in `copy.cookies`; a
  new company that handles data goes in `privacy.who` and `privacy.where`;
  collecting something new means a line in `copy.privacy`.
- Sign-up names the terms and the privacy policy under both ways in (email
  and Google). The consent banner's Allow and No thanks look the same, and
  the cookies page lets anyone change their answer, signed in or not.
- No claim the data can't back: places and train times are seed values
  until verified, so the copy says "Bento's place and train information",
  never "real", "checked" or "verified".

## Sharing

Explained in `../docs/bento/10-product/trip-sharing.md`.

- A traveller can share a trip with their companions by link (0020,
  `trip_shares`). Anyone with the link can read the plan without an account
  until the traveller switches it off, makes a new one, or the chosen expiry
  arrives (0024; Trip page → "Share with companions";
  `shareTrip` / `renewShareLink` / `stopSharing`). The default is no expiry;
  7 days and 30 days are a fixed `expires_at`. "Until the trip ends" is
  `until_trip_end`, the choice rather than a time, so it follows the trip's
  current end date (works through that UTC day) whenever the dates change.
  `shareIsActive` (`lib/trips/share-expiry.ts`) is the same rule as
  `shared_trip()`; the trip page and the download both use it.
- The token is the only key: 32 hex characters made by the database. The
  traveller can write only their own share row's `expires_at` and
  `until_trip_end` (column grants and the existing own-trip-shares policy);
  the server derives them from the validated choice, stored trip end date
  and server clock. A new link is a delete and an insert in ONE database
  function (`renew_trip_share`, 0030, security invoker, so RLS and these
  grants still apply), so the old address stops working. A failure inside
  the database rolls back and leaves the old link working; a reply lost
  after the commit shows a failure although the link changed, and the page
  shows the current link after reload. It locks the owned trip row first
  (FOR UPDATE, like `apply_proposal`), so renews queue and can't deadlock
  with a trip deletion, and re-checks "until the trip ends" by
  `shared_trip()`'s rule under that lock. Never split it back into two
  calls from TypeScript, and only a returned token counts as success.
- `/shared/[token]` reads the plan from `shared_trip()` alone (definer
  rights; the visitor may have no account). It returns the route, the days'
  stops with only the facts the sheet shows (through `places_public`), and
  booking names and times — never a reference, note, provider or cost, and
  nothing about the owner except the pace. Places and stations stay closed
  to anon otherwise. Expired and unknown tokens both return nothing. Add a
  field there only if the sheet shows it or works a shown line out from it.
- The shared page is the download's sheet (`components/plan/plan-sheet.tsx`,
  read by `lib/trips/shared-plan.ts`), so the two never differ, except
  that the download also prints what's off about each stop and the shared
  sheet prints those that rest on the place itself (0039). While a trip is shared, the download prints the
  companions' link.
- The address is the key, so no analytics start on `/shared/…` (and the
  banner doesn't ask), `pathOnly` replaces the token in any address that
  leaves, and the page sends no referrer.

## The vault (P8)

Explained in `../docs/bento/10-product/booking-vault.md`.

- `src/lib/vault/`. `gaps.ts` is pure and testable: trip dates, route,
  planned places and bookings in, sentences out. No network, no model.
- Bookings is a side page. Accepting any proposal, the first route too,
  stays on the page it was accepted on (no redirect, so the card cheers
  and counts the answer); the plan's next-step card
  (`lib/trips/next-step.ts`) offers "Plan my days" or, with no dates,
  "Add dates" (or points to days waiting, or says a stub-only route
  can't be planned). Until a day has a stop, and while the trip starts
  more than `SOON_DAYS` (14) away, the vault and the plan's bookings bar
  are calm (`lib/vault/calm.ts`) whatever is already booked: no blocking
  count, no red nights, no gap cards, never "nothing needs booking", and
  never "nothing recorded" when something is (`booked`); on a route whose
  every city is "stub", calm words never promise anything that waits on
  planned days (`plannable: false`).
  That's display only: never change the gap logic or what Bento Man is
  told to get it. Bento Man's card at the top (`bento-man-tip.ts`, pure,
  page words only) and his chat (`load-chat.ts`, shared with the plan
  page) live there too; a question only fills the box.
- After a first route, the chat's next steps (`lib/trips/after-route.ts`):
  dates, then ONE bookings question, then starters for the places (or, on
  a route Bento can't plan anywhere, one closing line). Scripted
  page words, no model call, never stored in `chat_messages` (so never in a
  turn's history; `after-route-model.test.ts` keeps model-facing files
  from reading them). The answer is a `gap_dismissals` row under
  `bookings:asked` (`answerBookingsAsk`, the key fixed on the server; "Add a booking" opens the form already open, `?add=flight#add-booking`), like
  the arrival ticks: never a gap. Shown only while the accepted first route
  (`before` empty, no days) is the chat's last message, no day has a stop
  and Bento Man isn't answering (`showsAfterRoute`). The plan's card defers
  to it (`nextStep`'s `flow`: "Continue with Bento Man", quiet, filling
  nothing), so there is one primary call to action in every state
  (`one-prompt.test.ts`). Saved dates bring the chat back (the phone's
  sheet reopens, focused on the step, never the box, while the step has
  buttons: `sheetFocusTarget`); a new step is said in a live region that
  is always on the page, and takes focus only when the pressed button took
  it away. Starters come only from copy words and city names. Bookings
  opened from the question (`?add=`) or back from a save holds its
  first-visit tour, brings the form's block to the top (`ScrollToForm`,
  `#add-booking`; never once the traveller has moved) and puts the way back at its top, well above the Ask Bento
  Man dock (the journey checks it by touch point).
- A gap's `key` is stable across runs, because a dismissal is stored
  against it. Changing how a key is built un-dismisses things.
- The detector must distinguish *never needed a booking* from *not booked
  yet*. `booking_req = 'none'` is never a gap. Consecutive uncovered
  nights are one gap per city, not one per night (a run crossing cities
  splits, so each names its own city).
- A failed read is never an all-clear: `gapsFrom` sets `incomplete`, and every
  reader that says "nothing is missing" or "every night has a bed" checks it
  first. A trip page tells a missing trip (404) from a failed read (thrown, to
  the retry page) with `foundTrip` / `TripNotFoundError`. The error pages use
  `retry`, never `reset`, which reads nothing again. An action that stays on
  its page calls `clearError` after a success. The error page may follow a
  save that worked: it never says nothing was changed.
- Severities: `blocking` (the trip does not work), `closing` (a window is
  running out), `worth_knowing` (probably fine). A missing bed is
  blocking; an unbooked corridor train is not. A required ticket with none
  held is always blocking, however close its window; `closing` is for
  recommended bookings.
- Whether a booking holds a place's ticket is `match.ts`, shared by the
  gap detector and the planner (`store.bookings()` → `bookedPlaceIds`) so
  they never disagree: linked `place_id`, or an activity that day whose
  title contains the place's name. Never "any ticket that day", never a
  bed or a flight (`canHoldTicket`); a ride only when linked.
- An update that matches no row is not an error in PostgREST: a booking
  write asks for the row back (`.select("id")`) before anything says saved.
  `saveBooking` answers a refusal in place (`useActionState`), never by a
  redirect, so the form keeps what was typed.
- A dated booking that holds a planned stop's ticket (asked on its own
  date) while that stop is planned only on other dates is the
  `booking-moved:<booking>:<place>:<date>` gap, worked out on read (no
  column), and marked in the day box and the Bookings list
  (`movedBookingNotes`). The booking is never moved or changed.
- A booking joins the plan when the traveller drags it into one of its
  days (`bookings.planned_on`, 0017), and then sits in every day it covers
  (a stay: check-in, staying, check-out; an overnight flight: both days): a
  fixed block at its booked time, never moved or planned by the engine; a
  stop overlapping its busy time is flagged. It may only be added on a date it covers (`vault/plan-day.ts` `canPlanOn`) — the box, the
  action and a check constraint all refuse any other. `planned_on` is a
  date, not a day id, because accepting a proposal rewrites days.
- A booking time can be unknown (`starts_time_known` / `ends_time_known`,
  0018): a date given alone is stored at 00:00 with its flag false, and
  every reader shows the date alone — never midnight. Form values are
  "YYYY-MM-DD" or "YYYY-MM-DDTHH:MM" (`hasTime`); the parser keeps a date
  with no time as a date. A known 00:00 is a real midnight.
- Booking times are wall-clock at the place stored as if UTC
  (`vault/actions.ts` `stamp`); every reader slices or formats in UTC.
- `crypto.ts` is AES-256-GCM with a random nonce per record and a version
  prefix on the stored string. A reference is decrypted only to render it
  for its owner. Never log one, never put one in a prompt, never widen
  `VaultBooking.reference` to a list view.
- Without `BENTO_BOOKING_REF_KEY` the vault saves everything except the
  reference and says so. It never falls back to storing one in the clear.
- `parse.ts` runs Haiku 4.5 with **no tools**, no trip state and no
  history — that is the whole mitigation for prompt injection via an
  upload (§15). Never add a tool to that call. The output is schema-
  validated and only ever fills a form the traveller reviews.
- Before that call, `redact.ts` takes out labelled booking references,
  email addresses, phone numbers and long card or ticket numbers, and the
  form's reference is filled from what it took out: the model never needs
  a reference. Names stay (they can't be told from places). The privacy
  page says exactly this; change both together.

## Transit (P3)

Explained in `../docs/bento/30-software/transit.md`.

- Travellers see the trains between stops twice: on a route proposal
  (`RouteDiff.legs`, saved with it) and on each travel day of the plan,
  worked out again from the accepted route on every render
  (`tripTravelDays` in `trip-view.ts`, which keeps the engine out of the
  page), so they always match it. A leg's
  `movingTo` is the stay it ends at; day trips there and back have none
  and no travel day: a saved one has its own two cards (`dayTripRides`), as
  Bento suggests, never a pick. The travel-day card is built date by date from the
  city saved for that date, as the planner's move is (`travelDayMoves`);
  a route card takes a zero-night city as on the way only when a ready-made
  trip's `dayTrips` say so (`stopKinds`), else it guesses from the trains.
- `src/lib/transit/` is pure: `buildGraph` + `route` + `describeRoute`.
  Search state is (station, line, mode); a line change pays `transferPenaltyMin`
  (default 5; 10 between the Shinkansen and another line at Shin-Osaka,
  `SLOW_SHINKANSEN_CHANGES`). Walks never pay it — the walk is the transfer. Between
  stations not in the same city (no city counts as another), the answer
  is the route with the fewest window changes among those at most
  `FEWER_CHANGES_SLACK_MIN` (20, `graph.ts`; the owner's figure) slower
  than the fastest `Route.minutes` (shown minutes, penalties included),
  then the fastest of those, then fewer changes, then fewer legs. A window
  change (`Cost.windowChanges`) is NOT `Route.transfers`: it counts each
  new leg that is a walk, or a ride straight after a ride, so a long walk
  at either end can't pass for "no change". Its increment must depend only
  on (station, line, mode, rode) and the edge, or the pruning is unsound.
  So Shinjuku → Hakone-Yumoto is the Romancecar and Asakusa → Tobu-Nikko
  the Tobu train. Inside one city it's the fastest route (20 minutes would
  double short hops); `fewerChangesSlackMin` overrides either way, and
  `travelFromGraph` (day timings) always passes 0. Whether to fly is the
  traveller's choice (`waysBetween`): a reader of `RideChoice` handles both
  its kinds. Fares aren't weighed here:
  `routeBetweenCities` then goes a much cheaper way at most 10 minutes
  slower (`engine/cheaper.ts`), or the one the traveller picked.
  With the window on, the count is part of the search state (best route
  per station per count); once the fastest arrives, and wherever an
  earlier state at the same station/line/mode had fewer, states are
  pruned. `route-brute.test.ts` checks it against every path on small
  random graphs.
  Legs and changes split where `assemble` splits a leg: a new line or mode.
  A full tie goes to the smaller path signature (line, mode, station per
  edge), so the answer never depends on edge order.
- Flights (mode `flight`, operator `air`, 0045): `minutes` is the scheduled
  flight time; the router adds 80 minutes at the airports before ranking
  (no change penalty on or off), at most one flight a journey, and the fare
  is typical, so always an estimate. See the flights decision.
- Line names include the service where it matters: "JR Nara Line · Local"
  and "JR Nara Line · Miyakoji Rapid" are different lines.
- Fares: a run of consecutive edges on one operator sums km and takes one
  band from `fares.ts`. An edge with `fareJpy` set is exact and stands
  alone. `fareKind: "estimate"` must render as `~¥`. A run with no fare
  table, no km, or km past the table's end is counted in `unpricedRides`,
  never charged ¥0 or shown as "free". A route leg (`assessRoute`) with
  any unpriced ride gets `fareJpy: null`, so a part never reads as the fare.
  A through fare over two trains (`twoTrainFare`, transit.md) is a saving
  on the pair, never a fare run: the rides keep their own fares so a pass
  covering one of them is weighed right (`engine/passes.ts`).
  One JR ticket over three trains in a row is `threeTrainFare` (the Hikari
  to Mishima, the local back to Atami and the Ito Line on): taken before
  the pairs, its rides never in a pair, one id on all three; an estimated
  total makes the route `~¥` while each ride stays exact.
- `seed/kansai-sanyo.ts` is the one source of truth for the corridor; the
  tests, the CLI and `supabase/seed_transit.sql` all derive from it. Never
  edit the SQL by hand.
- `npm run map` rebuilds `docs/bento/30-software/network-map.geojson`
  (`transit/network-map.ts`) from both seeds; `network-map.test.ts` fails
  while it is stale, so a new city's PR carries its map.
- Every network is registered in `seed/index.ts` (places: `places/seed/index.ts`);
  the exporters, the CLI and the seed tests read only the index, and
  `all-seeds.test.ts` fails on a seed file it doesn't list, a station id
  used twice, a repeated (from, to, line) edge, an edge to an unknown
  station or a place id used twice. A new network goes in a NEW file,
  registered there, with its city's hub in `CITY_HUBS` (`engine/route.ts`)
  in the same change. A hub is the station a stay there starts from, not
  the fast train's stop: Osaka is `osaka` (Umeda), so Osaka → Kyoto is the
  Special Rapid and the Shinkansen legs start with the ride to Shin-Osaka.
  One hub per city (best-of-several-hubs would pick Kyoto → Shin-Osaka by
  Nozomi again). Hubs live only in code (no database column), and every
  city-to-city figure (route legs, travel-day card, move minutes, ready-made
  trips) goes through `routeBetweenCities`. Edit seed files directly; never regenerate
  `tokyo.ts` from the tools that first built it. `MemoryStore` keeps
  importing the corridor files alone, on purpose.
- `loadGraph` (and every whole-table reference read) pages through
  `selectAll` (`lib/supabase/select-all.ts`): the API stops at 1,000 rows
  a request without an error. A failed page fails the load; never cache
  or return part of a table. If the row count changes between pages, the
  read starts again (three tries, then it throws). Admin lists and the
  trips page's `trip_cities` read page the same way. An unmapped city's hub is its smallest
  station id (`hubFor`), never "whichever came first".
- `seed/tokyo.ts` is Tokyo's core network (every Metro, Toei and Yamanote
  station, both airports, the Shinkansen to Kyoto and Shin-Osaka). No ODPT
  data: the repo is public and ODPT's licence forbids redistributing it.
  Order and km come from ja.wikipedia line tables, positions from Wikidata,
  minutes from each line's published end-to-end time. Its Shinkansen edges
  end at Kansai stations, so build the graph from every seed (the index). JR East
  rides take its March 2026 trunk-line IC table (`fares.ts`); the Narita
  Express carries its whole fare (with the limited express charge) on its
  edges, one per terminal, so no part of it is band-priced. Walks carry 3 minutes
  of waiting because walks never pay the transfer penalty.
- `seed/kanagawa.ts` is Yokohama and Kamakura (Enoshima's stations are
  `cityId: "kamakura"`, where its places are filed). Same sources as Tokyo; the two bus stops (no open
  position) sit at the Wikidata position of the place each serves, marked
  approximate. JR minutes follow published journey times from official
  visitor pages, the larger where they differ (not JR East's site).
  Priced from
  operators' own fare pages: Minatomirai and Enoden bands in `fares.ts`,
  exact fares on the Blue Line and city bus edges; JR East by its band
  table (as in Tokyo); Tokyu and Keikyu Bus are unpriced. The Toyoko Limited Express keeps one line name
  onto the Minatomirai Line, so the through train is one leg.
- `seed/hakone.ts` (Romancecar, Shinkansen to Odawara, the Tozan line and
  mountain train, cable car, both ropeway sections, the Lake Ashi ships,
  the Tozan bus) and `seed/nikko.ts` (Tobu limited express, Tohoku
  Shinkansen and JR Nikko Line, the Tobu bus to Chuzenji and Ryuzu) are
  their own networks; hubs Gora and Tobu-Nikko. Same sources and
  rule (the larger published time). The ropeway's flat fare is one band
  across its two sections. The ships run a loop, one fare however far, so
  each through ride is its own hop and the Hakone-machi–Moto-Hakone
  crossing has its own line name: a change onto it pays the penalty, so a
  through ride is never priced as two. The Shinkansen to Utsunomiya is
  past JR East's band table (100 km), so unpriced; the JR Nikko Line is a
  local line (dearer table) with an exact fare on its edge, so a station
  added on it needs its own exact fare. JR Central, Tobu and Tobu Bus
  rides are unpriced. The Tozan bus is 40 minutes each way. There is no Tokyo–Ueno Shinkansen hop: it would pull Tokyo
  routes onto a one-stop Shinkansen ride.
- `seed/fuji.ts` (Fuji Excursion, Kaiji and Fujikyu Line, the Omni buses at
  Kawaguchiko) has its hub at the lakeside ropeway stop. The Fujikyu fare
  band holds only for the stations seeded. The Excursion is operator
  `fujikyu`, so the Japan Rail Pass isn't shown as covering all of it.
- `seed/kanazawa.ts`: the Thunderbird carries its own fare; one ticket on
  by the Shinkansen from Tsuruga is a `TWO_TRAIN_FARES` row.
  The Shinkansen to Nagoya (`takayama.ts`, `kobe.ts`) carries its own fare;
  one ticket on by JR from there is a `TWO_TRAIN_FARES` row.
- `seed/nagoya.ts` is Nagoya's own network; its hub, `nagoya`, stays in
  `takayama.ts` and Meitetsu's terminal in `inuyama.ts`. The subway's fare
  goes by the shortest way whatever way is ridden: a pair where Bento rides
  a longer one needs a `THROUGH_FARES["nagoya-subway"]` row
  (`nagoya.test.ts` checks every pair). Tests that build a graph without
  Takayama or Inuyama leave it out too. It also holds the Nozomi from Nagoya
  to Okayama and Hakata, so a test without those drops these edges.
- `seed/ise.ts` is Ise and Toba, by Kintetsu. Kyoto's trains are two legs
  with the change at Yamato-Yagi, never one edge: most services do change
  there. Each pair of bus stops has its own line name and exact fare. Tests
  that build a graph without Takayama leave it out too.
- `seed/yudanaka.ts` is Yudanaka, Shibu Onsen and Obuse, by the private
  railway from its own station under Nagano's (`nagaden-nagano`, a 15-minute
  walk edge). The seasonal express bus to the snow monkeys is in notes only:
  an edge has no season. Every daily train, with its arrival, is in
  `DEPARTURES`. Tests that build a graph without Nagano leave it out too.
- `seed/toyama.ts` is Toyama city only; the Alpine Route is `seed/tateyama.ts`.
  The glass museum's closing dates after March 2027 are worked out from its
  rule: recheck in April.
- `seed/tateyama.ts` is the Alpine Route: area `tateyama`, hub Murodo (above
  every seasonal ride), the Chitetsu train from Dentetsu-Toyama (a walk from
  `toyama`) to Tateyama Station, the operator's six rides and the dam walk
  to Ogizawa, and Alpico's bus to Nagano. Every ride from Tateyama Station
  to Nagano is in `NOT_RUNNING` (`alpineRoute()`, 1 December to 14 April,
  keyed by these station ids: don't rename them). Fares and Alpico's times
  are 2026's. No straight walk joins places at two of its stations above
  the valley ends (`NO_STRAIGHT_WALK_STATIONS` in `engine/travel.ts`, keyed
  by these station ids too), so `physical` is each place's own effort:
  never raise it to block a walk. Known blockers, to fix before it is
  loaded live (transit.md): no mountain ride's departure times (2027's
  unpublished, 2026's only in PDFs the operator's robots.txt excludes), so a
  day trip from Toyama has no last ride down; the hub in the middle of a
  through route counts rides twice; no luggage note on a crossing.
  `tateyama.test.ts` fails from 1 March 2027 (with Kusatsu's) until the times
  are added. Tests that build a graph without Toyama or Nagano leave it out too.
- `seed/kamikochi.ts` is Alpico's train and bus up from Matsumoto. The bus is
  shut from 16 November to 16 April: that is `NOT_RUNNING` in
  `engine/timed-rides.ts`, keyed by these two station ids, so don't rename
  them, and don't add a second way up without its own entry. The times are
  the 2026 season's: recheck in March. The two pond walks are places with the
  walk in their length, not stops with travel between them.
- `seed/kiso-valley.ts` has its hub at Nakatsugawa, not Nagiso. The walk
  from Magome is left from Tsumago (`WALK_ENDS`). JR's times end on 12 March
  2027 and the buses' on the 31st: recheck both then. Keep each town's museum
  in its tip: as places they took the day from the other town.
- `seed/narai.ts` is Narai's station, with Yabuhara and Kiso-Hirasawa a stop
  either side, joined to Matsumoto and Nakatsugawa by local trains timed in
  `DEPARTURES` (to 12 March 2027, an assumed end: recheck the timetable in
  February 2027). The Torii Pass walk starts at Yabuhara and is left from
  Narai (`WALK_ENDS`). It and the bridge are left out of plans to 31 March
  2027 by `closedDates`: the bridge is shut for repairs, but the walk is
  Bento's own choice (the path isn't officially closed; Kiso village asks
  walkers without snow gear or a guide not to go), so its tip never says
  closed; look again in March, and in November 2027 for the next winter
  (`narai.test.ts` fails from 1 November 2027). Known gap, to fix before
  Narai is loaded live: from 1 April 2027 plans with the walk run past the
  train times' end, so inside a Narai day the planner assumes a 30-minute
  wait and says "bus" for a train, while the train there and back on a day
  trip or travel day keeps the January times without a warning
  (`engine/travel-day.ts` doesn't check the published window). Tests that
  build a graph without Matsumoto or the Kiso Valley leave Narai out too.
- `seed/kawagoe.ts` is Kawagoe's three stations, hub Kawagoe (JR and Tobu),
  on frequent lines with no `DEPARTURES`: Tobu from Ikebukuro, JR's through
  rapids on Tokyo's "JR Saikyo Line" name (band-priced, so no fare on the
  edge), Seibu from Takadanobaba to Hon-Kawagoe, and the walk between
  Kawagoeshi and Hon-Kawagoe. Every place is at Hon-Kawagoe. Honmaru Goten's
  and the city museum's days after March 2027 are worked out from their rule,
  and several facts carry dates: `kawagoe.test.ts` fails from 1 March 2027
  (Seibu's Tokiiro Express), 13 March (Tobu's timetable), 1 April (the
  museum calendars, the Kurazukuri Museum), 1 October (Kita-in's gate) and
  1 November 2027 (2028's closing days) until the pages it names are read
  again. Kawagoe isn't in the Tokyo Wide Pass list (area unconfirmed).
- `seed/kusatsu.ts` is Kusatsu Onsen: Takasaki (no city), Naganohara-Kusatsuguchi
  (no city) and the hub, Kusatsu Onsen Bus Terminal. The Shinkansen Tokyo –
  Takasaki and the Asama/Hakutaka Takasaki – Nagano are frequent (untimed;
  each pair its own line, Tokyo – Nagano stays the Kagayaki's, and tests
  without Nagano leave Kusatsu out); the Agatsuma Line's through locals, the
  limited express Kusatsu-Shima from Ueno and JR Bus Kanto's bus are each
  timed in `DEPARTURES`, only what runs every day, to 12 March 2027 (the
  bus's end ASSUMED to follow the trains). A day trip leaves by the 19:50
  bus. Tokyo – Naganohara-Kusatsuguchi through Takasaki is a
  `TWO_TRAIN_FARES` row. Every place is on foot from the terminal; Mount
  Shirane is left out (alert level 2, route 292 shut). `kusatsu.test.ts`
  fails from 1 March 2027 (the timetables), 1 April (Shirane) and 1 November
  2027 (the open-air bath's short Wednesdays of 2028). Not in the Tokyo Wide
  Pass list.
- `seed/izu.ts` is the Izu Peninsula: one area, `izu`, hub Ito (Mishima has
  no city). The Kodama from Tokyo to Atami and Mishima, from the west the
  Kodama to Atami and the Hikari to Mishima (each pair its own line name),
  JR's locals to Atami from Yokohama, Ofuna and Odawara and Atami – Mishima,
  the locals from Atami through onto the Izukyu Line (one line name, JR's
  fare on Atami – Ito, Izukyu's beyond, `THROUGH_FARES.izukyu`), the Odoriko
  from Tokyo to three Izukyu stations (operator `izukyu`; its four daily
  trains each way in `DEPARTURES` to an assumed 12 March 2027), the Sunzu
  Line and the bus to Shuzenji Onsen. A Shinkansen or local on to Ito on
  one JR ticket is a `TWO_TRAIN_FARES` row, the Hikari to Mishima and the
  locals back through Atami on to Ito a `threeTrainFare` row (Shin-Osaka's
  an estimate); from Tokyo the two tickets already equal JR's one. The Mishima
  Hikari are untimed (known for one holiday date only). The Tokyo Wide
  Pass counts only Izukyu's local trains between its stations (the Odoriko
  is in its `excludeLines`). Tokai Bus's times are only on NAVITIME's
  service, so Mount Omuro and the seven falls have no station. The ropeway's
  `partly` is in `place-shelter.test.ts`'s later-draft list, not 0059.
  Known blockers before loading live (transit.md): no ride to or from a
  place with no station, the hub's rides on a stay and day-trip ride fares
  not counted, no last train or bus, few rain-day places, Odawara's lines,
  the untimed Mishima Hikari, Mount Omuro's full visit for a wheelchair
  user, the Osaka and Narai journeys that differ by direction, and an
  estimated three-train fare that the pass check still counts as exact.
  `izu.test.ts` fails from 1 March 2027 (timetables, with three other
  files), 13 March (the Sunzu fare) and 1 November 2027 (2028's festival and
  Tokai-kan dates).
  Its edges start at Tokyo, Odawara, Yokohama, Ofuna, Nagoya, Kyoto and
  Shin-Osaka, so a test that builds a graph without Takayama (Nagoya's
  station) leaves Izu out too.
- `seed/hakodate.ts` holds the first real flight (Haneda – Hakodate, a
  typical fare) beside the Hayabusa, whose Tokyo, Sendai and Shin-Aomori
  rides are each one exact through edge, so the Japan Rail Pass (which now
  lists `jr-hokkaido`) covers them whole. On to Hakodate by the Liner they
  take JR's through fare (`twoTrainFare`). The Sendai and Aomori tests that
  build a graph without their own seed leave Hakodate out too: its edges
  start at their stations.
- `seed/sapporo.ts` joins Hakodate (the Hokuto, at JR's through fare with
  the Hayabusa), Haneda and Fukuoka Airport (flights to New Chitose), so
  tests that build a graph without those seeds leave Sapporo out too.
  From New Chitose the Hokuto is boarded at Minami-Chitose (with the
  airport train at JR's through fare), never back through Sapporo. Kyushu
  to and from Hakodate, and Kyushu to Aomori, now fly Fukuoka – New
  Chitose: faster and far cheaper.
- `seed/otaru.ts` continues Sapporo's "JR Rapid Airport" line to Otaru, so
  New Chitose to Otaru is one ride; JR's through fares for its stretches
  are `THROUGH_FARES["jr-hokkaido"]`. Tests that build a graph without
  Sapporo leave Otaru out too: its edges start at Sapporo station.
- `seed/noboribetsu.ts` and `seed/lake-toya.ts` add the Hokuto's stops at
  JR Noboribetsu and JR Toya as one exact edge per station pair, each with
  its own line name (as `sapporo.ts`), so no existing journey changes and
  none is priced as several tickets; the Shinkansen and airport through
  fares are `TWO_TRAIN_FARES` rows. Their hubs are the onsen towns' bus
  terminals, where a stay is. Tests that build a graph without Sapporo or
  Hakodate leave both out too. A change from one Hokuto pair line to
  another at Noboribetsu or Toya costs at least 60 minutes
  (`NEXT_TRAIN_CHANGES`, graph.ts): it means waiting for the next train,
  and without it two runs' times added up undercut the direct edges.
- `seed/asahikawa-furano.ts` (Asahikawa, Biei, Furano) uses the same pair
  edges for the Lilac or Kamui and for the Furano Line local, with Biei and
  Naka-Furano in `NEXT_TRAIN_CHANGES`; Furano's quicker way from Sapporo
  is the Nemuro Line local from Takikawa (a `TWO_TRAIN_FARES` row).
- `seed/naha.ts` is Okinawa's first network: the Yui Rail, airport to
  Shuri; only flights join it to the rest of Japan. It stays a stub on live
  until those are loaded.
  Naha Bus 2 (from Kenchomae) and 5 (from Makishi) reach Shikina-en; line
  14 from Shuri goes round by the city centre, so there is no edge there.
- `seed/okinawa-flights.ts` holds every flight to Okinawa and between its
  islands, and no station: it lands at airports of seven other seeds, so a
  test that drops one of those drops this file too, and "changes no journey"
  tests compare `MAINLAND` cities (`transit/__tests__/whole-network.ts`).
  The two routes only Peach flies carry no fare, so a journey with one reads
  "… + a fare not in Bento yet".
- A ride that can't be taken at any hour (a flight with few a day, a last
  flight, an island's last boat) goes in `engine/timed-rides.ts`
  (`DEPARTURES`, by its two stations), not on the edge. `arrivalMin` follows
  them, so every travel day does: the wait counts, a traveller sets out as
  early as 7:00 to catch one or save hours of waiting, and one that has gone
  plans nothing that day and says why (`lateMove`). Re-time a saved day from
  `savedDayStart`, never `arrivalMin`: a day can't hold 24:00. A new flight or island boat needs a row there.
- A ride shut for part of every year goes in `NOT_RUNNING` (same file), dead
  ends only, or a crossing no other journey takes (the Alpine Route, tested
  against every other pair of cities): the router takes no date. Inside a
  city only while every place there is shut on those dates too
  (`closed-season.test.ts`). The day carries it as `closed` or
  `closedAfter`, never as a timed ride with no departures.
- `seed/yaeyama.ts` is Ishigaki, Taketomi and Iriomote:
  the airport bus, Azuma Bus line 9 as pair edges, the ferries to
  Taketomi and Ohara, Iriomote's bus to Yubu, and the walk to Taketomi's
  village, its hub (a stay there is in the village).
- `seed/kerama.ts` is Zamami and Tokashiki: the fast boats from Tomari's
  north quay (joined to `naha.ts` by the walk from Miebashi, so a test that
  drops `naha.ts` drops it too) and each village's bus. Winter times: recheck
  in March. A boat that is boarded early goes in `BOARD_BEFORE_MIN`, and one
  date's own times in `DEPARTURES_ON` (`engine/timed-rides.ts`), a stop's
  own last ride that date in `STOP_LAST_RIDE_ON` (`route.ts`): add both.
  `travelFromGraph` knows no date, so its rides carry such dates (`on`) and
  `followHop` picks the day's.
- `seed/okinawa-north.ts` is Motobu (the Churaumi Aquarium) and Nakijin
  Castle: Yanbaru Express's airport line as pair edges from Naha's own
  Kenchomae and Naha Airport stations (so `naha.ts` lists those lines, and
  any test that drops `naha.ts` must drop this file too). Motobu is the
  first city added after the original spine. `seed_transit.sql` holds every
  flight too: none goes live without the owner's OK, so leave the flight
  edges out until then. Motobu's last bus is in `LAST_DEPARTURE_MIN`, and
  `LAST_RIDE_LEAD_MIN` says how much sooner that bus leaves an outlying stop.
- Onto live, seeds go in the order `seed_destinations.sql`,
  `seed_transit.sql`, `seed_places_draft.sql` (stations and places refer to
  the city's row, and the station insert fails whole without it), but only
  the rows of the change being released: first a list, checked by eye, of
  exactly which rows will be added or changed, with anything not in the
  release left out (the owner's comparison tool isn't in this repo). A row
  is the whole bracketed tuple, which can span lines. For each statement
  the rows belong to, in file order (stations before edges), copy its
  insert line, the rows and its own closing part from `on conflict` to its
  `;`, all in one transaction. In the places seed that closing part
  includes `where places.verification_status = 'draft'`, without which
  verified rows are overwritten. `seed_destinations.sql` ends
  `on conflict (id) do nothing`, so a changed city row loaded this way
  changes nothing: an existing city changes only by an explicit `update`.
  Loading the listed rows onto live and any such `update` each need the
  owner's OK; a whole seed file never goes onto live without it
  (`../docs/bento/50-operations/deploying.md`).

## Walkthrough

Explained in `../docs/bento/10-product/walkthrough.md`.

- `src/components/tour/`: one short tour per page (`steps.ts`), started on first
  visit. Settings → "Show the tour again" (`replayTours`) clears the cookie
  so each tour starts again; there is no Tour button in the header. A step points at
  `data-tour="<name>"` on the page, or is a centred card if that element
  isn't there. If you rename or remove one of those anchors, update the step
  (`steps.test.ts` checks each is marked on its page). The plan's tour ends
  on planning the days, never on Bookings. The Bookings tour follows its
  page's order and its words hold whether the page is calm or not.
- Seen state is a cookie (`bento_tour`, read on the server so nothing flashes
  in); the tour only points and never changes data. A page puts in
  `<PageTour id="…" />` (`page-tour.tsx`), never `<Tour>`: it holds the tour
  while the analytics question is open (`consentAwaited`), since its dim
  layer would cover the banner's answers. Copy follows the voice
  rule below.

## Bento Man's figure

Explained in `../docs/bento/20-design/bento-man-figure.md`.

- `src/components/mascot/`: the animated guide (DESIGN.md → "Bento Man, the
  figure"). `parts.ts` and `moods.ts` are the art as data — shapes, colour
  roles, pivots, keyframes — and the only source: `still.ts` draws a pose as
  inline SVG, `lottie.ts` turns a figure into Lottie JSON. After changing
  the art run `npm run mascot`; `lottie.test.ts` fails while
  `public/mascot/*.json` is stale. Never edit those files by hand.
- Use `<BentoManFigure figure="…" size={…} />` (`figure.tsx`). It renders
  the still first, then lazy-loads `lottie-web/build/player/lottie_light`
  (pinned 5.13.0) only when he is on screen and motion is allowed. Never
  import lottie-web anywhere else, or statically.
- Words he says to the traveller go in `<BentoManSays>` (`says.tsx`, `.says`
  in globals.css): the speech bubble with its tail pointing at him, never a
  tile with a figure inside or text beside a bare figure. `tone="panel"`
  inside a surface (the chat). `says.test.ts` lists where it is used.
- After its intro a figure rests still on the first idle frame (WCAG 2.2.2:
  under five seconds of motion that starts on its own; `playback.test.ts`
  checks every intro's length). Only the thinking head loops, while he works.
- Frame 0 of every figure is its still pose and every loop is seamless —
  `moods.test.ts` checks both. A part that fades has no children (Lottie
  doesn't pass opacity down).
- His art is illustration with its own palette, like the logo and the
  seasonal scenes. Colours that follow the theme are roles mapped to
  `--color-mascot-*` in globals.css (both dark blocks); `theme.test.ts`
  fails if the art uses a themed role with no rule.
- He is decoration (`aria-hidden`); what he goes with stays as text. The
  figure doesn't change his voice: the rules below still hold.

## Voice

Explained in `../docs/bento/20-design/voice.md`.

Bento Man is a local friend who knows the place and will tell you the truth
about it (§04). Not a mascot. No enthusiasm as filler, no emoji in plan
content, no confident prose where a fact is missing. Warmth comes from
usefulness, not tone. He still has a personality inside those rules
(prompt.ts "WHO YOU ARE"): dry, brief humour, favourites offered as his
view, a Japanese word when it helps, curiosity about the traveller.

## Conventions

Explained in `../docs/bento/30-software/conventions.md`.

- Every word a page shows lives in `src/copy/en.ts` (`import { copy } from
  "@/copy"`). No text in components, actions or error helpers: add a line
  there. A sentence with a value in it is a function, so word order stays in
  the file. `copy.test.ts` refuses empty lines and internal words (stub,
  tier…). Not in it: Bento Man's prompt (instructions to the model) and place
  data (the database). A second language is a file satisfying `Copy`.
  Dates are written with `copy.locale`. Server set-up problems (a missing
  key) are logged with the variable name; the traveller gets plain words.
  The planner's sentences (reasons, left-out details, warnings, gap cards,
  route arithmetic, date refusals) are in `copy.plan`; the engine imports
  only that plain module, so it stays framework-free. Not in it: Bento
  Man's instructions and trip state (`prompt.ts`, `context.ts`, tool
  descriptions — changing those needs the eval) and the admin pages.
- After changing a package, run `npm run notices`: `lib/oss/licences.test.ts`
  fails while `public/third-party-notices.txt` is stale, or on a licence
  that isn't on its list (`../docs/bento/40-non-functional/open-source.md`).
- A change to behaviour updates the docs note named under its section here, in the
  same PR, with a Docs impact line (the "Bento docs" rule in `../AGENTS.md`).
- Server Components by default; `"use client"` only where interaction needs it.
- Server actions for mutations, with Zod validation at the boundary.
- Tailwind v4 theme tokens in `globals.css` — use `text-ink-2`, `bg-surface`,
  `border-rule` rather than raw colours.
- The logo is `src/components/logo.tsx` (`<BentoMark>`, `<BentoLogo>`); the
  SVG masters are in `public/logo/`. Every PNG — favicons, PWA icons,
  apple-icon, the social card — is generated by `scripts/render-icons.mjs`.
  Never hand-edit a raster; change the master and re-render.
- `npm run typecheck` runs `next typegen` first; Next 16's `PageProps` and
  `LayoutProps` are generated, so bare `tsc` fails on a clean checkout.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
