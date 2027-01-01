import type { SupabaseClient } from "@supabase/supabase-js";
import { SupabaseStore } from "@/lib/bento-man/store.supabase";
import { buildTripView, tripTravelDays } from "@/lib/bento-man/trip-view";
import { checkPasses } from "@/lib/engine/passes";
import { planDocument, type DocBooking } from "@/lib/trips/plan-document";
import { passesView } from "@/lib/trips/passes-view";
import { datesBetween } from "@/lib/trips/review";
import { tripStopWarningPlaces } from "@/lib/trips/stop-warnings";
import { tripRides } from "@/lib/trips/trip-rides";
import type { Graph } from "@/lib/transit/graph";
import { readGraphWith } from "@/lib/transit/load";
import { bookingRowOf, gapSourceOf, gapsFrom } from "@/lib/vault/store";
import { reminderFacts, type ReminderFacts } from "./trip-reminder";
import type { DueReminder } from "./send-reminders";

/** One due reminder's facts, read as the download (/trips/[id]/print) and the
 *  trip page read them, with the service-role client: the cron has no
 *  traveller session, and reads only the trip the reminder is for, by its id
 *  and owner. The plan itself, the bookings and the dismissals must read, or
 *  this throws and the reminder isn't claimed. The gaps, passes and
 *  closures may fail alone: that part is left out, as on the trip page.
 *  Never a booking reference.
 *
 *  The train network is read with the same client (`readGraphWith`), never
 *  through the shared `loadGraph`: that reads with the request's session,
 *  and the cron has none, so it would get an empty network (no trains, no
 *  passes, no flights) and cache it for the pages. `graphSource` lets one run
 *  read it once for every reminder. */
export async function loadReminderFacts(db: SupabaseClient, due: DueReminder, today: string, graphSource?: () => Promise<Graph>): Promise<ReminderFacts> {
  let own: Promise<Graph> | null = null;
  const network = graphSource ?? (() => (own ??= readGraphWith(db)));
  const store = new SupabaseStore(db, due.trip_id, due.user_id, network);
  const state = await store.state();
  if (!state.trip.startDate) throw new Error("trip has no start date");

  const { dayList } = buildTripView(state, null);
  const cityIds = [...new Set(state.days.map((d) => d.cityId).filter((c): c is string => Boolean(c)))];
  // Travel days feed the check's "which moves fly"; failing alone makes it partial.
  let travelRead = true;
  const travel = tripTravelDays(store, state).catch(() => {
    travelRead = false;
    return null;
  });
  const [placeLists, graph, { data: bookingRows, error: bookingsError }, { data: dismissals, error: dismissalsError }] = await Promise.all([
    Promise.all(cityIds.map((c) => store.places(c))),
    store.graph(),
    db.from("bookings").select("id, type, title, starts_at, ends_at, starts_time_known, ends_time_known, planned_on, city_id, to_city_id, place_id").eq("trip_id", due.trip_id),
    db.from("gap_dismissals").select("gap_key").eq("trip_id", due.trip_id),
  ]);
  if (bookingsError || !bookingRows) throw new Error("bookings read failed");
  if (dismissalsError) throw new Error("dismissals read failed");
  const dismissed = (dismissals ?? []).map((d) => d.gap_key as string);
  const rows = bookingRows.map(bookingRowOf);

  const [gaps, places, rides] = await Promise.all([
    gapsFrom(db, gapSourceOf(state, rows, dismissed), today, travel).catch(() => null),
    tripStopWarningPlaces(db, state).catch(() => null),
    tripRides(store, state).catch(() => null),
  ]);
  let passes = null;
  if (rides && state.trip.endDate && state.cities.length > 0) {
    try {
      passes = passesView(checkPasses(rides.rides, datesBetween(state.trip.startDate, state.trip.endDate), today), rides.uncertain);
    } catch {
      passes = null;
    }
  }

  const bookings: DocBooking[] = bookingRows.map((b) => ({
    id: b.id, type: b.type, title: b.title, startsAt: b.starts_at, endsAt: b.ends_at, plannedOn: b.planned_on,
    startTimeKnown: b.starts_time_known !== false, endTimeKnown: b.ends_time_known !== false,
  }));
  const doc = planDocument(state, dayList, bookings, new Map(placeLists.flat().map((p) => [p.id, p])), graph.stations);

  return reminderFacts({
    trip: { id: state.trip.id, title: state.trip.title, startDate: state.trip.startDate, endDate: state.trip.endDate },
    firstCity: state.cities.find((c) => c.nights > 0)?.name ?? null,
    days: state.days,
    doc,
    // A gap report that couldn't read everything may miss gaps, but the
    // ones it has are real: listed, never called complete.
    gaps,
    travelRead,
    passes,
    places,
    dismissed,
    today,
  });
}
