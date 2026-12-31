---
type: design
status: accepted
code:
  - bento/src/lib/places/
  - bento/supabase/migrations/0027_place_backgrounds.sql
  - bento/supabase/migrations/0032_yearly_closures.sql
last_reviewed: 2026-11-20
---

# Place data: what "local guide" means in the data

A guidebook says *Fushimi Inari: famous for its torii gates*. A local says go before eight or the first gates are a queue; the full summit loop is three hours, and most people turn back at Yotsutsuji, which is fine. The second only exists if the data has fields for it, and if a person has signed those fields off.

## A place record

| Group | Fields | Notes |
|---|---|---|
| Facts | name (and Japanese name), city, coordinates, nearest station, category, cost, booking need, closed days (weekly, and dates every year), opening hours | Category drives redundancy scoring ([engine](engine.md)) |
| **Judgement fields** | durations (taste, typical, full), best time windows, crowd note, worth it if, skip if, signature score, conflicts with | **Hidden from travellers until the record is verified** |
| Provenance | verification status, verified by, last verified, sources | The honesty gate |

- `conflicts_with` stops the scheduler putting two places in one day (Arashiyama and Fushimi Inari, at opposite ends of Kyoto; Miyakojima's two northern museums, neighbours with a bus every two hours or so). It works place to place, so an area-wide rule is listed on every place in the area, on both sides.
- `verification_status` stops a drafted guess reaching a traveller.

## Rules

- **Nothing unverified reaches a traveller.** Judgement fields are empty until `verification_status = 'verified'`, enforced by the `places_public` view. User-facing code never reads `places` directly.
- **Seasonal hours are never promised.** A place whose hours change with the season stores the **shortest** hours of its regular seasons, with `hoursVary: true`. Travellers read "Usually open … hours change with the season, check before you go".
- **No hours means open at any hour.** A place stored without `opens`/`closes` is planned at any time of day, so leave them out only for open ground: a street, a park, a viewpoint, a beach, shrine grounds that never shut. Anything with a ticket, a gate or a timetable (a museum, a ropeway, a scenic train) needs its hours from its own page; the Sagano train stores its regular trains, first out to last back, with `hoursVary` because extra trains run on some days, and its winter break as dates (both set by id in 0056). A trail is closed at dusk by the engine whatever its hours. A shrine or temple gets planner hours only for the part the described visit needs (Nezu's Karamon gate round its lacquered halls, Toshogu's gate), never an office's or a prayer desk's, and not a hall's when the visit is the grounds (Zojo-ji's main hall, Kato Shrine's hall: their hours go in the tip). Where its own page publishes none for that part, it stays without hours rather than being called open ground by guess (0060; `db/shrine-hours.test.ts` lists the 21 whose pages publish none, and Achi and Atsuta, whose pages say they never close, read 31 December 2026). A boat or tour that leaves at set times (Gunkanjima) gets no daily hours: it is `booking: "required"`, so it is planned only around a booking the traveller holds, with one company's departures in the tip. A dated event (the Carp game) is closed on every day without a home game (`CARP_HOME_2027`, the club's 2027 schedule), with no hours until the start times are published; a test fails from 1 November 2027 until the next season's games are added.
- **Hours on one-off dates** (migration 0046, `places.dated_hours`, seed `datedHours`): `[{"date": "2027-01-01", "opens": "09:00", "closes": "16:00"}]`, from the place's own notice, replace `opens_at`/`closes_at` on that date only. Tenguyama's last car down leaves the summit at 16:00 on 1 January and 20:00 the rest of the winter (the operator's times are stored; the visit includes the ride down, so a visit ending by then left the top a few minutes before the last car), so its evening is planned on an ordinary day and never then. A database check holds the shape; `places_public` and `shared_trip()` carry it. The app reads it the same way (`readDatedHours`, `engine/load.ts`): an entry that isn't text, a real calendar date (`isCalendarDate`, shared with the seed export) and two HH:MM times closing after opening is dropped. A full closure on the date wins. The sheet prints such a day's hours as "Open 09:00–16:00 this day, not its usual hours", and a saved stop outside them reads "closes early this day, at 16:00" or "opens later this day, at 10:00".
- **Closures that come every year** (migration 0032, `places.closed_yearly`, seed `closedYearly`) are month-day ranges: `["12-28..01-01"]` is 28 Dec to 1 Jan (an end before the start wraps the year), `"01-01"` one day. They are for the year-end break and the like, and only from the place's own published closing days; the seed comment names the page and the date it was read. A place whose site gives no dates gets none: shrines are usually open at New Year. Like the weekly closing days they are facts, shown whatever the verification status. Dates for one year only (`closed_dates`, seed `closedDates`: `["2027-01-01", "2027-01-02"]`) are a different column: a New Year notice published for one year, or a dated maintenance shutdown (Mount Moiwa's lifts, 29 March to 28 April 2027). The exporter refuses anything but a real YYYY-MM-DD date; the planner leaves the place out on those dates.
- **Parts shut while the place is open** (migration 0055, `places.part_closures`, seed `partClosures`): `[{"part": "Ninomaru Palace", "dates": ["2027-01-05", ...]}]`, a named part and the real dates it is shut, from the place's own page. Nijo Castle's Ninomaru and Honmaru palaces have their own closing days while the grounds stay open; the National Museum of Western Art's permanent collection is shut 12 January to 19 March 2027 while its exhibition runs. A rule on the page (every Tuesday in January) is written out as 2027's dates (`weekdaysIn2027` and the other helpers in `places/seed/holiday-shift.ts`), only as far as the page and the published holidays go. It is never a closing day: the planner, its "left out" reasons and Bento Man don't read it (it isn't in `PLACE_COLUMNS`). Only the traveller's warnings do: the day box, the download and the shared sheet say "open, but its Ninomaru Palace is shut that day" under a stop on such a date, and say only "closed" when the whole place is shut. A database check holds the shape; `places_public` and `shared_trip()` carry it.
- **Evening-only places** (migration 0033, `places.evening_only`, seed `eveningOnly`) are never planned before their evening. Set it only where the place's own notes say it is dead or closed by day (Pontocho, "Dead by day"); an evening best window alone stays a soft preference. A place that opens at 17:00 or later is treated so by its hours, flag or not. It is a fact, shown whatever the verification status.
- **Many shops closed** (migration 0035, `places.many_closed_weekdays`, seed `manyClosedWeekdays`, 0 = Sunday): weekdays a place is open but many of its shops close, as for a market whose stalls keep their own days (Tsukiji: Sundays and Wednesdays). Not a closing day. A fact, shown whatever the verification status.
- **Prices are bands, never figures:** free, under ¥500, ¥500–1,500, ¥1,500–3,000, over ¥3,000. The engine still uses the figure for a day's budget.
- **Backgrounds** (migration 0027) are a place's lasting story: history and what it's known for, 120–900 characters, never a clock time or a price. Only the service role writes them; an admin checks them; travellers and Bento Man read the checked ones only.

## Where the data lives

- `bento/src/lib/places/seed/<city>.ts` is the source of truth for drafted places, and each city's file is registered in `bento/src/lib/places/seed/index.ts`, which the exporter and the seed tests read. The SQL is generated from it (`bento/src/lib/places/export-sql.ts`), never edited by hand. Every seed record lands as a draft, and a re-export can't overwrite a record a person has verified. So a new fact that verified places need too goes in a migration that sets it by id, with the seed's values: 0032 does this for the year-end closures, and `bento/src/lib/db/yearly-closures.test.ts` keeps the migration and the seeds equal.
- How records are drafted and checked: [curation](../50-operations/curation.md).

Agent rules: [bento/CLAUDE.md](../../../bento/CLAUDE.md), "Invariants" and "Curation data (P5)". Source: spec §07; the place-backgrounds design (`docs/superpowers/specs/2026-10-23-place-backgrounds-design.md`).
