/** What Bento Man's tools read and write, behind one interface.
 *
 *  Two implementations: Supabase for the product (store.supabase.ts), and
 *  an in-memory one here for the eval set and the tests, so the whole
 *  conversation layer runs without a database — the same way the engine
 *  runs without one. */
import type { CityName } from "@/lib/places/name-search";
import type { PlaceInput } from "@/lib/engine/types";
import type { CityFacts } from "@/lib/engine/route";
import type { Graph } from "@/lib/transit/graph";
import type { BudgetBand, CoverageTier, InterestTag, TravelPace, TripStatus } from "@/lib/types";
import type { DayBaseItem, Proposal } from "./diff";
import type { TicketLike } from "@/lib/vault/match";
import type { PlaceBackground } from "@/lib/places/backgrounds";
import { copy } from "@/copy";

/** A date change the database refused twice because the plan (its stops
 *  or route) changed while it was worked out (0054's update_trip_dates).
 *  Nothing moved. Its message is the Edit trip form's; Bento Man's tool
 *  gets its own existing words instead (tools.ts). */
export class PlanChangedError extends Error {
  constructor() {
    super(copy.plan.dates.planChangedMeanwhile);
    this.name = "PlanChangedError";
  }
}

/** What a trip's dates, route and days with stops are now, as the
 *  database works it out (0054's itinerary_seen, read as trip_seen). Only
 *  ever compared whole, by the database; never shown, never sent to the
 *  browser or to Bento Man. */
export type TripSeen = Record<string, unknown>;

/** A write whose outcome isn't known: the call to the database didn't
 *  answer in time, and it may have committed. Its message is the
 *  traveller's ("check the plan"); claim neither success nor failure. */
export class OutcomeUnknownError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OutcomeUnknownError";
  }
}

/** There is no such trip, or it isn't theirs. Any other failure of the read
 *  is thrown as it came: the trip may well be there. */
export class TripNotFoundError extends Error {
  constructor() {
    super("trip not found");
    this.name = "TripNotFoundError";
  }
}

/** A day changed between the read an edit was worked out from and its
 *  write: nothing was written. The message is the traveller's. */
export class StaleDayError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StaleDayError";
  }
}

export interface Prefs {
  pace: TravelPace;
  interestTags: InterestTag[];
  energy: number;
  crowdTolerance: number;
  discovery: number;
  excludes: string[];
  mobility: string[];
  dietary: string[];
  displayCurrency: string;
  /** False until the traveller has answered anything — onboarding runs. */
  set: boolean;
  /** The traveller said Bento Man may change trip dates without asking
   *  (#6). Only the traveller's own action sets it, never a tool. */
  autoApplyDates: boolean;
}

/** What the set_preferences tool may write: everything but the flags. */
export type PrefsPatch = Partial<Omit<Prefs, "set" | "autoApplyDates">>;

export const DEFAULT_PREFS: Prefs = {
  pace: "standard",
  interestTags: [],
  energy: 0.5,
  crowdTolerance: 0.5,
  discovery: 0.5,
  excludes: [],
  mobility: [],
  dietary: [],
  displayCurrency: "JPY",
  set: false,
  autoApplyDates: false,
};

export interface TripMeta {
  id: string;
  title: string | null;
  startDate: string | null;
  endDate: string | null;
  partySize: number;
  status: TripStatus;
  /** The journeys the traveller picked a way for, the fastest or the
   *  cheaper (0044), each by `ridePick`. Absent where it wasn't read. */
  ridePicks?: string[];
}

export interface TripCityRow {
  cityId: string;
  name: string;
  tier: CoverageTier;
  nights: number;
  sortOrder: number;
  budgetBand: BudgetBand | null;
  reason: string | null;
  arriveDate: string | null;
  departDate: string | null;
}

export interface ItemRow {
  id?: string;
  placeId: string;
  /** A free-text stop's name as the traveller typed it (0036); its
   *  placeId is then `customStopKey(customName)`. */
  customName?: string | null;
  name: string;
  /** The current public place name used for a map link; null if it left the public view. */
  mapName?: string | null;
  nameJa?: string | null;
  sortOrder: number;
  startMin: number | null;
  durationMin: number | null;
  locked: boolean;
  reason: string | null;
  reasonTerms: string[];
  arriveMode: string | null;
  arriveMinutes: number | null;
  arriveDetail: string | null;
}

export interface DayRow {
  id?: string;
  date: string;
  cityId: string | null;
  /** The day's own city as the catalogue knows it, read with the day: a
   *  day trip's city is often not on the route, and its name and coverage
   *  must not depend on that. Absent when the store didn't read it. */
  city?: { name: string; tier: CoverageTier } | null;
  items: ItemRow[];
}

export interface TripState {
  trip: TripMeta;
  prefs: Prefs;
  cities: TripCityRow[];
  days: DayRow[];
  /** A proposal the traveller has not answered yet. */
  pendingProposal: { id: string; summary: string } | null;
  /** The trip's fingerprint, read before everything else here (0054);
   *  null from a database without it. Never part of `trip`: TripMeta goes
   *  back to Bento Man in tool results. */
  seen?: TripSeen | null;
}

export interface TripPatch {
  startDate?: string | null;
  endDate?: string | null;
  partySize?: number;
  title?: string | null;
}

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface TripStore {
  state(): Promise<TripState>;
  savePreferences(p: PrefsPatch): Promise<Prefs>;
  /** The traveller's answer to "change dates without asking?". */
  setAutoApplyDates(on: boolean): Promise<void>;
  setTripDates(p: TripPatch): Promise<TripMeta>;
  /** The trip as setTripDates would leave it, refused with the same message
   *  if it would refuse, and nothing written. `route` checks the range
   *  against a route proposed alongside instead of the accepted one. */
  previewTripDates(p: TripPatch, route?: { nights: number }[]): Promise<TripMeta>;
  cities(): Promise<CityFacts[]>;
  places(cityId: string): Promise<PlaceInput[]>;
  /** Places by name, by the shared rules (`places/name-search.ts`). */
  searchPlaces(query: string, cityId?: string | null): Promise<PlaceInput[]>;
  /** Every city's English and Japanese name: a query may name the city
   *  beside the place, and a tool re-checking a search's matches passes them. */
  cityNames(): Promise<CityName[]>;
  /** Every place's id, city, names, category and signature (no other
   *  fields), for a tool that must judge a name against all of them. */
  placeNames(): Promise<PlaceInput[]>;
  /** The place's checked background (0027), or null when it has none yet. */
  background(placeId: string): Promise<PlaceBackground | null>;
  /** Counts a traveller asking about a place with no checked background,
   *  so the most-asked get written first. Never throws: a failed count
   *  must not cost the traveller their answer. */
  noteBackgroundAsk(placeId: string): Promise<void>;
  graph(): Promise<Graph>;
  /** The trip's bookings, as much as the planner needs to know a ticket is
   *  held (lib/vault/match.ts). Never the reference. */
  bookings(): Promise<TicketLike[]>;
  history(limit: number): Promise<ChatTurn[]>;
  append(role: "user" | "assistant", content: string, proposal?: Proposal | null, id?: string): Promise<{ id: string }>;
  /** Writes the accepted proposal into the itinerary. */
  /** Apply an accepted proposal. With `messageId` (the stored proposal), the
   *  claim on it, the route, every day and the closing of older proposals are
   *  one transaction. */
  applyProposal(p: Proposal, messageId?: string): Promise<void>;
  /** Replaces one day's stops with the traveller's own edit (reorder, pin,
   *  remove), already re-timed by the engine. The other path by which a
   *  plan changes — and it is the traveller's hand, never the model's.
   *  With `expect` (the day as the edit read it: its `dayBase` and its saved
   *  city, null when nothing is saved for it), the write happens only if
   *  the day is still that, under the trip lock, and throws `StaleDayError`
   *  otherwise (0038 `replace_day_items_checked`, six arguments). */
  saveDay(day: DayRow, expect?: DayCheck): Promise<void>;
  /** Two days' plans trading dates ("Swap with another day"), already
   *  re-timed: both written in one call under the trip lock, and only if
   *  each day is still `base` (its `dayBase`) in `wasCity` (its saved city,
   *  null when nothing is saved for it). Otherwise `StaleDayError` and
   *  nothing written (0037 `swap_day_plans`). */
  swapDays(days: [SwapWrite, SwapWrite], route: SwapRoute): Promise<void>;
  /** The trip's picks between the fastest and the cheaper way
   *  (`TripMeta.ridePicks`), written only over the ones they were worked out
   *  from (`was`), else `StaleDayError` and nothing written. Moves no saved
   *  time. */
  chooseRide(picks: string[], was: string[]): Promise<void>;
  /** From now on, stamp proposals with the trip as this request last read
   *  it, not as it first read it (0054). Only for a turn whose own write
   *  moved the trip (an applied date change) before it proposed anything:
   *  what it proposes next is worked out on that read. */
  restamp(): Promise<void>;
}

/** The day a checked hand edit was worked out from (0038), and the route
 *  and dates the same read gave it (0054: `swapRouteOf` of that read). */
export interface DayCheck {
  base: DayBaseItem[];
  wasCity: string | null;
  route: SwapRoute;
}

/** The route a swap was worked out from, as swap_day_plans (0037)
 *  compares it under the trip lock: the trip's dates and each stay in
 *  order. A route that changed since means the beds and moves the sheet
 *  showed may not hold. */
export interface SwapRoute {
  start: string | null;
  end: string | null;
  cities: { city_id: string; nights: number; sort_order: number; arrive_date: string | null; depart_date: string | null }[];
}

/** The route's order. Two stays may share a position: then by city, as
 *  0037 orders them (`collate "C"`; the ids are ASCII, so JS `<` agrees). */
export function byRouteOrder(x: { sortOrder: number; cityId: string }, y: { sortOrder: number; cityId: string }): number {
  return x.sortOrder - y.sortOrder || (x.cityId < y.cityId ? -1 : x.cityId > y.cityId ? 1 : 0);
}

/** The route of `state` as a swap compares it. */
export function swapRouteOf(state: Pick<TripState, "trip" | "cities">): SwapRoute {
  return {
    start: state.trip.startDate,
    end: state.trip.endDate,
    cities: [...state.cities]
      .sort(byRouteOrder)
      .map((c) => ({ city_id: c.cityId, nights: c.nights, sort_order: c.sortOrder, arrive_date: c.arriveDate, depart_date: c.departDate })),
  };
}

/** One side of a swap as the store writes it. */
export interface SwapWrite {
  day: DayRow;
  base: DayBaseItem[];
  wasCity: string | null;
}

/** Nights between two ISO dates, or null. */
export function nightsBetween(start: string | null, end: string | null): number | null {
  if (!start || !end) return null;
  return Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000);
}

/** "YYYY-MM-DD" moved by n days. */
export function shiftDate(date: string, n: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
}

/** What a change of trip dates means for the accepted plan, decided before
 *  anything is written. Both stores and both callers (the Edit trip form and
 *  Bento Man's set_trip_dates) go through this, so they agree.
 *
 *  - `changed`: the dates actually differ. Saving a rename with the same
 *    dates is not a date change and must not close pending day plans.
 *  - `error`: the new range can't hold the accepted route. Laying a 9-night
 *    route into 3 nights would look like a working plan and isn't one.
 *  - `shift`: how far the start moved. The route is laid from the start, so
 *    planned days move by the same amount to stay on their city's dates.
 *  - A planned day that would land outside the new range is refused too,
 *    rather than deleted (someone's plan) or left showing after the trip ends. */
export function planDateChange(
  current: { startDate: string | null; endDate: string | null },
  next: { startDate?: string | null; endDate?: string | null },
  route: { nights: number }[],
  /** Dates of days that have stops planned. */
  plannedDays: string[] = [],
): { changed: boolean; error: string | null; shift: number; startDate: string | null; endDate: string | null } {
  const startDate = next.startDate !== undefined ? next.startDate : current.startDate;
  const endDate = next.endDate !== undefined ? next.endDate : current.endDate;
  const changed = startDate !== current.startDate || endDate !== current.endDate;
  if (!changed) return { changed, error: null, shift: 0, startDate, endDate };

  if (startDate && endDate && endDate < startDate) {
    return { changed, error: copy.plan.dates.endBeforeStart, shift: 0, startDate, endDate };
  }
  const tripNights = nightsBetween(startDate, endDate);
  const routeNights = route.reduce((s, c) => s + c.nights, 0);
  if (route.length && tripNights != null && routeNights > tripNights) {
    return {
      changed,
      error: copy.plan.dates.tooShort(routeNights, tripNights),
      shift: 0,
      startDate,
      endDate,
    };
  }
  const shift = current.startDate && startDate ? nightsBetween(current.startDate, startDate)! : 0;
  const outside = plannedDays
    .map((d) => shiftDate(d, shift))
    .filter((d) => (startDate != null && d < startDate) || (endDate != null && d > endDate))
    .sort();
  if (outside.length) {
    const fmt = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString(copy.locale, { day: "numeric", month: "short", timeZone: "UTC" });
    return {
      changed,
      error: copy.plan.dates.daysOutside(outside.map(fmt).join(", ")),
      shift: 0,
      startDate,
      endDate,
    };
  }
  return { changed, error: null, shift, startDate, endDate };
}
