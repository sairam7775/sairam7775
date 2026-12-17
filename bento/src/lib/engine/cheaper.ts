/** Time or money: the much cheaper way between two stations, where there is
 *  one. The fastest way is always Bento's own; this is what the traveller is
 *  offered beside it (the owner's rule, 17 December 2026). Pure. */
import { FEWER_CHANGES_SLACK_MIN, route, type Graph } from "@/lib/transit/graph";
import type { Route } from "@/lib/transit/types";

/** Worth asking about: at least this much saved per adult, and at least
 *  this share of the fastest way's fare, for at most this much longer. */
export const CHEAPER_MIN_SAVING_JPY = 2000;
export const CHEAPER_MIN_SHARE = 0.25;
export const CHEAPER_MAX_SLOWER_MIN = 60;

/** Worked out once per graph and pair: a page asks for the same journey for
 *  its card, its day, its passes and its bags. */
const memo = new WeakMap<Graph, Map<string, Route | null>>();

/** The cheapest way that is worth asking about, or null. `fastest` is
 *  `route`'s own answer for the same two stations and graph. The other ways
 *  are found by leaving out one of its lines and asking again, then one of
 *  that way's, so each is a way Bento would itself suggest, not any possible
 *  one.
 *  Only whole fares are compared. */
export function cheaperRoute(graph: Graph, fastest: Route | null): Route | null {
  if (!fastest || fastest.unpricedRides || fastest.fareJpy < CHEAPER_MIN_SAVING_JPY) return null;
  let known = memo.get(graph);
  if (!known) memo.set(graph, (known = new Map()));
  const key = `${fastest.from.id}>${fastest.to.id}`;
  if (!known.has(key)) known.set(key, search(graph, fastest));
  return known.get(key)!;
}

/** How many lines may be left out at once. */
const MAX_AVOIDED = 3;

function search(graph: Graph, fastest: Route): Route | null {
  const tried = new Set<string>();
  let best: Route | null = null;
  const look = (from: Route, avoided: string[]) => {
    for (const line of new Set(from.legs.filter((l) => l.mode !== "walk").map((l) => l.line))) {
      const avoid = [...avoided, line].sort();
      const key = avoid.join("\u0001");
      if (tried.has(key)) continue;
      tried.add(key);
      const r = route(graph, fastest.from.id, fastest.to.id, { avoidLines: new Set(avoid) });
      // Leaving out more only makes it slower, but for the minutes `route`
      // trades for fewer changes.
      if (!r || r.minutes > fastest.minutes + CHEAPER_MAX_SLOWER_MIN + FEWER_CHANGES_SLACK_MIN) continue;
      if (!r.unpricedRides && worthAsking(fastest, r) && (!best || r.fareJpy < best.fareJpy || (r.fareJpy === best.fareJpy && r.minutes < best.minutes))) best = r;
      if (avoid.length < MAX_AVOIDED) look(r, avoid);
    }
  };
  look(fastest, []);
  return best;
}

function worthAsking(fastest: Route, r: Route): boolean {
  const saved = fastest.fareJpy - r.fareJpy;
  const slower = r.minutes - fastest.minutes;
  return saved >= CHEAPER_MIN_SAVING_JPY && saved >= fastest.fareJpy * CHEAPER_MIN_SHARE && slower > 0 && slower <= CHEAPER_MAX_SLOWER_MIN;
}

/** How a trip keeps the journeys its traveller wants the cheaper way: one
 *  way only, city to city (0044 `trips.cheaper_rides`). */
export const rideKey = (fromCityId: string, toCityId: string) => `${fromCityId}>${toCityId}`;
