import { kyoto } from "../src/lib/places/seed/kyoto";
import { seedToPlaceInput } from "../src/lib/places/seed/to-input";
import { edges, stations } from "../src/lib/transit/seed";
import { tokyoToday } from "../src/lib/japan-date";
import type { FakeData, Row } from "./fake-supabase";

/** The one traveller and trip the browser journey signs in to: two nights
 *  in Kyoto, starting six weeks from today (Japan time), so it is always a
 *  trip still being planned. Places and stations come from the seeds, as
 *  if every Kyoto place were verified. Nothing here is a real account. */

export const TRAVELLER = {
  id: "00000000-0000-4000-8000-0000000000e2",
  email: "traveller@example.com",
  password: "journey-only-password",
};

export const TRIP_ID = "00000000-0000-4000-8000-00000000071a";
export const TRIP_TITLE = "Kyoto, two nights";
/** A second trip, right after Bento Man suggested its first route: no dates
 *  yet, the route waiting for Accept and nothing planned or booked, for the
 *  chat's own next steps (lib/trips/after-route.ts): dates, the bookings
 *  question, the places. */
export const FIRST_ROUTE_TRIP_ID = "00000000-0000-4000-8000-00000000072b";
export const FIRST_ROUTE_TITLE = "Kyoto, first route";
export const FIRST_ROUTE_MESSAGE = "00000000-0000-4000-8000-0000000c4a02";
/** The same trip again, walked through on a phone-sized screen. */
export const PHONE_ROUTE_TRIP_ID = "00000000-0000-4000-8000-00000000073c";
export const PHONE_ROUTE_TITLE = "Kyoto, on a phone";
/** A fourth trip with the same first route waiting, which the journey
 *  rejects. */
export const REJECT_ROUTE_TRIP_ID = "00000000-0000-4000-8000-00000000074d";
export const REJECT_ROUTE_TITLE = "Kyoto, second thoughts";
/** The dates the journey gives it: as the first trip's, six weeks out. */
export function firstRouteDates(today = tokyoToday()): { start: string; end: string } {
  const start = addDays(today, 42);
  return { start, end: addDays(start, 2) };
}
/** The trip's companions' link (0020): the fake's shared_trip answers it. */
export const SHARE_TOKEN = "0123456789abcdef0123456789abcdef";
const CITY = "kyoto-city";

function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** A point as PostgREST sends a geography column: hex EWKB, SRID 4326. */
function ewkb(lat: number | null | undefined, lon: number | null | undefined): string | null {
  if (lat == null || lon == null) return null;
  const buf = Buffer.alloc(25);
  buf.writeUInt8(1, 0);
  buf.writeUInt32LE(0x20000001, 1);
  buf.writeUInt32LE(4326, 5);
  buf.writeDoubleLE(lon, 9);
  buf.writeDoubleLE(lat, 17);
  return buf.toString("hex");
}

const time = (hhmm: string | null) => (hhmm ? `${hhmm}:00` : null);

/** A Kyoto seed place as a places_public row (the reverse of rowToPlace). */
function placeRow(seed: (typeof kyoto)[number]): Row {
  const p = seedToPlaceInput(seed);
  return {
    id: p.id, city_id: p.cityId, name: p.name, name_ja: seed.nameJa ?? null, category: p.category,
    coords: ewkb(p.lat, p.lon), nearest_station: p.nearestStation, station_walk_min: p.stationWalkMin,
    interest_tags: p.interestTags, energy: p.energy, crowd_level: p.crowdLevel, discovery: p.discovery,
    signature: p.signature, physical_demand: p.physicalDemand, duration_taste_min: p.durationTasteMin,
    duration_typical_min: p.durationTypicalMin, duration_full_min: p.durationFullMin, best_window: p.bestWindow,
    crowd_note: p.crowdNote ?? null, worth_it_if: p.worthItIf, skip_if: p.skipIf, local_tip: p.localTip ?? null,
    cost_jpy: p.costJpy, booking_req: p.bookingReq, booking_lead_days: p.bookingLeadDays,
    opens_at: time(p.opensAt), closes_at: time(p.closesAt), closed_weekdays: p.closedWeekdays,
    closed_dates: p.closedDates, conflicts_with: p.conflictsWith, pairs_with: p.pairsWith,
    verification_status: "verified", seasons: p.seasons, hours_vary: p.hoursVary, closed_yearly: p.closedYearly,
    evening_only: p.eveningOnly, many_closed_weekdays: p.manyClosedWeekdays, dated_hours: p.datedHours,
    // Read only by the stop warnings (0055), from the seed as a database with it holds it.
    part_closures: seed.partClosures ?? [],
    // Named only by the catalogue's place read for Bento Man (0059); null:
    // the category's default, as a database with it holds it.
    shelter: seed.shelter ?? null,
  };
}

const PLAN: { places: [string, string, number][] }[] = [
  { places: [["kyt-fushimi-inari", "09:00", 120], ["kyt-kiyomizu", "12:30", 90]] },
  { places: [["kyt-ninenzaka", "09:30", 60], ["kyt-kodaiji", "10:45", 60], ["kyt-yasaka-shrine", "12:00", 45]] },
  { places: [["kyt-kiyomizu", "09:00", 60]] },
];

export function journeyData(today = tokyoToday()): FakeData {
  const start = addDays(today, 42);
  const end = addDays(start, PLAN.length - 1);
  const city = { name: "Kyoto", coverage_tier: "deep" };

  const days = PLAN.map((day, i) => ({
    id: `00000000-0000-4000-8000-0000000d0${i}00`,
    trip_id: TRIP_ID,
    date: addDays(start, i),
    city_id: CITY,
    // A day planned for rain (0059): none here.
    under_cover: false,
    cities: city,
    itinerary_items: day.places.map(([placeId, at, minutes], j) => ({
      id: `00000000-0000-4000-8000-0000000d0${i}0${j + 1}`,
      day_id: `00000000-0000-4000-8000-0000000d0${i}00`,
      place_id: placeId, custom_name: null, sort_order: j, start_time: `${at}:00`, duration_min: minutes,
      locked: false, reason: null, reason_terms: [], arrive_mode: null, arrive_minutes: null, arrive_detail: null,
    })),
  }));

  // The second trip: two nights, no dates yet, its first route proposed.
  const routeCity = { cityId: CITY, name: "Kyoto", nights: 2, reason: null, budgetBand: null, arriveDate: null, departDate: null, tier: "deep" };
  const firstRoute = { summary: "Kyoto, two nights", route: { kind: "route", before: [], after: [routeCity], summary: "Kyoto, two nights", verdict: "fine", arithmetic: "2 nights, no city changes.", legs: [] }, days: [] };
  const message = (id: string, role: string, content: string, proposal: unknown, at: string, trip = FIRST_ROUTE_TRIP_ID) => ({
    id, trip_id: trip, role, content, proposed_diff: proposal, diff_status: proposal ? "proposed" : null,
    created_at: at, resolved_at: null, proposal_seen: null,
  });

  return {
    user: TRAVELLER,
    tables: {
      trips: [{
        id: TRIP_ID, user_id: TRAVELLER.id, title: TRIP_TITLE, start_date: start, end_date: end,
        party_size: 2, status: "planning", ride_picks: [], created_at: `${today}T00:00:00Z`, updated_at: `${today}T00:00:00Z`,
        // The computed column 0054 adds (trip_seen(trips)), as PostgREST
        // returns it with the row; the live database has it before the app
        // reads it.
        trip_seen: { start, end, route: "journey-route", days: "journey-days" },
      }, {
        id: FIRST_ROUTE_TRIP_ID, user_id: TRAVELLER.id, title: FIRST_ROUTE_TITLE, start_date: null, end_date: null,
        party_size: 2, status: "planning", ride_picks: [], created_at: `${today}T00:00:00Z`, updated_at: `${today}T00:00:00Z`,
        trip_seen: { start: null, end: null, route: "journey-first-route", days: "journey-first-days" },
      }, {
        id: PHONE_ROUTE_TRIP_ID, user_id: TRAVELLER.id, title: PHONE_ROUTE_TITLE, start_date: null, end_date: null,
        party_size: 2, status: "planning", ride_picks: [], created_at: `${today}T00:00:00Z`, updated_at: `${today}T00:00:00Z`,
        trip_seen: { start: null, end: null, route: "journey-phone-route", days: "journey-phone-days" },
      }, {
        id: REJECT_ROUTE_TRIP_ID, user_id: TRAVELLER.id, title: REJECT_ROUTE_TITLE, start_date: null, end_date: null,
        party_size: 2, status: "planning", ride_picks: [], created_at: `${today}T00:00:00Z`, updated_at: `${today}T00:00:00Z`,
        trip_seen: { start: null, end: null, route: "journey-reject-route", days: "journey-reject-days" },
      }],
      trip_cities: [{
        id: "00000000-0000-4000-8000-0000000c1700", trip_id: TRIP_ID, city_id: CITY, nights: PLAN.length - 1,
        sort_order: 0, budget_band: "mid", reason: null, arrive_date: start, depart_date: end, cities: city,
      }],
      itinerary_days: days,
      bookings: [{
        id: "00000000-0000-4000-8000-0000000b0001", trip_id: TRIP_ID, type: "accommodation", title: "Guesthouse near Gion",
        provider: null, reference_encrypted: null, starts_at: `${start}T15:00:00+00:00`, ends_at: `${end}T10:00:00+00:00`,
        starts_time_known: true, ends_time_known: true, planned_on: null, city_id: CITY, to_city_id: null, place_id: null,
        cost_jpy: null, cost_amount: null, cost_currency: null, file_path: null, notes: null,
      }],
      user_preferences: [{
        user_id: TRAVELLER.id, pace: "standard", interest_tags: ["history", "shrines"], energy: 0.5, crowd_tolerance: 0.5,
        discovery: 0.5, excludes: [], mobility: [], dietary: [], display_currency: "JPY", onboarded: true,
        apply_dates_without_asking: false,
        // Not yet answered (0057), so signing in meets the age question once.
        adult_confirmed_at: null,
      }],
      cities: [{ id: CITY, prefecture_id: "kyoto", name: "Kyoto", name_ja: "京都", coverage_tier: "deep" }],
      city_coverage: [{ city_id: CITY, name: "Kyoto", name_ja: "京都", coverage_tier: "deep", transit_note: null, verified_places: kyoto.length }],
      places_public: kyoto.map(placeRow),
      stations: stations.map((s) => ({
        id: s.id, name: s.name, name_ja: s.nameJa ?? null, city_id: s.cityId ?? null, coords: ewkb(s.lat, s.lon), lines: s.lines,
      })),
      station_edges: edges.map((e) => ({
        from_station: e.from, to_station: e.to, line: e.line, mode: e.mode, operator: e.operator ?? null,
        km: e.km ?? null, minutes: e.minutes, fare_jpy: e.fareJpy ?? null, stops: e.stops ?? 1, note: e.note ?? null,
      })),
      chat_messages: [
        message("00000000-0000-4000-8000-0000000c4a01", "user", "Two nights in Kyoto, please.", null, `${today}T01:00:00Z`),
        message(FIRST_ROUTE_MESSAGE, "assistant", "Kyoto for both nights: no packing in between.", firstRoute, `${today}T01:00:05Z`),
        message("00000000-0000-4000-8000-0000000c4b01", "user", "Two nights in Kyoto, please.", null, `${today}T01:00:00Z`, PHONE_ROUTE_TRIP_ID),
        message("00000000-0000-4000-8000-0000000c4b02", "assistant", "Kyoto for both nights: no packing in between.", firstRoute, `${today}T01:00:05Z`, PHONE_ROUTE_TRIP_ID),
        message("00000000-0000-4000-8000-0000000c4c01", "user", "Two nights in Kyoto, please.", null, `${today}T01:00:00Z`, REJECT_ROUTE_TRIP_ID),
        message("00000000-0000-4000-8000-0000000c4c02", "assistant", "Kyoto for both nights: no packing in between.", firstRoute, `${today}T01:00:05Z`, REJECT_ROUTE_TRIP_ID),
      ],
      trip_shares: [],
      trip_reviews: [],
      gap_dismissals: [],
      place_backgrounds_public: [],
      fx_rates: [],
    },
  };
}
