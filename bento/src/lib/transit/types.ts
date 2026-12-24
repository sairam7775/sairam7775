/** The transit graph the planner routes over. Pure data — no framework,
 *  no network — so the same types serve the engine, the seed, the GTFS
 *  importer and the tests. */

export type Mode = "rail" | "walk" | "ferry" | "bus" | "flight";

export interface Station {
  id: string;
  name: string;
  nameJa?: string | null;
  cityId?: string | null;
  lat?: number | null;
  lon?: number | null;
  lines: string[];
}

/** A directed hop. Adjacent stations on a line, or a longer run for
 *  services that skip stops (then `stops` says how many arrivals). */
export interface Edge {
  from: string;
  to: string;
  /** Includes the service where it matters for the traveller:
   *  "JR Nara Line · Local" and "JR Nara Line · Miyakoji Rapid" are
   *  different lines, because changing between them is a transfer. */
  line: string;
  mode: Mode;
  /** Fare-band key, e.g. "jr-west". Null for walks. */
  operator?: string | null;
  km?: number | null;
  minutes: number;
  /** Exact fare for this edge when set; otherwise estimated from bands. */
  fareJpy?: number | null;
  /** Station arrivals including the destination. Default 1. */
  stops?: number;
  /** The thing a friend would tell you: "the Rapid does not stop here". */
  note?: string | null;
}

export interface RouteLeg {
  mode: Mode;
  line: string;
  operator: string | null;
  from: Station;
  to: Station;
  stops: number;
  minutes: number;
  fareJpy: number;
  /** True only when every edge of the leg carried an explicit fare (walks
   *  too: they cost nothing). False when any part was priced from bands. */
  fareExact: boolean;
  /** The first band-priced run this leg was charged in (see
   *  `Ride.fareRun`); null for walks and explicit-fare legs. A leg can span
   *  more than one run: `rides` has each. */
  fareRun: number | null;
  /** Some part of the leg could not be priced (`Route.unpricedRides`). */
  unpriced: boolean;
  /** A flight's time at the airports (before departure and after arrival),
   *  added to the route's minutes but not to the leg's, which are the
   *  scheduled flight time. Absent for every other leg. */
  airportMinutes?: number;
  /** The leg's rides, one per operator and fare run, in order; their fares
   *  add up to `fareJpy`. Empty for a walk. Read them with `ridesOf`. */
  rides: Ride[];
  notes: string[];
}

/** One train (or bus, or ferry) ride of a route, as a rail-pass check needs
 *  it: who runs it, and what it costs without a pass. */
export interface Ride {
  operator: string | null;
  line: string;
  fromStationId: string;
  toStationId: string;
  fromName: string;
  toName: string;
  /** Fare charged on this ride; for a priced run, the whole run's fare sits on its first ride and the rest carry 0. */
  fareJpy: number;
  /** False when the ride's run was priced from distance bands, or could not be priced. A through fare is exact. */
  fareExact: boolean;
  /** Rides priced together as one fare share a run id (unique within one Route): a band fare, or a published through fare (fares.ts THROUGH_FARES); null for an exact-fare edge on its own. */
  fareRun: number | null;
  /** The ride (or its run) could not be priced. */
  unpriced: boolean;
  /** Set on both rides of a published through fare over two trains
   *  (fares.ts `twoTrainFare`): the pair's id (unique within one Route) and
   *  what the through fare saves on their two fares, which stay their own. */
  twoTrainFare?: { id: number; savingJpy: number };
}

export interface Route {
  from: Station;
  to: Station;
  legs: RouteLeg[];
  /** Door to door, including transfer time. */
  minutes: number;
  fareJpy: number;
  /** "exact" only when every paid leg carried an explicit fare. Shown to
   *  the traveller as "~¥" otherwise — an estimate must never look precise. */
  fareKind: "exact" | "estimate";
  /** Rides whose fare Bento cannot price (an operator with no fare table,
   *  or no distance). Not in fareJpy, and never shown as free. */
  unpricedRides?: number;
  transfers: number;
  /** Through fares over two trains this route takes, already off fareJpy.
   *  Absent when there are none. */
  twoTrainFares?: { fromName: string; toName: string; totalJpy: number; savingJpy: number }[];
}

export interface RouteOptions {
  /** Minutes charged for changing line at a station. Default 5. */
  transferPenaltyMin?: number;
  /** Take the route with the fewest changes among those at most this many
   *  minutes slower than the fastest. Default FEWER_CHANGES_SLACK_MIN (20)
   *  between stations not in the same city, 0 (the fastest route) inside
   *  one city. */
  fewerChangesSlackMin?: number;
  /** Lines not to ride, by name: the way there without them. */
  avoidLines?: ReadonlySet<string>;
  /** Only a route of at most this many minutes, else null. Much quicker
   *  than searching and then looking at the minutes: the search never goes
   *  where the destination is already out of reach. */
  withinMin?: number;
  /** Kinds of transport not to use: `flight` gives the way without flying. */
  avoidModes?: ReadonlySet<Mode>;
  /** Only a route with a flight: the flying candidate, found whether or not
   *  a train wins the ordinary search. */
  requireFlight?: boolean;
  /** Leave out any journey slower than this many minutes (penalties and
   *  airport time included): a bound for a search whose answer only counts
   *  if it beats another. */
  maxMinutes?: number;
}
