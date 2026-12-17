"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { copy } from "@/copy";
import { createClient } from "@/lib/supabase/server";
import { SupabaseStore } from "@/lib/bento-man/store.supabase";
import { OutcomeUnknownError, StaleDayError, swapRouteOf, type TripStore } from "@/lib/bento-man/store";
import { tripTravelDays } from "@/lib/bento-man/trip-view";
import { rideKey } from "@/lib/engine/cheaper";
import { travelFromGraph } from "@/lib/engine/travel";
import { rideChoiceDays, withRide } from "@/lib/trips/ride-choice";

/** Time or money on a travel day: the fastest way or the much cheaper one,
 *  as the traveller picks on the travel card. Saved on the trip with the
 *  day it re-times, in one call that checks both are still what this was
 *  worked out from (0044). The traveller's own trip only: RLS reads and
 *  writes no other, and no service role is used. */

const Choice = z.object({
  tripId: z.string().uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  from: z.string().regex(/^[a-z0-9-]{1,60}$/),
  to: z.string().regex(/^[a-z0-9-]{1,60}$/),
  way: z.enum(["fastest", "cheaper"]),
});
const t = copy.trip.travelDay.choice;

export async function chooseRide(formData: FormData) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/sign-in");
  const parsed = Choice.safeParse(Object.fromEntries(["tripId", "date", "from", "to", "way"].map((k) => [k, formData.get(k)])));
  if (!parsed.success) redirect("/trips");
  const { tripId, date, from, to, way } = parsed.data;
  const said = await save(new SupabaseStore(db, tripId, user.id), date, from, to, way === "cheaper");
  revalidatePath(`/trips/${tripId}`);
  revalidatePath(`/trips/${tripId}/vault`);
  redirect(`/trips/${tripId}?${new URLSearchParams({ day: date, ...said })}`);
}

/** Saves the pick. What the address then carries: the error's words, or a
 *  key for the note: the day's times moved or only the trains did. */
async function save(store: TripStore, date: string, from: string, to: string, cheaper: boolean): Promise<{ error: string } | { note: "ride-moved" | "ride-changed" } | Record<string, never>> {
  try {
    const [state, cities, graph] = await Promise.all([store.state(), store.cities(), store.graph()]);
    const legs = (await tripTravelDays(store, state)).get(date) ?? [];
    if (!legs.some((l) => l.fromCityId === from && l.toCityId === to && l.choice)) return { error: t.gone };
    const was = state.trip.cheaperRides ?? [];
    if (was.includes(rideKey(from, to)) === cheaper) return {};
    const rides = withRide(was, from, to, cheaper);
    const cityIds = [...new Set(state.days.map((d) => d.cityId).filter((c): c is string => Boolean(c)))];
    const places = new Map((await Promise.all(cityIds.map((c) => store.places(c)))).flat().map((p) => [p.id, p]));
    const days = rideChoiceDays({ state, graph, facts: new Map(cities.map((c) => [c.id, c])), places, travel: travelFromGraph(graph, { mobility: state.prefs.mobility }), rides });
    await store.chooseRide({ rides, was, route: swapRouteOf(state), days });
    return { note: days.some((d) => d.day.date === date) ? "ride-moved" : "ride-changed" };
  } catch (err) {
    if (err instanceof StaleDayError) return { error: t.changed };
    // A write that timed out may have landed: say so, claim neither.
    if (err instanceof OutcomeUnknownError) return { error: err.message };
    return { error: t.failed };
  }
}
