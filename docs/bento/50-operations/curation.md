---
type: runbook
status: accepted
code:
  - bento/src/lib/places/seed/
  - bento/scripts/export-places-seed.ts
  - bento/src/app/admin/
last_reviewed: 2026-11-20
---

# Curation: how place records are written and checked

## When to use it

Adding or correcting places for a city, or promoting a city's coverage.

## The pipeline (decision [D6](../70-decisions/d06-data-pipeline.md))

| Stage | Source | Produces | Gate |
|---|---|---|---|
| 1. Skeleton | Open data (Wikidata, OpenStreetMap, Wikivoyage), with attribution where required | Name, coordinates, category, prefecture, nearest station | Stub: visible immediately |
| 2. Draft | A model drafts the judgement fields from sources it's handed | Durations, best windows, crowd note, skip-if | **Hidden from travellers** |
| 3. Verify | A person reads, corrects and signs off in the admin pages | Verified by, last verified | Outline or deep |
| 4. Re-verify | A queue ordered by how often a place appears in real trips | Refreshed hours, prices, booking windows | Effort goes where travellers are |

**The rule that makes it safe:** a drafted judgement field is never shown to a traveller. Without this gate, AI drafting would bring back exactly the risk the product exists to avoid, at 2,000-record scale.

## Steps

1. Edit the city's drafts in `bento/src/lib/places/seed/<city>.ts`. Never edit the SQL.
   - A new city's file is registered in `bento/src/lib/places/seed/index.ts`; a test fails until it is. Its city id is the one `bento/supabase/seed_destinations.sql` already gives it (Takamatsu is `takamatsu`, Okayama `okayama-city`), never guessed from a pattern: the live load refuses a city the table lacks, and `db/seed-city-ids.test.ts` fails first. Its stations go in a new network file registered in `bento/src/lib/transit/seed/index.ts` ([transit](../30-software/transit.md)).
   - A `station` must be a station id in the transit seed; a place reached only by bus or on foot gets `station: null` (and the engine's 45-minute fallback), or add the stop to the transit seed.
   - `conflicts` and `pairs` must point at ids in the same batch.
   - Hours are same-day: `closes` after `opens`. An overnight venue gets `closes: "23:59"`, with the real time in the tip.
   - Seasonal hours: store the **shortest** hours of the regular seasons with `hoursVary: true`.
   - A few one-off short days from the place's own notice (a New Year day that closes early or opens late): `datedHours: [{ date: "2027-01-01", opens: "10:00", closes: "16:00" }]`, not the place's hours all year. The exporter refuses a date that isn't real, times that aren't HH:MM, a closing not after the opening, a date given twice or a date that is also in `closedDates`. A verified row isn't reached by the seed: a correction there is an owner-approved migration, as for `closed_yearly`. The review card shows them ("Hours on set dates").
   - The same short day **every** year (Zenkoji shuts at 13:00 on 31 December): `datedHours` holds single dates, so store it in `closedYearly` instead, with the real hours in the tip and the comment: the planner leaves the place out on it, and every other afternoon stays usable. Its left-out line then says "closed" for a day the place is open in the morning, as it already does where only the paid part closes; the tip carries the real hours.
   - Evening-only: `eveningOnly: true` only when the place's own notes say it is dead or closed by day (Pontocho, "Dead by day"), never for an evening best window alone. A verified place doesn't get it from the seed: add the update by id to a migration, as 0033 and 0035 do (a test keeps the two equal).
   - Many shops closed: `manyClosedWeekdays` for a place that stays open while many of its shops take that day off (a market); a real closing day stays `closedWeekdays`.
   - Prices: `cost` is adult entry to the main paid part; change it only when the price moves to another band. The owner can ask for an exact price inside the same band too, since a day's total adds up the stored figures (Osaka Castle and Ginkaku-ji, 0051).
   - Year-end and other yearly closures: `closedYearly: ["12-28..01-01"]` (MM-DD ranges; an end before the start wraps the year), only as the place's own site publishes them, with a comment above the record naming the page and the date read. Store the closure when the main paid part closes (the part `cost` and the hours describe), even if free grounds stay open: leaving the stop out is the safe side (Nanzen-ji's ticketed halls, the Heijo Palace site's Daigokuden). Where the visit's point closes on more days than the grounds, store the wider range (Nijo Castle: grounds 29–31 Dec, Ninomaru palace also 26–28 Dec and 1–3 Jan, so `12-26..01-03`). The place editor (`/admin/places/[id]`, "Closed every year") takes the same format and refuses any other; editing there returns the place to draft, like every edit. A verified place doesn't get it from the seed: add the same update by id to a migration, as 0032 does (a test keeps the two equal).
   - Closures for one year only (a New Year notice for that winter, a dated maintenance shutdown): `closedDates: ["2027-01-01"]`, real YYYY-MM-DD dates, with the same comment naming the page. Don't turn them into a yearly range the site doesn't publish. A closure of many days is `datesFrom("2026-12-30", "2027-12-31")` (`places/seed/dates-from.ts`), and the comment says when to look again: Himeji's art museum is planned to be shut to the end of 2027 (look again in autumn 2027), and the ropeway to its mountain temple is stopped from 5 February to 28 October 2027.
   - Only the days the whole place shuts are a closure. A part shut while the place stays open (a museum's collection galleries during its special exhibition, a palace inside castle grounds) is `partClosures: [{ part: "Ninomaru Palace", dates: [...] }]`: `part` is a short name read after "its" in "open, but its Ninomaru Palace is shut that day", `dates` real YYYY-MM-DD dates. A rule on the page is turned into dates only as far as the page and the published holidays go (`weekdaysIn2027`, `nthWeekdayIn2027`, `andDayAfter`, `exceptHolidays`, `holidaysToNextDay` in `places/seed/holiday-shift.ts`, 2027 only), with the comment saying when to look again. The exporter refuses an entry without a name, without dates, with a date that isn't real or given twice, or a name given twice. Loaded places get them by id in a migration too (0055; a test keeps the two equal). The National Museum of Western Art keeps 12 January to 21 February 2027 open (its exhibition runs), with its permanent collection as a part closure from 12 January, and is closed 22 February to 19 March 2027, when the whole museum shuts.
   - A weekly closing day that moves when it falls on a public holiday (月曜休館、祝日の場合は翌日): `closedDates: afterHoliday([1])`, the first weekday after that isn't a holiday. Check the calendar the place publishes for the year first: where it differs (open through Golden Week, or during an exhibition), write its dates out instead. When the next year's holidays are published each February, add them to `places/seed/holiday-shift.ts` and set the new dates on loaded places.
2. Generate the SQL: `npx tsx scripts/export-places-seed.ts > supabase/seed_places_draft.sql`. The exporter refuses duplicate ids and dangling links.
3. Load it as drafts. The upsert only touches rows still in draft, so a re-export can't overwrite a verified record. Onto live, only the rows of the change being released go in, never the whole file without the owner's OK: see [deploying](deploying.md).
4. **Sign off in `/admin/review`:** one draft at a time, every field on screen.
   - Check the durations against your sense of the place, the hours and cost against the listed source, and the tip for anything untrue.
   - `/admin/review/bulk` verifies many at once, by the same rule (a typical duration, a tag and a source), re-checked on the server.
5. **Review notes:** where the AI reviewers (Codex and Gemini) disagreed about a field, a note shows on the card. `/admin/review?notes=1` lists only places with open notes. A note never changes the place: the fix goes into the seed or the editor.
6. **Backgrounds:** check drafted backgrounds in `/admin/backgrounds`.
7. **Promote the city** on its `/admin/cities` page once it has enough verified places (deep 25, outline 8). Verifying never changes the tier by itself.

## How to check it worked

- The place shows its judgement fields to travellers only after verifying.
- The city's tier on its admin page matches its verified count.

## How to undo it

- Edit the record in the admin editor, or correct the seed and re-export (verified records are protected from the upsert).

## How often to refresh

| Data | Cadence | Why |
|---|---|---|
| Station-to-station times | Twice a year | Timetables barely move |
| Opening hours | Monthly | Seasonal shifts, occasional permanent change |
| Prices and fares | Quarterly | They change rarely |
| Booking release windows | Monthly | Policies change |
| Holidays and festivals | Yearly | Published a year ahead |
| Year-end closures (`closedYearly`) | Yearly, in November | Some places publish only this winter's dates, and they can move |
| Closures and disruptions | Never | A cached app can't know a line is down. Link to the official status and say so |

Agent rules: [bento/CLAUDE.md](../../../bento/CLAUDE.md), "Curation data (P5)". Source: spec §10; `bento/README.md` "Curation".
