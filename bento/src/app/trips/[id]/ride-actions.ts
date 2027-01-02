"use server";

import { refuseWhilePaused } from "@/lib/maintenance/guard";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { copy } from "@/copy";
import { createClient } from "@/lib/supabase/server";
import { SupabaseStore } from "@/lib/bento-man/store.supabase";
import { dayBase } from "@/lib/bento-man/diff";
import { OutcomeUnknownError, StaleDayError, swapRouteOf, type TripStore } from "@/lib/bento-man/store";
import { tripTravelDays } from "@/lib/bento-man/trip-view";
import { ridePick, type WayName } from "@/lib/engine/cheaper";
import { daySeen } from "@/lib/trips/day-seen";
import { rideRetime, withRide } from "@/lib/trips/ride-choice";

/** Time or money on a travel day (the fastest way or the much cheaper one),
 *  or whether to fly, as the traveller picks on the travel card. A pick is saved on the trip
 *  (0044) and moves no time; the day is re-timed for the picked train only
 *  when they press the button that says so. The traveller's own trip only:
 *  RLS reads and writes no other, and no service role is used. */

const Choice = z.object({
  tripId: z.string().uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  from: z.string().regex(/^[a-z0-9-]{1,60}$/),
  to: z.string().regex(/^[a-z0-9-]{1,60}$/),
  way: z.enum(["fastest", "cheaper", "flight", "ground"]),
});
const t = copy.trip.travelDay.choice;

const Retime = z.object({
  tripId: Choice.shape.tripId,
  date: Choice.shape.date,
  seen: z.string().max(200),
  start: z.string().regex(/^\d{1,4}$/),
});

export async function chooseRide(formData: FormData) {
  await refuseWhilePaused();
  const { store, tripId, date, from, to, way } = await guard(Choice, formData);
  done(tripId, date, await save(store, date, from, to, way));
}

/** Times the day again from when the picked train gets there, as the button
 *  said it would. */
export async function retimeForRide(formData: FormData) {
  await refuseWhilePaused();
  const { store, tripId, date, seen, start } = await guard(Retime, formData);
  done(tripId, date, await retime(store, date, seen, Number(start)));
}

async function guard<T extends { tripId: string }>(schema: z.ZodType<T>, formData: FormData): Promise<T & { store: TripStore }> {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/sign-in");
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/trips");
  return { ...parsed.data, store: new SupabaseStore(db, parsed.data.tripId, user.id) };
}

/** Back to the day. The address carries an error's words, or a key for the
 *  note and the journey it is about. */
type Said = { error: string } | { note: "ride-changed"; ride: string } | { note: "ride-retimed" } | Record<string, never>;

function done(tripId: string, date: string, said: Said): never {
  revalidatePath(`/trips/${tripId}`);
  revalidatePath(`/trips/${tripId}/vault`);
  redirect(`/trips/${tripId}?${new URLSearchParams({ day: date, ...said })}`);
}

async function save(store: TripStore, date: string, from: string, to: string, way: WayName): Promise<Said> {
  try {
    const state = await store.state();
    const legs = (await tripTravelDays(store, state)).get(date) ?? [];
    // A page from before the choice changed may offer a way that isn't one now.
    if (!legs.some((l) => l.fromCityId === from && l.toCityId === to && l.choice && way in l.choice)) return { error: t.gone };
    const was = state.trip.ridePicks ?? [];
    // Against what they picked, not the way shown: picking the way Bento
    // goes anyway keeps it theirs.
    if (was.includes(ridePick(from, to, way))) return {};
    await store.chooseRide(withRide(was, from, to, way), was);
    return { note: "ride-changed", ride: `${from}>${to}` };
  } catch (err) {
    return { error: failed(err, t.changed) };
  }
}

async function retime(store: TripStore, date: string, seen: string, start: number): Promise<Said> {
  try {
    const state = await store.state();
    const day = state.days.find((d) => d.date === date);
    const plan = await rideRetime(store, state, date);
    if (!day || !plan || plan.pastMidnight || daySeen(day) !== seen || plan.startMin !== start) return { error: copy.day.editChanged };
    if (plan.changes) await store.saveDay({ ...day, items: plan.rows }, { base: dayBase(day.items), wasCity: day.cityId, route: swapRouteOf(state) });
    return { note: "ride-retimed" };
  } catch (err) {
    return { error: failed(err, copy.day.editChanged) };
  }
}

/** What went wrong, in the page's words. A write that timed out may have
 *  landed: it says so, and claims neither. */
function failed(err: unknown, stale: string): string {
  if (err instanceof StaleDayError) return stale;
  if (err instanceof OutcomeUnknownError) return err.message;
  return t.failed;
}
