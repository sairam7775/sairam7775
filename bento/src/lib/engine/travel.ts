import { ridesOf, route, type Graph } from "@/lib/transit/graph";
import type { Route, Station } from "@/lib/transit/types";
import { describeLeg, twoTrainFareLines } from "@/lib/transit/describe";
import { HARD_MOBILITY } from "./score";
import { timedRidesOf } from "./timed-rides";
import type { PlaceInput, TravelFn, TravelLeg } from "./types";
import { leavesFrom } from "./walk-ends";
import { copy } from "@/copy";

// Walks straight between two places are estimates from their positions,
// never measured routes. Each figure below is an assumption, chosen to err
// long, and is said as one ("Walk · about 14 min").

/** Assumed walking pace: 80 m a minute, the pace Japanese property
 *  listings quote "minutes on foot" at (from memory, not checked against
 *  the listing rules themselves). */
export const WALK_M_PER_MIN = 80;
/** Assumed: streets add a third to the straight line. A planning
 *  allowance, not a measurement. */
export const WALK_DETOUR = 1.3;
/** Assumed: longer than this, a walk between two places is never offered in
 *  place of a train (or of the no-route estimate), however slow the train
 *  looks. Past twenty minutes the straight line says too little about the
 *  streets, and a train is the honest answer. */
export const DIRECT_WALK_MAX_MIN = 20;
/** For a traveller with a hard mobility need (`HARD_MOBILITY`: wheelchair,
 *  limited mobility, step-free), a straight walk only this long: about
 *  300 m, a block or two, where a step or a slope the position can't show
 *  is least likely. Longer, their day goes by the stations as before. */
export const MOBILITY_WALK_MAX_MIN = 5;
/** A straight line knows nothing of hills or moats. Review flagged straight
 *  lines from Zeniarai Benten to Kotoku-in and over Kuzuharaoka, and from
 *  Osaka Castle to the Museum of History. So:
 *  - a hike is never walked to or from in a straight line;
 *  - a castle (inside its moats and walls, entered at a few gates) is
 *    walked to and from with `CASTLE_DETOUR` in place of `WALK_DETOUR`;
 *  - a steep place (`physicalDemand` 0.5 and over) with a station never has
 *    a straight walk in place of a train. Beside another place by its own
 *    station it keeps the shorter walk: both are a walk from that station
 *    anyway, and the slope is on either one (Kiyomizu-dera down through
 *    Ninenzaka). With no station it walks straight like any place: its
 *    only other time is the flat 45-minute guess (Otokoyama in Himeji). */
export const STEEP_DEMAND = 0.5;
/** Assumed street allowance to or from a castle: the way out goes round a
 *  corner of the moat to a gate. Going round a corner instead of across
 *  the diagonal is √2 (about 1.4) times the straight line, and the streets
 *  beyond add the usual 1.3: 1.4 × 1.3 ≈ 1.8. Not measured on any castle. */
export const CASTLE_DETOUR = 1.8;
const NO_STRAIGHT_LINE = new Set(["hike"]);
/** Stations a straight walk by position gets wrong: cliffs, a mountain or
 *  tunnels lie between them and the stations nearby, and the only ways are
 *  the graph's own edges (rides, and any walk the graph has, such as the
 *  one over Kurobe Dam from Kurobeko). A place at one of these never gets a
 *  straight walk to or from a place at another station; nor to or from a
 *  place with no station, which has no route, so the planner's flat
 *  estimate and its warning stand instead of an invented walk. Two places
 *  by one such station still walk. By station id, in code and not a
 *  column, like the timed rides: renaming one of these stations drops it
 *  from here.
 *  - The Tateyama Kurobe Alpine Route above its two valley ends (Tateyama
 *    Station and Ogizawa, which a road reaches): cable cars climb cliffs, a
 *    ropeway crosses a valley, buses and a cable car run in tunnels.
 *    Kurobedaira and Kurobe Dam are 1.2 km apart in a straight line, a
 *    20-minute walk by position, but only the Kurobe Cable Car,
 *    underground, joins them.
 *  - Mount Hakodate's summit station, 334 m up: by position the Motomachi
 *    slopes are 13 to 17 minutes' walk from the viewpoint; the way up on
 *    foot is a mountain trail (not in the graph), the way Bento knows the
 *    ropeway. */
export const NO_STRAIGHT_WALK_STATIONS: ReadonlySet<string> = new Set(["bijodaira", "murodo", "daikanbo", "kurobedaira", "kurobeko", "kurobe-dam", "hakodateyama-sancho"]);

const blocksStraightWalk = (p: PlaceInput) => NO_STRAIGHT_LINE.has(p.category);
const rideOnly = (s: string | null | undefined) => s != null && NO_STRAIGHT_WALK_STATIONS.has(s);
/** Different stations (or none), either of them one no straight walk reaches. */
const onlyRidesBetween = (a: PlaceInput, b: PlaceInput) => a.nearestStation !== b.nearestStation && (rideOnly(a.nearestStation) || rideOnly(b.nearestStation));
const detourFor = (a: PlaceInput, b: PlaceInput) => (a.category === "castle" || b.category === "castle" ? CASTLE_DETOUR : WALK_DETOUR);
// A steep place with a station never walks straight in place of a train.
// With no station it has only the flat 45-minute guess otherwise, and the
// slope is there whichever way you arrive, so it walks straight like any.
const steepByTrain = (p: PlaceInput) => (p.physicalDemand ?? 0) >= STEEP_DEMAND && p.nearestStation != null;

/** Metres in a straight line from one place, where it is left (a walk's end),
 *  to another, or null without both positions. Equirectangular: exact enough
 *  over a walk. */
export function metresBetween(from: PlaceInput, b: PlaceInput): number | null {
  return metresOf(leavesFrom(from), b);
}

/** Metres in a straight line from where a place is entered to where it is
 *  left: a walk's that ends somewhere else, 0 for any other. */
export function metresAlong(p: PlaceInput): number {
  const end = leavesFrom(p);
  return end === p ? 0 : metresOf(p, end) ?? 0;
}

/** Metres in a straight line between where two places are entered. */
export function metresOf(a: PlaceInput, b: PlaceInput): number | null {
  if (a.lat == null || a.lon == null || b.lat == null || b.lon == null) return null;
  const rad = Math.PI / 180;
  const x = (b.lon - a.lon) * rad * Math.cos(((a.lat + b.lat) / 2) * rad);
  const y = (b.lat - a.lat) * rad;
  return Math.sqrt(x * x + y * y) * 6_371_000;
}

/** Estimated minutes on foot straight from one place to the other, when
 *  both have a position, neither end is in the way of a straight line and
 *  neither is at a station no straight walk reaches (another's); otherwise
 *  null. */
export function directWalkMin(a: PlaceInput, b: PlaceInput): number | null {
  if (blocksStraightWalk(a) || blocksStraightWalk(b) || onlyRidesBetween(a, b)) return null;
  const m = metresBetween(a, b);
  return m == null ? null : Math.max(3, Math.ceil((m * detourFor(a, b)) / WALK_M_PER_MIN));
}

/** A route frozen all through except its stations (the graph's own), so a
 *  reader that changes a shared one fails loudly instead of changing the
 *  next hop that reuses it. */
function frozen(r: Route | null): Route | null {
  if (!r) return r;
  for (const l of r.legs) {
    for (const x of l.rides) {
      if (x.twoTrainFare) Object.freeze(x.twoTrainFare);
      Object.freeze(x);
    }
    Object.freeze(l.rides);
    Object.freeze(l.notes);
    Object.freeze(l);
  }
  Object.freeze(r.legs);
  if (r.twoTrainFares) for (const f of r.twoTrainFares) Object.freeze(f);
  Object.freeze(r.twoTrainFares);
  return Object.freeze(r);
}

/** A listed station's feet: the stations one ride (not a walk) joins to
 *  it that aren't listed themselves, in the direction of travel: rides from
 *  each to `listed` going up (`up`), from `listed` to each coming down. The
 *  ropeway's foot below Mount Hakodate; Tateyama Station and Ogizawa below
 *  the Alpine Route. A place near one may walk straight to it. */
export function feetOf(graph: Graph, listed: string, up: boolean): Station[] {
  if (up) return [...graph.stations.values()].filter((s) => !rideOnly(s.id) && (graph.out.get(s.id) ?? []).some((e) => e.to === listed && e.mode !== "walk"));
  return (graph.out.get(listed) ?? []).filter((e) => e.mode !== "walk" && !rideOnly(e.to)).map((e) => graph.stations.get(e.to)!);
}

/** Door to door over the P3 graph, or on foot when walking straight there
 *  is quicker: the graph alone goes through stations, so the museum across
 *  the road from the castle park looked half an hour away and a day went
 *  to Umeda in between. Returns null when there is no short walk and either
 *  place has no station or the graph has no path — the scheduler then falls
 *  back to an estimate and says so, rather than inventing a number.
 *  `mobility` is the traveller's: a hard need shortens the straight walks. */
export function travelFromGraph(graph: Graph, opts: { mobility?: readonly string[] } = {}): TravelFn {
  const memo = new Map<string, TravelLeg | null>();
  // The search between two stations, shared by every pair of places at
  // them, for as long as this function lives: one planning call or one
  // request, never longer. It depends on nothing but the graph (this
  // function's own) and the two stations, in order: the search takes no
  // date or time, and always the fastest way (no fewer-changes window). A
  // place's walk to its station, its date's departures and the straight walk
  // are each worked out per hop, outside it.
  const searched = new Map<string, Route | null>();
  const stationRoute = (from: string, to: string): Route | null => {
    const k = `${from}>${to}`;
    if (!searched.has(k)) searched.set(k, frozen(route(graph, from, to, { fewerChangesSlackMin: 0 })));
    return searched.get(k)!;
  };
  const hardNeed = (opts.mobility ?? []).some((m) => HARD_MOBILITY.has(m));
  const onFoot = (minutes: number, straight: boolean): TravelLeg => ({
    mode: "walk", minutes, fareJpy: 0, fareKind: "exact", lines: [], rides: [],
    detail: straight ? copy.plan.transit.walkStraight(minutes) : copy.plan.transit.walkOnly(minutes),
  });
  /** One hop by the usual rule; `straight` names the end whose walk to its
   *  station is a straight line from positions (a foot station's), so the
   *  words say it is an estimate. */
  const hopOf = (a: PlaceInput, b: PlaceInput, straight?: "to" | "from"): TravelLeg | null => {
    let leg: TravelLeg | null = null;
    let direct = directWalkMin(a, b);
    if (direct != null && hardNeed && direct > MOBILITY_WALK_MAX_MIN) direct = null;
    if (a.nearestStation && b.nearestStation) {
      const wa = a.stationWalkMin ?? 10;
      const wb = b.stationWalkMin ?? 10;
      if (a.nearestStation === b.nearestStation) {
        const viaStation = Math.max(3, Math.round((wa + wb) * 0.8));
        leg = direct != null && direct < viaStation ? onFoot(direct, true) : onFoot(viaStation, false);
      } else {
        // A day's hops always take the fastest route, whatever city each
        // station is filed under: the fewer-changes window is for journeys
        // between cities, and 20 minutes would double a short hop.
        const found = stationRoute(a.nearestStation, b.nearestStation);
        // Door to door, as `placeRoute` gives it: the walks either end added.
        const r = found && { ...found, minutes: found.minutes + wa + wb };
        if (r) {
          const lines = [...r.legs.map((l) => describeLeg(l, r.fareKind)), ...twoTrainFareLines(r)];
          const first = r.legs.find((l) => l.mode !== "walk");
          const timed = timedRidesOf(r, wa).map((t) => {
            const i = r.legs.findIndex((l) => l.from.name === t.fromName && l.to.name === t.toName);
            return i < 0 ? t : { ...t, line: lines[i] };
          });
          leg = {
            mode: first ? first.mode : "walk",
            minutes: r.minutes,
            fareJpy: r.fareJpy,
            fareKind: r.fareKind,
            unpricedRides: r.unpricedRides,
            rides: ridesOf(r),
            ...(timed.length ? { timed } : {}),
            detail: (straight === "to" ? copy.plan.transit.doorStraightTo : straight === "from" ? copy.plan.transit.doorStraightFrom : copy.plan.transit.door)(wa, r.from.name, lines.join(copy.plan.transit.legJoin), wb),
            lines,
          };
        }
      }
    }
    // Two places by one station were already a walk (via the station):
    // walking straight is never longer. In place of a train, or of no
    // route at all, only a short walk, and never to or from a steep place
    // that has a station.
    if (direct != null && direct <= DIRECT_WALK_MAX_MIN && !steepByTrain(a) && !steepByTrain(b) && (!leg || direct < leg.minutes)) leg = onFoot(direct, true);
    return leg;
  };
  const feet = new Map<string, Station[]>();
  const feetOfHere = (listed: string, up: boolean): Station[] => {
    const k = `${listed}>${up}`;
    if (!feet.has(k)) feet.set(k, feetOf(graph, listed, up));
    return feet.get(k)!;
  };
  /** The place `p` taken to walk straight to each foot of `listed` instead
   *  of to its own station, within the usual caps. A place at a listed
   *  station never does: `directWalkMin` gives it no straight walk to a
   *  station elsewhere. */
  const viaFeet = (p: PlaceInput, listed: string, up: boolean): PlaceInput[] => {
    if (p.nearestStation == null || steepByTrain(p)) return [];
    const out: PlaceInput[] = [];
    for (const f of feetOfHere(listed, up)) {
      if (f.id === p.nearestStation || f.lat == null || f.lon == null) continue;
      const min = directWalkMin(p, { ...p, id: `station:${f.id}`, category: "station", nearestStation: f.id, lat: f.lat, lon: f.lon });
      if (min == null || min > DIRECT_WALK_MAX_MIN || (hardNeed && min > MOBILITY_WALK_MAX_MIN)) continue;
      out.push({ ...p, nearestStation: f.id, stationWalkMin: min });
    }
    return out;
  };
  return (from: PlaceInput, b: PlaceInput) => {
    const a = leavesFrom(from);
    const k = `${a.id}>${b.id}`;
    if (memo.has(k)) return memo.get(k)!;
    let leg = hopOf(a, b);
    // No straight walk reaches a listed station, but a place near its foot
    // may walk straight to the foot, not round by its own station: the
    // Motomachi slopes to the ropeway, not by tram to Jujigai and back.
    if (a.nearestStation !== b.nearestStation) {
      const tries: TravelLeg[] = [];
      if (rideOnly(a.nearestStation)) for (const q of viaFeet(b, a.nearestStation!, false)) { const l = hopOf(a, q, "from"); if (l) tries.push(l); }
      if (rideOnly(b.nearestStation)) for (const q of viaFeet(a, b.nearestStation!, true)) { const l = hopOf(q, b, "to"); if (l) tries.push(l); }
      for (const l of tries) if (!leg || l.minutes < leg.minutes) leg = l;
    }
    memo.set(k, leg);
    return leg;
  };
}
