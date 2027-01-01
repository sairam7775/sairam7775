import { copy } from "@/copy";

/** The walkthrough, one short tour per page. A step with a `target` points
 *  at the element marked `data-tour="<target>"`; with none (or when that
 *  element isn't on the page right now) it is a centred card. The words are
 *  in `copy.tour`; this file only says where each step points. The tour only
 *  points; it never changes anything. */

export type TourId = "trips" | "trip" | "vault";

export interface TourStep {
  target?: string;
  title: string;
  body: string;
}

const t = copy.tour;

export const TOURS: Record<TourId, TourStep[]> = {
  trips: [
    t.trips.welcome,
    { target: "new-trip", ...t.trips.newTrip },
    t.trips.open,
  ],
  // In the page's order, ending on planning the days: Bookings is a side page.
  trip: [
    { target: "chat", ...t.trip.chat },
    { target: "edit-trip", ...t.trip.edit },
    { target: "vault", ...t.trip.vault },
    { target: "day-box", ...t.trip.dayBox },
    t.trip.end,
  ],
  // In the page's order (the way back sits near the top, under Bento Man's
  // bubble; the form comes further down, named in the first card), ending on
  // the way back to planning.
  vault: [
    t.vault.intro,
    { target: "back-to-plan", ...t.vault.back },
  ],
};

export const TOUR_IDS = Object.keys(TOURS) as TourId[];
