/** Time or money: the much cheaper way between two stations, where there is
 *  one. Bento goes the fastest way unless the cheaper one is nearly as fast,
 *  and the traveller is offered both (the owner's rules, 17 December 2026).
 *  Pure. */
import { FEWER_CHANGES_SLACK_MIN, route, type Graph } from "@/lib/transit/graph";
import type { Mode, Route } from "@/lib/transit/types";

/** Worth asking about: at least this much saved per adult, and at least
 *  this share of the fastest way's fare, for at most this much longer. */
export const CHEAPER_MIN_SAVING_JPY = 2000;
export const CHEAPER_MIN_SHARE = 0.25;
export const CHEAPER_MAX_SLOWER_MIN = 60;

/** At most this much longer, a way worth asking about is the one Bento goes
 *  until the traveller picks: Kyoto to Nagano by the Shinano, 3 minutes
 *  slower than through Tokyo and about half the fare. */
export const NEARLY_AS_FAST_MIN = 10;

/** Worked out once per graph, limit and way measured against: a page asks
 *  for the same journey for its card, its day, its passes and its bags. */
const memo = new WeakMap<Graph, Map<string, Route | null>>();

/** The way offered beside the fastest, or null: the cheapest that is nearly
 *  as fast, else the cheapest worth asking about. (Nara to Nagano: a way 3
 *  minutes slower, not one 28 minutes slower for ¥560 less.) `fastest` is
 *  `route`'s own answer for the same two stations and graph. The other ways
 *  are found by leaving out one of its lines and asking again, then one of
 *  that way's, so each is a way Bento would itself suggest, not any possible
 *  one. On all 1,328 pairs of cities with a fare (18 December 2026), leaving
 *  out single hops as well found no better one.
 *  Only whole fares are compared. */
export function cheaperRoute(graph: Graph, fastest: Route | null): Route | null {
  return nearlyAsFast(graph, fastest) ?? cheapestWithin(graph, fastest, CHEAPER_MAX_SLOWER_MIN);
}

/** The cheaper way when it is nearly as fast: what Bento goes by itself.
 *  Null where the fastest way is. */
export function nearlyAsFast(graph: Graph, fastest: Route | null): Route | null {
  return cheapestWithin(graph, fastest, NEARLY_AS_FAST_MIN);
}

function cheapestWithin(graph: Graph, fastest: Route | null, maxSlowerMin: number): Route | null {
  if (!fastest || fastest.unpricedRides || fastest.fareJpy < CHEAPER_MIN_SAVING_JPY) return null;
  let known = memo.get(graph);
  if (!known) memo.set(graph, (known = new Map()));
  const lines = fastest.legs.map((l) => l.line).join("\u0001");
  const key = `${fastest.from.id}>${fastest.to.id}:${maxSlowerMin}:${fastest.minutes}:${fastest.fareJpy}:${lines}`;
  if (!known.has(key)) known.set(key, search(graph, fastest, maxSlowerMin));
  return known.get(key)!;
}

/** How many lines may be left out at once. */
const MAX_AVOIDED = 3;

export const NO_FLIGHTS: ReadonlySet<Mode> = new Set<Mode>(["flight"]);

function search(graph: Graph, fastest: Route, maxSlowerMin: number): Route | null {
  const tried = new Set<string>();
  let best: Route | null = null;
  // Beside a way without a flight, only others without one: whether to fly
  // is its own choice (`FlightWayName`).
  const avoidModes = fastest.legs.some((l) => l.mode === "flight") ? undefined : NO_FLIGHTS;
  const look = (from: Route, avoided: string[]) => {
    for (const line of new Set(from.legs.filter((l) => l.mode !== "walk").map((l) => l.line))) {
      const avoid = [...avoided, line].sort();
      const key = avoid.join("\u0001");
      if (tried.has(key)) continue;
      tried.add(key);
      // Leaving out more only makes it slower, but for the minutes `route`
      // trades for fewer changes.
      const r = route(graph, fastest.from.id, fastest.to.id, { avoidLines: new Set(avoid), avoidModes, withinMin: fastest.minutes + maxSlowerMin + FEWER_CHANGES_SLACK_MIN });
      if (!r) continue;
      if (!r.unpricedRides && worthAsking(fastest, r, maxSlowerMin) && (!best || r.fareJpy < best.fareJpy || (r.fareJpy === best.fareJpy && r.minutes < best.minutes))) best = r;
      if (avoid.length < MAX_AVOIDED) look(r, avoid);
    }
  };
  look(fastest, []);
  return best;
}

function worthAsking(fastest: Route, r: Route, maxSlowerMin: number): boolean {
  const saved = fastest.fareJpy - r.fareJpy;
  const slower = r.minutes - fastest.minutes;
  return saved >= CHEAPER_MIN_SAVING_JPY && saved >= fastest.fareJpy * CHEAPER_MIN_SHARE && slower >= 0 && slower <= maxSlowerMin;
}

export type RideWayName = "fastest" | "cheaper";
/** The other choice, where a flight is one of the ways. */
export type FlightWayName = "flight" | "ground";
export type WayName = RideWayName | FlightWayName;

/** How a trip keeps its traveller's picks: one way only, city to city (0044
 *  `trips.ride_picks`). Both ways are kept, since either can be the one
 *  Bento would go by itself. */
export const ridePick = (fromCityId: string, toCityId: string, way: WayName) => `${fromCityId}>${toCityId}=${way}`;

/** Whether the traveller picked to fly on a journey, or null. */
export function pickedFlight(picks: ReadonlySet<string>, fromCityId: string, toCityId: string): FlightWayName | null {
  if (picks.has(ridePick(fromCityId, toCityId, "ground"))) return "ground";
  return picks.has(ridePick(fromCityId, toCityId, "flight")) ? "flight" : null;
}

/** What the traveller picked for a journey by train, or null. */
export function pickedWay(picks: ReadonlySet<string>, fromCityId: string, toCityId: string): RideWayName | null {
  if (picks.has(ridePick(fromCityId, toCityId, "cheaper"))) return "cheaper";
  return picks.has(ridePick(fromCityId, toCityId, "fastest")) ? "fastest" : null;
}
