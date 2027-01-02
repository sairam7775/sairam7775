/** What's off about the selected day as saved, for the day box: each stop
 *  checked again on every render by `savedDayProblems` (engine/fit.ts), so
 *  a stop the traveller added anyway still says why it doesn't fit after
 *  the sheet closes or the page reloads. Nothing is stored.
 *
 *  Two parts, so the page reads as little as it can: `stopWarningPlaces`
 *  reads only the places the day's stops refer to (through `places_public`,
 *  in the page's first round of reads, with their part closures, 0055), and `savedStopWarnings` works the
 *  lines out from those, the booking rows the page already has (tickets by
 *  `match.ts`) and the day's move. Server only.
 *
 *  The download prints every day, so it reads every planned day's places
 *  at once (`tripStopWarningPlaces`) and works each day out the same way
 *  (`tripStopWarnings`). The shared sheet says only what rests on the place
 *  itself (`sharedStopWarnings`), from the facts `shared_trip()` sends. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { savedDayProblems } from "@/lib/engine/fit";
import { PLACE_COLUMNS, rowToPlace, withPartClosures } from "@/lib/engine/load";
import { withShelter } from "@/lib/engine/shelter";
import { selectAll } from "@/lib/supabase/select-all";
import type { PlaceInput } from "@/lib/engine/types";
import type { ArrivalFloor } from "@/lib/engine/booked-arrival";
import { bookedPlaceIds, type TicketLike } from "@/lib/vault/match";
import { travellerFor } from "@/lib/bento-man/tools";
import { isCustomStop } from "@/lib/bento-man/custom-stop";
import type { DayRow, TripState } from "@/lib/bento-man/store";
import type { SharedPlan } from "./shared-plan";

function dayOf(state: TripState, date: string | null): DayRow | undefined {
  const day = date ? state.days.find((d) => d.date === date) : undefined;
  return day?.cityId && day.items.length ? day : undefined;
}

/** The day's own city's tier: only "not covered" reads it, and an
 *  editable day's city is covered. */
function dayTier(state: TripState, day: DayRow) {
  return day.city?.tier ?? state.cities.find((c) => c.cityId === day.cityId)?.tier ?? "outline";
}

/** The places' columns, and their part closures (0055), which only these
 *  warnings read: never in PLACE_COLUMNS, so Bento Man's places never
 *  carry them. */
export const STOP_PLACE_COLUMNS = `${PLACE_COLUMNS}, part_closures`;

/** The same and each place's own shelter level (0059), for the cue on a day
 *  planned for rain. */
export const STOP_PLACE_COLUMNS_SHELTER = `${STOP_PLACE_COLUMNS}, shelter`;

/** The same undefined column, for shelter: the database is from before
 *  0059. Read again with the part closures, without it. */
const lacksShelter = (e: unknown) => e != null && typeof e === "object" &&
  (e as { code?: unknown }).code === "42703" && /\bshelter\b/.test(String((e as { message?: unknown }).message ?? ""));
let saidNoShelter = false;

/** Postgres's undefined column (42703), as PostgREST passes it on, for
 *  part_closures: the database is from before 0055. Any other failure is
 *  thrown as it was. */
const lacksPartClosures = (e: unknown) => e != null && typeof e === "object" &&
  (e as { code?: unknown }).code === "42703" && String((e as { message?: unknown }).message ?? "").includes("part_closures");

/** Said once per server process, as a warning: expected while 0055 waits
 *  to be applied, and nothing a traveller sees breaks (they get no part
 *  lines), so not an error. */
let saidNoPartClosures = false;

/** Ids asked for per request: a whole trip's list in one address could
 *  pass the URL's limit. */
export const STOP_PLACE_BATCH = 100;

/** The Bento places the given days' stops refer to: in batches of ids,
 *  each paged past the API's row cap (`selectAll`). Any failed request
 *  throws, so no caller gets part of them. */
async function readStopPlaces(db: SupabaseClient, state: TripState, days: DayRow[]): Promise<Map<string, Map<string, PlaceInput>>> {
  const ids = [...new Set(days.flatMap((d) => d.items.map((i) => i.placeId)).filter((id) => !isCustomStop(id)))];
  if (!ids.length) return new Map();
  const batches = Array.from({ length: Math.ceil(ids.length / STOP_PLACE_BATCH) }, (_, n) => ids.slice(n * STOP_PLACE_BATCH, (n + 1) * STOP_PLACE_BATCH));
  const read = (columns: string) => Promise.all(batches.map((batch) => selectAll((from, to) =>
    db.from("places_public").select(columns, { count: "exact" }).in("id", batch).order("id").range(from, to))));
  const rows = (await read(STOP_PLACE_COLUMNS_SHELTER).catch((e: unknown) => {
    // A database from before 0059 has no shelter: the part closures still.
    if (!lacksShelter(e)) throw e;
    if (!saidNoShelter) console.warn("places_public has no shelter yet (migration 0059): a day planned for rain cues each stop by its category.");
    saidNoShelter = true;
    return read(STOP_PLACE_COLUMNS);
  }).catch((e: unknown) => {
    // A database from before 0055 has no part_closures: read the places
    // without it, so the warnings work either way round.
    if (lacksPartClosures(e)) {
      if (!saidNoPartClosures) console.warn("places_public has no part_closures yet (migration 0055): stop warnings leave out parts shut that day.");
      saidNoPartClosures = true;
      return read(PLACE_COLUMNS);
    }
    throw e;
  })).flat() as unknown as ({ id: string; part_closures?: unknown; shelter?: unknown } & Record<string, unknown>)[];
  return new Map(days.map((day) => {
    const tier = dayTier(state, day);
    const mine = new Set(day.items.map((i) => i.placeId));
    return [day.date, new Map(rows.filter((r) => mine.has(r.id)).map((r) => {
      const p = withShelter(withPartClosures(rowToPlace(r, tier), r.part_closures), r.shelter);
      return [p.id, p] as const;
    }))] as const;
  }));
}

/** The day's Bento places, by id; none read for a day without any. */
export async function stopWarningPlaces(db: SupabaseClient, state: TripState, date: string | null): Promise<Map<string, PlaceInput>> {
  const day = dayOf(state, date);
  if (!day) return new Map();
  return (await readStopPlaces(db, state, [day])).get(day.date) ?? new Map();
}

/** Every planned day's Bento places, by date then id, in one read. */
export async function tripStopWarningPlaces(db: SupabaseClient, state: TripState): Promise<Map<string, Map<string, PlaceInput>>> {
  const days = state.days.filter((d) => dayOf(state, d.date) === d);
  return readStopPlaces(db, state, days);
}

/** Each stop's problems by its key on the day; stops with none are left out. */
export function savedStopWarnings(input: {
  state: TripState;
  date: string | null;
  places: Map<string, PlaceInput>;
  bookings: TicketLike[];
  moveMin?: number;
  /** The last ride out that day (`TravelMove`). */
  leaveByMin?: number;
  /** False: no day's end (`savedDayProblems`). */
  dayEnd?: boolean;
  /** The first day's booked arrival (`arrivalFloor`), for that day only. */
  arrival?: ArrivalFloor | null;
}): Map<string, string[]> {
  const day = dayOf(input.state, input.date);
  if (!day) return new Map();
  const items = [...day.items].sort((a, b) => a.sortOrder - b.sortOrder).map((i) => ({
    placeId: i.placeId, startMin: i.startMin, durationMin: i.durationMin, unchecked: isCustomStop(i.placeId),
  }));
  const onDay = items.map((i) => input.places.get(i.placeId)).filter((p) => p != null);
  const problems = savedDayProblems({
    date: day.date,
    items,
    places: input.places,
    traveller: travellerFor(input.state.prefs, input.state.cities.find((c) => c.cityId === day.cityId)?.budgetBand ?? null),
    bookedPlaceIds: bookedPlaceIds(input.bookings, onDay, day.date),
    moveMin: input.moveMin,
    leaveByMin: input.leaveByMin,
    dayEnd: input.dayEnd,
    arrival: day.date === input.state.trip.startDate ? input.arrival : null,
  });
  return new Map(items.map((it, k) => [it.placeId, problems[k]] as const).filter(([, p]) => p.length > 0));
}

/** Every planned day's lines, by date then stop key, each day worked out
 *  as the day box works out its one (`savedStopWarnings`), with that day's
 *  move. Days with nothing off are left out. */
export function tripStopWarnings(input: {
  state: TripState;
  places: Map<string, Map<string, PlaceInput>>;
  bookings: TicketLike[];
  moves?: Map<string, { minutes: number; leaveByMin?: number }> | null;
  /** The first day's booked arrival (`tripArrival`). */
  arrival?: ArrivalFloor | null;
}): Map<string, Map<string, string[]>> {
  const out = new Map<string, Map<string, string[]>>();
  for (const day of input.state.days) {
    const w = savedStopWarnings({ state: input.state, date: day.date, places: input.places.get(day.date) ?? new Map(), bookings: input.bookings, moveMin: input.moves?.get(day.date)?.minutes, leaveByMin: input.moves?.get(day.date)?.leaveByMin, arrival: input.arrival });
    if (w.size) out.set(day.date, w);
  }
  return out;
}

/** A shared plan's lines, by date then stop key: the same rules with the
 *  place's own facts only. The shared state holds no excludes or mobility
 *  needs, so nothing of the traveller's shows, and there is no day's end (a
 *  travel day's move isn't known here). A place sent without its facts
 *  (shared_trip before 0039) says nothing. */
export function sharedStopWarnings(plan: SharedPlan): Map<string, Map<string, string[]>> {
  const out = new Map<string, Map<string, string[]>>();
  for (const day of plan.state.days) {
    // The day's own city first, as on the trip page. Neither is known for a
    // day trip from shared_trip before 0040: it had a plan, so it was covered.
    const tier = day.city?.tier ?? plan.state.cities.find((c) => c.cityId === day.cityId)?.tier ?? "outline";
    const places = new Map([...plan.checkable].map(([id, p]) => [id, { ...p, coverageTier: tier }]));
    const w = savedStopWarnings({ state: plan.state, date: day.date, places, bookings: plan.tickets, dayEnd: false });
    if (w.size) out.set(day.date, w);
  }
  return out;
}
