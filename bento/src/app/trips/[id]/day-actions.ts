"use server";

import { pausedMessage, refuseWhilePaused } from "@/lib/maintenance/guard";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { copy } from "@/copy";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { retimeDay, type RetimeItem } from "@/lib/engine/retime";
import { travelFromGraph } from "@/lib/engine/travel";
import { fitPlace, fitUnchecked, type FitProblem } from "@/lib/engine/fit";
import { customStopKey, isCustomStop } from "@/lib/bento-man/custom-stop";
import type { PlaceInput, TravelFn, TravelMove } from "@/lib/engine/types";
import { arrivalsFor, movesFor, plannedDates, replanDay, travellerFor, type ReplanFailure } from "@/lib/bento-man/tools";
import { arrivalFloor, type ArrivalFloor } from "@/lib/engine/booked-arrival";
import { usualDayStart } from "@/lib/engine/schedule";
import { arrivalMin, lateMove, savedDayStart, toFive } from "@/lib/engine/travel-day";
import { SupabaseStore } from "@/lib/bento-man/store.supabase";
import { clock, dayBase } from "@/lib/bento-man/diff";
import { OutcomeUnknownError, StaleDayError, swapRouteOf, type DayCheck, type DayRow, type ItemRow, type TripState, type TripStore } from "@/lib/bento-man/store";
import { bookedPlaceIds } from "@/lib/vault/match";
import { daySeen } from "@/lib/trips/day-seen";
import { moveTo } from "./hold-to-drag";

/** The traveller's own edits to a day. They apply at once — drag, pin,
 *  remove are decisions, not suggestions — and the engine re-times the
 *  day so the clock never goes stale. "Re-plan this day" is the one
 *  action here that produces a proposal instead, because there the engine
 *  is choosing, and the traveller gets to say no (§08). */

const Base = z.object({ tripId: z.string().uuid(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });
const WithPlace = Base.extend({ placeId: z.string().min(1) });

const fmt = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString(copy.locale, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

export async function reorderDay(formData: FormData) {
  await refuseWhilePaused();
  const { store, tripId, date } = await guard(formData);
  const order = z.array(z.string()).safeParse(JSON.parse(String(formData.get("order") ?? "[]")));
  if (!order.success) redirect(`/trips/${tripId}?day=${date}`);
  const edited = await stopEdit(store, formData, date, (items) => {
    const byId = new Map(items.map((i) => [i.placeId, i]));
    const kept = order.data.map((id) => byId.get(id)).filter((i): i is ItemRow => Boolean(i));
    const missing = items.filter((i) => !order.data.includes(i.placeId));
    return [...kept, ...missing];
  });
  done(tripId, date, edited);
}

export async function moveItem(formData: FormData) {
  await refuseWhilePaused();
  const { store, tripId, date, placeId } = await guardPlace(formData);
  const dir = formData.get("dir") === "up" ? -1 : 1;
  const edited = await stopEdit(store, formData, date, (items) => {
    const i = items.findIndex((x) => x.placeId === placeId);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= items.length) return items;
    return moveTo(items, i, j);
  });
  done(tripId, date, edited);
}

export async function togglePin(formData: FormData) {
  await refuseWhilePaused();
  const { store, tripId, date, placeId } = await guardPlace(formData);
  const edited = await stopEdit(store, formData, date, (items) =>
    items.map((it) => (it.placeId === placeId ? { ...it, locked: !it.locked } : it)),
  );
  done(tripId, date, edited);
}

export async function removeItem(formData: FormData) {
  await refuseWhilePaused();
  const { store, tripId, date, placeId } = await guardPlace(formData);
  const edited = await stopEdit(store, formData, date, (items) => items.filter((it) => it.placeId !== placeId));
  done(tripId, date, edited);
}

/** A stop edit is written only onto the day the page showed: the form's
 *  `seen` (`daySeen`, a hash) must be the day this action reads, and the
 *  write is checked against that read under the trip lock (0036). A
 *  changed day writes nothing and says so; a write that timed out says it
 *  can't confirm either way. */
async function stopEdit(store: TripStore, formData: FormData, date: string, edit: (items: ItemRow[]) => ItemRow[]): Promise<{ lifted: boolean; error?: string }> {
  try {
    // No day (deleted, or the dates moved) or no city: the page showed a
    // day that isn't there any more, so this edit has nothing to apply to.
    const ctx = await dayClock(store, date);
    if (!ctx || String(formData.get("seen") ?? "") !== daySeen(ctx.day)) throw new StaleDayError(copy.day.editChanged);
    return await editDay(store, date, edit, ctx, readCheck(ctx));
  } catch (e) {
    // The store's own stale words are about adding: an edit says its own.
    if (e instanceof StaleDayError) return { lifted: false, error: copy.day.editChanged };
    if (e instanceof OutcomeUnknownError || e instanceof PastMidnightError) return { lifted: false, error: e.message };
    throw e;
  }
}

/** The engine re-plans the day around what is pinned; the result is a
 *  proposal in the conversation, same as if Bento Man had been asked. */
export async function replanDayAction(formData: FormData) {
  await refuseWhilePaused();
  const { store, tripId, date } = await guard(formData);
  const state = await store.state();
  const day = state.days.find((d) => d.date === date);
  // A free-text stop (0036) is no place the engine can plan around: the
  // proposal shows it out, and rejecting it keeps the day as it is.
  const pinned = (day?.items ?? []).filter((i) => i.locked && !isCustomStop(i.placeId));
  // With no pins, no ops: replanDay keeps the first stop's start itself
  // (and on a travel day, never before the move lets the traveller arrive).
  const ops = pinned.map((i) => ({ op: "pin" as const, place_id: i.placeId, time: i.startMin == null ? undefined : clock(i.startMin) }));
  const r = await replanDay(store, date, ops);
  // r.error is written for Bento Man (ids, tool calls): the page says why in
  // its own words.
  if ("error" in r) redirect(`/trips/${tripId}?day=${date}&error=${encodeURIComponent(replanError(r, pinned))}`);
  await store.append("assistant", copy.trip.replan.message(fmt(date), pinned.length, r.diff.summary), { summary: copy.trip.replan.summary(fmt(date)), days: [r.diff] });
  done(tripId, date);
}

// ------------------------------------------------------------------ inner

function replanError(r: ReplanFailure, pinned: ItemRow[]): string {
  const t = copy.trip.replan.errors;
  switch (r.reason) {
    case "not-a-day": return t.notADay;
    case "not-covered": return t.notCovered(r.city);
    case "unknown-place": {
      const name = pinned.find((i) => i.placeId === r.placeId)?.name;
      return t.placeGone(name && name !== r.placeId && name !== copy.plan.day.savedStop ? name : null);
    }
    case "booking-clash": return t.bookingClash(r.place, r.time);
    default: return t.failed;
  }
}

/** An edit refused because a stop would start after midnight. */
class PastMidnightError extends Error {}

/** Re-times the day after an edit. Returns whether a kept start was lifted
 *  to the travel day's arrival, so the page can say so. */
async function editDay(store: TripStore, date: string, edit: (items: ItemRow[]) => ItemRow[], read?: DayClock | null, expect?: DayCheck): Promise<{ lifted: boolean; day?: DayRow }> {
  const ctx = read === undefined ? await dayClock(store, date) : read;
  if (!ctx) return { lifted: false };
  const { day, places, move, kept } = ctx;
  const items = edit(day.items);

  const from = (dayStartMin: number) => retimeDay({
    date,
    items: retimeItems(items, places),
    places,
    travel: ctx.travel,
    pace: ctx.state.prefs.pace,
    dayStartMin,
  });
  let dayStart = ctx.dayStart;
  let timed = from(dayStart);
  // A lift that would push a stop past midnight, which a day can't hold,
  // isn't made: the travel card says what is wrong instead.
  if (kept != null && dayStart > kept && timed.items.some((t) => (t.startMin ?? 0) >= 24 * 60)) timed = from(dayStart = kept);

  // Nor is any other edit that would: a start is saved as a time of day.
  const late = timed.items.findIndex((x) => x.startMin >= 24 * 60);
  if (late >= 0) {
    const nameOf = (i: number) => items.find((x) => x.placeId === timed.items[i]?.placeId)?.name ?? null;
    throw new PastMidnightError(copy.day.pastMidnight(nameOf(late)!, late ? nameOf(late - 1) : null, clock(timed.items[late].startMin % (24 * 60))));
  }

  const next: DayRow = {
    ...day,
    items: timed.items.map((t, idx) => {
      const src = items.find((i) => i.placeId === t.placeId)!;
      return {
        ...src,
        sortOrder: idx,
        startMin: t.startMin,
        durationMin: t.durationMin,
        arriveMode: t.arriveBy?.mode ?? null,
        arriveMinutes: t.arriveBy?.minutes ?? null,
        arriveDetail: t.arriveBy?.detail ?? null,
      };
    }),
  };
  await store.saveDay(next, expect);
  return { lifted: move != null && kept != null && dayStart > kept, day: next };
}

interface DayClock {
  state: TripState;
  day: DayRow;
  places: Map<string, PlaceInput>;
  travel: TravelFn;
  move: TravelMove | undefined;
  /** The day's saved first start, which an edit keeps. */
  kept: number | null;
  dayStart: number;
  /** The first day's booked arrival with a time (`arrivalFloor`). */
  arrival: ArrivalFloor | null;
}

/** What re-timing a day reads: its stops, its city's places, the trains,
 *  and the start an edit keeps. One read, so a check of a place and the
 *  edit that adds it time the day the same way. `orNew` gives a route day
 *  with nothing saved yet an empty day, so a first stop can be added. */
async function dayClock(store: TripStore, date: string, orNew = false): Promise<DayClock | null> {
  // Without the city list there is no move, and without the bookings no
  // booked arrival: an edit never fails on them.
  const [state, graph, cities, bookings] = await Promise.all([store.state(), store.graph(), store.cities().catch(() => null), store.bookings().catch(() => [])]);
  const saved = state.days.find((d) => d.date === date);
  const routeCity = orNew && !saved ? plannedDates(state).get(date) : undefined;
  const day: DayRow | undefined = saved ?? (routeCity ? { date, cityId: routeCity, items: [] } : undefined);
  if (!day || !day.cityId) return null;
  const move = cities ? movesFor(state, graph, new Map(cities.map((c) => [c.id, c])))(date, day.cityId) : undefined;
  const places = new Map((await store.places(day.cityId)).map((p) => [p.id, p]));
  const starts = day.items.map((i) => i.startMin).filter((m): m is number => m != null);
  // The same rule as a re-plan: a travel day never starts before the move.
  const kept = starts.length ? Math.min(...starts) : null;
  const facts = cities ? new Map(cities.map((c) => [c.id, c])) : null;
  const arrival = facts && date === state.trip.startDate ? arrivalFloor(arrivalsFor(state, bookings, graph, facts)(date), move) : null;
  // A day with nothing saved starts after the booked arrival, as the planner
  // does; a kept start stays, and the day's lines say it is before it.
  const saved0 = savedDayStart(kept, usualDayStart(state.prefs.crowdTolerance), move);
  const dayStart = kept == null && arrival && arrival.floorMin < 24 * 60 ? Math.max(saved0, arrival.floorMin) : saved0;
  return { state, day, places, travel: travelFromGraph(graph, { mobility: state.prefs.mobility }), move, kept, dayStart, arrival };
}

/** The day as this read saw it, for the checked write (0038): its stops
 *  and its saved city (none for a route day with nothing saved yet), and
 *  the route and dates the same read gave it (0054). */
function readCheck(ctx: DayClock): DayCheck {
  const saved = ctx.state.days.find((d) => d.date === ctx.day.date);
  return { base: dayBase(ctx.day.items), wasCity: saved?.cityId ?? null, route: swapRouteOf(ctx.state) };
}

/** A day's stops as the re-timer takes them: a pin keeps its time. */
function retimeItems(items: ItemRow[], places: Map<string, PlaceInput>): RetimeItem[] {
  return items.map((i) => ({
    placeId: i.placeId,
    name: i.name,
    durationMin: i.durationMin ?? places.get(i.placeId)?.durationTypicalMin ?? 60,
    locked: i.locked,
    startMin: i.locked ? i.startMin : null,
    unchecked: isCustomStop(i.placeId),
  }));
}

/** Back to the day. `lifted` adds a key, never words: the page says it
 *  from its own data (`copy.plan.warnings.liftedStart`). */
function done(tripId: string, date: string, edited?: { lifted: boolean; error?: string }) {
  revalidatePath(`/trips/${tripId}`);
  if (edited?.error) redirect(`/trips/${tripId}?day=${date}&error=${encodeURIComponent(edited.error)}`);
  redirect(`/trips/${tripId}?day=${date}${edited?.lifted ? "&note=start-lifted" : ""}`);
}

// --------------------------------------------------- the rain mark

/** The rain mark off (0059): later re-plans of the day plan as usual. Only
 *  the mark changes, through the traveller's own session (RLS), under the
 *  trip lock (`clear_under_cover`), so an Accept at the same moment can't
 *  write it back. */
export async function clearRainDay(formData: FormData) {
  await refuseWhilePaused();
  const { db, tripId, date } = await guard(formData);
  const { error } = await db.rpc("clear_under_cover", { p_trip: tripId, p_date: date });
  if (error) throw error;
  revalidatePath(`/trips/${tripId}`);
  redirect(`/trips/${tripId}?day=${date}`);
}

async function guard(formData: FormData) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/sign-in");
  const parsed = Base.safeParse({ tripId: formData.get("tripId"), date: formData.get("date") });
  if (!parsed.success) redirect("/trips");
  return { db, user, store: new SupabaseStore(db, parsed.data.tripId, user.id), ...parsed.data };
}

async function guardPlace(formData: FormData) {
  const base = await guard(formData);
  const parsed = WithPlace.safeParse({ tripId: base.tripId, date: base.date, placeId: formData.get("placeId") });
  if (!parsed.success) redirect(`/trips/${base.tripId}`);
  return { ...base, placeId: parsed.data.placeId };
}

// ------------------------------------------------------- add a place

/** One of Bento's places the traveller can add to a day: its city's
 *  verified places, as `places_public` gives them. */
export interface DayPlaceOption {
  id: string;
  name: string;
  nameJa: string | null;
  category: string;
  /** Already one of this day's stops. */
  onDay: boolean;
}

export type AddPlaceResult =
  | { status: "added"; name: string; startMin: number | null; fits: boolean; praise: string[]; problems: FitProblem[]; notes: string[]; lifted: boolean }
  | { status: "doesnt-fit"; name: string; startMin: number; problems: FitProblem[]; notes: string[] }
  | { status: "error"; error: string };

const AddPlace = Base.extend({ placeId: z.string().min(1).max(120), anyway: z.boolean().default(false) });
const ad = copy.day.addPlace;

/** The places "Add a place" searches: Bento's verified places in that day's
 *  city, read through `places_public` (never `places`). The traveller's
 *  own trip only: RLS reads no other trip's state. */
export async function placesForDay(input: { tripId: string; date: string }): Promise<{ places: DayPlaceOption[] } | { error: string }> {
  const paused = pausedMessage("down");
  if (paused) return { error: paused };
  const parsed = Base.safeParse(input);
  if (!parsed.success) return { error: ad.errors.badInput };
  const signedIn = await signedInStore(parsed.data.tripId);
  if ("error" in signedIn) return signedIn;
  try {
    const state = await signedIn.store.state();
    const day = state.days.find((d) => d.date === parsed.data.date);
    const cityId = day?.cityId ?? plannedDates(state).get(parsed.data.date);
    if (!cityId) return { error: ad.errors.notADay };
    const onDay = new Set((day?.items ?? []).map((i) => i.placeId));
    const places = (await signedIn.store.places(cityId))
      .filter((p) => p.verificationStatus === "verified")
      .sort((a, b) => b.signature - a.signature || a.name.localeCompare(b.name))
      .map((p) => ({ id: p.id, name: p.name, nameJa: p.nameJa ?? null, category: p.category, onDay: onDay.has(p.id) }));
    return { places };
  } catch {
    return { error: ad.errors.failed };
  }
}

/** "Add a place": checks the place against the day in the engine
 *  (`fitPlace`), then adds it where it fits best. When it doesn't fit, it
 *  says why and adds nothing, unless the traveller asked to add it anyway;
 *  then it goes in at the same spot and the day shows its usual warnings.
 *  Applied at once and re-timed by `retimeDay`, like every hand edit. */
export async function addPlaceToDay(input: { tripId: string; date: string; placeId: string; anyway?: boolean }): Promise<AddPlaceResult> {
  const paused = pausedMessage();
  if (paused) return { status: "error", error: paused };
  const parsed = AddPlace.safeParse(input);
  if (!parsed.success) return { status: "error", error: ad.errors.badInput };
  const { tripId, date, placeId, anyway } = parsed.data;
  const signedIn = await signedInStore(tripId);
  if ("error" in signedIn) return { status: "error", error: signedIn.error };
  const { store } = signedIn;

  try {
    const ctx = await dayClock(store, date, true);
    if (!ctx) return { status: "error", error: ad.errors.notADay };
    const { state, day, places } = ctx;
    if (!(await plannable(store, ctx))) return { status: "error", error: ad.errors.notCovered };
    const place = places.get(placeId);
    if (!place || place.verificationStatus !== "verified") return { status: "error", error: ad.errors.notHere };
    if (day.items.some((i) => i.placeId === placeId)) return { status: "error", error: ad.errors.alreadyHere(place.name) };

    const bookings = await store.bookings();
    const fit = fitPlace({
      date,
      place,
      items: retimeItems(day.items, places),
      places,
      travel: ctx.travel,
      traveller: travellerFor(state.prefs, state.cities.find((c) => c.cityId === day.cityId)?.budgetBand ?? null),
      dayStartMin: ctx.dayStart,
      moveMin: ctx.move?.minutes,
      bookedPlaceIds: bookedPlaceIds(bookings, [place], date),
      usedPlaceIds: state.days.filter((d) => d.date !== date).flatMap((d) => d.items.map((i) => i.placeId)),
    });
    // A day nobody can arrive on fits nothing, whatever its hours say, nor
    // does a stop before the first day's booked arrival.
    const a = ctx.arrival;
    const late = noArrival(ctx) ?? (a && fit.startMin < a.floorMin
      ? { term: "no_arrival", text: copy.plan.fit.beforeBookedArrival(clock(a.atMin), a.kind, clock(toFive(a.floorMin))) } : null);
    if (late) {
      fit.fits = false;
      fit.problems = [late, ...fit.problems];
    }
    if (!fit.fits && !anyway) return { status: "doesnt-fit", name: place.name, startMin: fit.startMin, problems: fit.problems, notes: fit.notes };

    const row: ItemRow = {
      placeId: place.id,
      name: place.name,
      mapName: place.name,
      nameJa: place.nameJa ?? null,
      sortOrder: fit.at,
      startMin: fit.item.startMin,
      durationMin: fit.item.durationMin,
      locked: fit.item.locked,
      reason: fit.reason.reason || null,
      reasonTerms: fit.reason.terms,
      arriveMode: null,
      arriveMinutes: null,
      arriveDetail: null,
    };
    // Written only onto the day this was worked out from (0036).
    const edited = await editDay(store, date, (items) => [...items.slice(0, fit.at), row, ...items.slice(fit.at)], ctx, readCheck(ctx));
    revalidatePath(`/trips/${tripId}`);
    const saved = edited.day?.items.find((i) => i.placeId === place.id);
    return { status: "added", name: place.name, startMin: saved?.startMin ?? null, fits: fit.fits, praise: fit.fits ? fit.praise : [], problems: fit.problems, notes: fit.notes, lifted: edited.lifted };
  } catch (e) {
    // A write that timed out may have landed: say so, claim neither.
    if (e instanceof OutcomeUnknownError || e instanceof StaleDayError || e instanceof PastMidnightError) return { status: "error", error: e.message };
    return { status: "error", error: ad.errors.failed };
  }
}

export type AddCustomResult =
  | { status: "added"; name: string; startMin: number | null; problems: FitProblem[]; notes: string[] }
  | { status: "error"; error: string };

/** A name the traveller types: trimmed, single spaces, no control
 *  characters, something to key it by. The database checks the same. */
const CustomName = z.string()
  .transform((s) => s.replace(/\s+/g, " ").trim())
  .pipe(z.string().min(1).max(80).refine((s) => !/\p{Cc}/u.test(s) && customStopKey(s) != null));
const AddCustom = Base.extend({ name: CustomName, durationMin: z.number().int().min(5).max(720) });

/** "Add a place" for a place Bento doesn't know (0036). Nothing about it
 *  can be checked, and the result never says it fits: it goes in at the
 *  end of the day for the length the traveller gave, with the legs to it
 *  guessed, and the clock's own facts (over budget, past the day's end)
 *  said. The box marks it as unchecked. */
export async function addCustomStop(input: { tripId: string; date: string; name: string; durationMin: number }): Promise<AddCustomResult> {
  const paused = pausedMessage();
  if (paused) return { status: "error", error: paused };
  const parsed = AddCustom.safeParse(input);
  if (!parsed.success) return { status: "error", error: ad.errors.badInput };
  const { tripId, date, name, durationMin } = parsed.data;
  const key = customStopKey(name)!;
  const signedIn = await signedInStore(tripId);
  if ("error" in signedIn) return { status: "error", error: signedIn.error };
  const { store } = signedIn;

  try {
    const ctx = await dayClock(store, date, true);
    if (!ctx) return { status: "error", error: ad.errors.notADay };
    if (!(await plannable(store, ctx))) return { status: "error", error: ad.errors.notCovered };
    if (ctx.day.items.some((i) => i.placeId === key)) return { status: "error", error: ad.errors.alreadyHere(name) };

    const late = noArrival(ctx);
    const check = fitUnchecked({
      key,
      name,
      date,
      durationMin,
      items: retimeItems(ctx.day.items, ctx.places),
      places: ctx.places,
      travel: ctx.travel,
      pace: ctx.state.prefs.pace,
      dayStartMin: ctx.dayStart,
      moveMin: ctx.move?.minutes,
    });
    const row: ItemRow = {
      placeId: key,
      customName: name,
      name,
      mapName: null,
      nameJa: null,
      sortOrder: check.at,
      startMin: null,
      durationMin,
      locked: false,
      reason: null,
      reasonTerms: [],
      arriveMode: null,
      arriveMinutes: null,
      arriveDetail: null,
    };
    const edited = await editDay(store, date, (items) => [...items.slice(0, check.at), row, ...items.slice(check.at)], ctx, readCheck(ctx));
    revalidatePath(`/trips/${tripId}`);
    const saved = edited.day?.items.find((i) => i.placeId === key);
    return { status: "added", name, startMin: saved?.startMin ?? null, problems: [...(late ? [late] : []), ...check.problems], notes: check.notes };
  } catch (e) {
    if (e instanceof OutcomeUnknownError || e instanceof StaleDayError || e instanceof PastMidnightError) return { status: "error", error: e.message };
    return { status: "error", error: ad.errors.failed };
  }
}

/** Why nobody can be in the day's city that day (a flight or a boat that has
 *  gone, an arrival after midnight); null when they can. */
function noArrival(ctx: DayClock): FitProblem | null {
  const a = ctx.arrival;
  if (a && a.floorMin >= 24 * 60) return { term: "no_arrival", text: copy.plan.warnings.arrivalNoTime(clock(a.atMin), a.kind) };
  const usual = usualDayStart(ctx.state.prefs.crowdTolerance);
  if (!ctx.move || arrivalMin(usual, ctx.move) < 24 * 60) return null;
  const text = lateMove(usual, ctx.move);
  return text ? { term: "no_arrival", text } : null;
}

/** Bento can plan days in the day's own city: never add to one it can't. */
async function plannable(store: TripStore, ctx: DayClock): Promise<boolean> {
  const { state, day } = ctx;
  const tier = day.city?.tier ?? state.cities.find((c) => c.cityId === day.cityId)?.tier ?? (await store.cities()).find((c) => c.id === day.cityId)?.tier;
  return tier != null && tier !== "stub";
}

/** The signed-in traveller's store for their own trip. A client-called
 *  action returns words rather than redirecting. */
async function signedInStore(tripId: string): Promise<{ store: TripStore } | { error: string }> {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: ad.errors.signedOut };
  return { store: new SupabaseStore(db, tripId, user.id) };
}
