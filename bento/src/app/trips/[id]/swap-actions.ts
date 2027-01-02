"use server";

import { pausedMessage } from "@/lib/maintenance/guard";
import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { copy } from "@/copy";
import { createClient } from "@/lib/supabase/server";
import { SupabaseStore } from "@/lib/bento-man/store.supabase";
import { OutcomeUnknownError, StaleDayError, byRouteOrder, swapRouteOf, type SwapRoute, type SwapWrite, type TripStore } from "@/lib/bento-man/store";
import { dayBase } from "@/lib/bento-man/diff";
import { arrivalsFor, travellerFor } from "@/lib/bento-man/tools";
import { usualDayStart } from "@/lib/engine/schedule";
import { travelFromGraph } from "@/lib/engine/travel";
import { cityTrainMinutes } from "@/lib/engine/travel-day";
import type { PlaceInput } from "@/lib/engine/types";
import { planSwap, swapDateWord, type SwapBooking, type SwapPlan } from "@/lib/trips/swap-days";

/** Swapping two days' plans: "Swap with another day" on the trip page, or
 *  a held day tab dropped on another. `checkSwap` reads both days and
 *  returns the sheet's words and a token for what it read; nothing is
 *  written. `swapDays` works the swap out again from the days as they are
 *  now, refuses it if that isn't what the sheet showed (the token), and
 *  writes both days in one database call that checks them again under the
 *  trip lock (0037). The traveller's own trip only: RLS reads and writes
 *  no other, and no service role is used. Bookings are never changed. */

const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const Pair = z.object({ tripId: z.string().uuid(), a: Day, b: Day });
const Swap = Pair.extend({ token: z.string().regex(/^[0-9a-f]{64}$/) });
const e = copy.day.swap.errors;

export interface SwapSheetDay {
  date: string;
  /** "Tue 24 Nov" */
  dateWord: string;
  cityName: string;
  /** Has stops to move. */
  planned: boolean;
  why: string[];
  after: string[];
}

export interface SwapSheet {
  days: [SwapSheetDay, SwapSheetDay];
  free: boolean;
  bookings: string[];
}

export type CheckSwapResult = { status: "ok"; sheet: SwapSheet; token: string } | { status: "error"; error: string };
export type SwapResult = { status: "swapped" } | { status: "error"; error: string };

export async function checkSwap(input: { tripId: string; a: string; b: string }): Promise<CheckSwapResult> {
  const paused = pausedMessage("down");
  if (paused) return { status: "error", error: paused };
  const parsed = Pair.safeParse(input);
  if (!parsed.success) return { status: "error", error: e.badInput };
  const signedIn = await signedInStore(parsed.data.tripId);
  if ("error" in signedIn) return { status: "error", error: signedIn.error };
  try {
    const read = await readSwap(signedIn.store, parsed.data.a, parsed.data.b);
    if ("error" in read) return { status: "error", error: read.error };
    const { plan, cityName } = read;
    const side = (i: 0 | 1): SwapSheetDay => {
      const s = plan.sides[i];
      return { date: s.from, dateWord: swapDateWord(s.from), cityName: cityName(s.fromCityId), planned: s.items.length > 0, why: s.why, after: s.after };
    };
    return { status: "ok", sheet: { days: [side(0), side(1)], free: plan.free, bookings: plan.bookings }, token: read.token };
  } catch {
    return { status: "error", error: e.failed };
  }
}

export async function swapDays(input: { tripId: string; a: string; b: string; token: string }): Promise<SwapResult> {
  const paused = pausedMessage();
  if (paused) return { status: "error", error: paused };
  const parsed = Swap.safeParse(input);
  if (!parsed.success) return { status: "error", error: e.badInput };
  const { tripId, a, b, token } = parsed.data;
  const signedIn = await signedInStore(tripId);
  if ("error" in signedIn) return { status: "error", error: signedIn.error };
  try {
    const read = await readSwap(signedIn.store, a, b);
    if ("error" in read) return { status: "error", error: read.error };
    // Not what the sheet showed: the days, the route or the trains moved.
    if (read.token !== token) return { status: "error", error: e.changed };
    await signedIn.store.swapDays(read.writes, read.route);
    revalidatePath(`/trips/${tripId}`);
    revalidatePath(`/trips/${tripId}/vault`);
    return { status: "swapped" };
  } catch (err) {
    if (err instanceof StaleDayError) return { status: "error", error: e.changed };
    // A write that timed out may have landed: say so, claim neither.
    if (err instanceof OutcomeUnknownError) return { status: "error", error: err.message };
    return { status: "error", error: e.failed };
  }
}

// ------------------------------------------------------------------ inner

interface SwapRead {
  plan: SwapPlan;
  cityName: (id: string) => string;
  writes: [SwapWrite, SwapWrite];
  route: SwapRoute;
  token: string;
}

/** Both days as saved, the route, the trains and the bookings, and the
 *  swap worked out from them. One read for the check and the write, so
 *  they can't disagree. */
async function readSwap(store: TripStore, a: string, b: string): Promise<SwapRead | { error: string }> {
  if (a === b) return { error: e.same };
  const [state, facts, graph, tickets] = await Promise.all([store.state(), store.cities(), store.graph(), store.bookings()]);
  // In one order however a tie comes back: the beds, and so the token, follow it.
  const route = [...state.cities].sort(byRouteOrder);
  const saved = (d: string) => state.days.find((x) => x.date === d);
  const names = new Map<string, string>([...facts.map((f) => [f.id, f.name] as const), ...state.cities.map((c) => [c.cityId, c.name] as const)]);
  const cityName = (id: string) => names.get(id) ?? id;

  // The places both plans' stops refer to: each saved day's own city.
  const cityIds = [...new Set([saved(a)?.cityId, saved(b)?.cityId].filter((c): c is string => Boolean(c)))];
  const lists = await Promise.all(cityIds.map((c) => store.places(c)));
  const places = new Map<string, PlaceInput>(lists.flat().map((p) => [p.id, p]));
  const bookings: SwapBooking[] = tickets.map((t, i) => ({
    ...t, id: t.id ?? `booking-${i}`, startsAt: t.startsAt ?? null, startTimeKnown: t.startTimeKnown ?? false, plannedOn: t.plannedOn ?? null,
  }))
    // The bookings come back in no set order; the sheet's words are hashed
    // into the token, so they are put in one.
    .sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));

  const plan = planSwap({
    a,
    b,
    trip: state.trip,
    route,
    days: state.days,
    places,
    traveller: travellerFor(state.prefs, null),
    usualStartMin: usualDayStart(state.prefs.crowdTolerance),
    travel: travelFromGraph(graph, { mobility: state.prefs.mobility }),
    trainMinutes: cityTrainMinutes(graph, new Map(facts.map((f) => [f.id, f])), new Set(state.trip.ridePicks ?? [])),
    bookings,
    cityName,
    arrival: arrivalsFor(state, tickets, graph, new Map(facts.map((f) => [f.id, f]))),
  });
  if ("error" in plan) return { error: plan.error === "same" ? e.same : plan.error === "nothing" ? e.nothing : plan.error === "midnight" ? e.midnight : e.notADay };

  const [toB, toA] = plan.sides;
  const writes: [SwapWrite, SwapWrite] = [
    { day: { date: toB.to, cityId: toB.cityId, items: toB.items }, base: dayBase(saved(toB.to)?.items ?? []), wasCity: saved(toB.to)?.cityId ?? null },
    { day: { date: toA.to, cityId: toA.cityId, items: toA.items }, base: dayBase(saved(toA.to)?.items ?? []), wasCity: saved(toA.to)?.cityId ?? null },
  ];
  // What the sheet was worked out from and what would be written: a swap
  // is refused unless both are the same when the traveller says Swap.
  // Hashed, so no day's stops go to the browser.
  // The sheet's own words come from `plan`: a new booking or closure that
  // changes them, with no day changed, still refuses the swap.
  const beds = swapRouteOf(state);
  const token = createHash("sha256").update(JSON.stringify({ a, b, writes, plan, route: beds })).digest("hex");
  return { plan, cityName, writes, route: beds, token };
}

/** The signed-in traveller's store for their own trip. */
async function signedInStore(tripId: string): Promise<{ store: TripStore } | { error: string }> {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: e.signedOut };
  return { store: new SupabaseStore(db, tripId, user.id) };
}
