import type { RouteLegAssessment } from "@/lib/engine/route";
import type { TripStore } from "@/lib/bento-man/store";
import { tripTravelDays } from "@/lib/bento-man/trip-view";

/** Each travel day's trains, for the luggage cards. Never rejects: null when
 *  a read fails or the trip has no dates, so the cards stay off. An empty
 *  map would say instead that the trains are unknown on every move. */
export async function loadTravelDays(store: Pick<TripStore, "state" | "cities" | "graph">): Promise<Map<string, RouteLegAssessment[]> | null> {
  try {
    // The cities are read beside the state, not after it: the store keeps
    // them for `tripTravelDays`.
    const [state] = await Promise.all([store.state(), store.cities()]);
    if (!state.trip.startDate || !state.trip.endDate) return null;
    return await tripTravelDays(store, state);
  } catch {
    return null;
  }
}
