import { createClient } from "@/lib/supabase/server";
import { selectAll } from "@/lib/supabase/select-all";
import { readPoint } from "@/lib/transit/point";
import { isCalendarDate } from "@/lib/calendar-date";
import type { PartClosure, PlaceInput } from "./types";
import type { CoverageTier } from "@/lib/types";

/** Every place the engine may consider in a city, through the verification
 *  gate: judgement fields on unverified records arrive as NULL, which is
 *  exactly what makes them unschedulable (filter.ts). */
export async function loadPlacesForCity(cityId: string): Promise<PlaceInput[]> {
  const db = await createClient();
  const [{ data: city, error: e1 }, rows] = await Promise.all([
    db.from("cities").select("coverage_tier").eq("id", cityId).maybeSingle(),
    // Paged so the API's row limit can't silently drop places.
    selectAll((from, to) => db.from("places_public").select(PLACE_COLUMNS, { count: "exact" }).eq("city_id", cityId).order("id").range(from, to)),
  ]);
  if (e1) throw e1;
  const tier = (city?.coverage_tier ?? "stub") as CoverageTier;

  return rows.map((r) => rowToPlace(r, tier));
}

/** The places_public columns rowToPlace reads, and nothing else: every
 *  traveller-facing loader selects these rather than "*" (the view's
 *  last_verified and sources are never read). place-columns.test.ts keeps
 *  this list equal to what rowToPlace reads; a column added to the view and
 *  to rowToPlace goes here too. Every name must exist in the view, or the
 *  whole request fails: the list needs 0032, 0033 and 0035 on the database. One
 *  literal, so the client can type the rows. */
export const PLACE_COLUMNS =
  "id, city_id, name, name_ja, category, coords, nearest_station, station_walk_min, interest_tags, energy, crowd_level, discovery, signature, physical_demand, duration_taste_min, duration_typical_min, duration_full_min, best_window, crowd_note, worth_it_if, skip_if, local_tip, cost_jpy, booking_req, booking_lead_days, opens_at, closes_at, closed_weekdays, closed_dates, conflicts_with, pairs_with, verification_status, seasons, hours_vary, closed_yearly, evening_only, many_closed_weekdays, dated_hours";

const CLOCK = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

/** dated_hours as stored (0046 checks it): entries that aren't a real
 *  calendar date with two HH:MM times, closing after opening, are dropped.
 *  Each must be text already: a list or object that only reads as one once
 *  turned into text is dropped too. */
export function readDatedHours(v: unknown): { date: string; opens: string; closes: string }[] {
  if (!Array.isArray(v)) return [];
  return v.filter((h): h is { date: string; opens: string; closes: string } =>
    h != null && typeof h === "object" &&
    typeof h.date === "string" && typeof h.opens === "string" && typeof h.closes === "string" &&
    isCalendarDate(h.date) && CLOCK.test(h.opens) && CLOCK.test(h.closes) && h.closes > h.opens)
    .map((h) => ({ date: h.date, opens: h.opens, closes: h.closes }));
}

/** part_closures as stored (0055 checks it): entries without a part's name
 *  or with dates that aren't YYYY-MM-DD are dropped. Not in PLACE_COLUMNS
 *  or rowToPlace: only the traveller's warnings read it (stop-warnings.ts,
 *  shared-plan.ts), so Bento Man's places never carry it. */
export function readPartClosures(v: unknown): PartClosure[] {
  if (!Array.isArray(v)) return [];
  return v.filter((c): c is PartClosure =>
    c != null && typeof c === "object" && typeof c.part === "string" && c.part.trim() !== "" &&
    Array.isArray(c.dates) && c.dates.length > 0 && c.dates.every((d: unknown) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)))
    .map((c) => ({ part: c.part, dates: [...c.dates] }));
}

/** The place with its part closures put on, when it has any: a place
 *  without keeps the shape it had before 0055. */
export function withPartClosures(p: PlaceInput, stored: unknown): PlaceInput {
  const partClosures = readPartClosures(stored);
  return partClosures.length ? { ...p, partClosures } : p;
}

/** A places_public row as the engine reads it. Shared with Bento Man's
 *  store so both paths read the same gate the same way. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function rowToPlace(r: any, tier: CoverageTier): PlaceInput {
  const point = readPoint(r.coords);
  return {
    id: r.id,
    cityId: r.city_id,
    name: r.name,
    nameJa: r.name_ja ?? null,
    category: r.category,
    interestTags: r.interest_tags ?? [],
    energy: num(r.energy),
    crowdLevel: num(r.crowd_level),
    discovery: num(r.discovery),
    signature: num(r.signature) ?? 0.5,
    physicalDemand: num(r.physical_demand),
    durationTasteMin: r.duration_taste_min,
    durationTypicalMin: r.duration_typical_min,
    durationFullMin: r.duration_full_min,
    bestWindow: r.best_window ?? [],
    skipIf: r.skip_if ?? [],
    worthItIf: r.worth_it_if ?? [],
    costJpy: r.cost_jpy,
    bookingReq: r.booking_req ?? "none",
    bookingLeadDays: r.booking_lead_days,
    opensAt: r.opens_at ? String(r.opens_at).slice(0, 5) : null,
    closesAt: r.closes_at ? String(r.closes_at).slice(0, 5) : null,
    hoursVary: r.hours_vary === true,
    // The loaders name this column, so they need 0033 on the database. A
    // row without it (the shared plan's) is not evening-only.
    eveningOnly: r.evening_only === true,
    closedWeekdays: r.closed_weekdays ?? [],
    // The loaders name this column, so they need 0035 on the database. A
    // row without it (the shared plan's) has none.
    manyClosedWeekdays: r.many_closed_weekdays ?? [],
    closedDates: r.closed_dates ?? [],
    // The loaders name this column, so they need 0046 on the database. A
    // row without it (an older shared plan's) has none.
    datedHours: readDatedHours(r.dated_hours),
    // The loaders name this column, so they need 0032 on the database. A
    // row without it (the shared plan's) has no yearly closures.
    closedYearly: r.closed_yearly ?? [],
    conflictsWith: r.conflicts_with ?? [],
    pairsWith: r.pairs_with ?? [],
    verificationStatus: r.verification_status,
    coverageTier: tier,
    nearestStation: r.nearest_station,
    stationWalkMin: r.station_walk_min,
    lat: point?.lat ?? null,
    lon: point?.lon ?? null,
    seasons: r.seasons ?? [],
    crowdNote: r.crowd_note,
    localTip: r.local_tip,
  };
}

const num = (v: unknown): number | null => (v == null ? null : Number(v));
