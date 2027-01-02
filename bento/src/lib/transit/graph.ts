import { bandFare, connectingDiscount, threeTrainFare, throughFare, twoTrainFare } from "./fares";
import type { Edge, Ride, Route, RouteLeg, RouteOptions, Station } from "./types";

export interface Graph {
  stations: Map<string, Station>;
  /** Outgoing edges by station id. */
  out: Map<string, Edge[]>;
}

export function buildGraph(stations: Station[], edges: Edge[]): Graph {
  const stationMap = new Map(stations.map((s) => [s.id, s]));
  const out = new Map<string, Edge[]>();
  for (const e of edges) {
    if (!stationMap.has(e.from) || !stationMap.has(e.to)) {
      throw new Error(`edge ${e.from} -> ${e.to} references an unknown station`);
    }
    let list = out.get(e.from);
    if (!list) {
      list = [];
      out.set(e.from, list);
    }
    list.push(e);
  }
  return { stations: stationMap, out };
}

/** Both directions of a hop, for seeds and importers. */
export function bothWays(e: Edge): Edge[] {
  return [e, { ...e, from: e.to, to: e.from }];
}

// ---------------------------------------------------------------- Dijkstra

/** Search state is (station, line and mode arrived on), so a change of line
 *  can be charged as a transfer, and a leg ends where `assemble` ends one: at
 *  a new line or a new mode. Walking never pays the penalty: the walk is the
 *  transfer. `rode` says whether a train has been ridden yet, so the next
 *  ride after a walk can be counted as a change of train. */
interface State {
  station: string;
  line: string;
  mode: string;
  rode: boolean;
  /** A flight has been taken. Bento has no connection times or through
   *  tickets, so a journey has at most one flight. */
  flown: boolean;
  /** Window changes so far (see `Cost.windowChanges`), when the window is
   *  on; always 0 when it is off. Part of the state, so the search keeps the
   *  best route to a station for each count, not only the fastest one. */
  windowChanges: number;
}

// Station ids are slugs, line names use middle dots and modes are single
// words, so " @ " cannot occur inside any part. After a ride `rode` is
// always true, so only walk-only states carry the marker.
const baseKey = (s: State) => `${s.station} @ ${s.line} @ ${s.mode}${s.rode ? "" : " @ -"}${s.flown ? " @ flown" : ""}`;
const key = (s: State) => `${baseKey(s)} @ ${s.windowChanges}`;

/** Travellers would rather stay on one train than save a few minutes with a
 *  change. So between two stations not in the same city, `route` takes the
 *  route with the fewest window changes (`Cost.windowChanges`) among those
 *  at most this many minutes slower than the fastest route (minutes as
 *  shown, change penalties included), then the fastest of those, then the
 *  tie rules below. Inside one city it takes the fastest. The owner's
 *  figure. */
export const FEWER_CHANGES_SLACK_MIN = 20;

/** A flight's time at the airports, added to its scheduled flight time
 *  before routes are ranked, in place of the change penalty at either end:
 *  at the airport an hour before departure (JAL's advice with checked
 *  bags), and about 20 minutes from landing to the exit with bags
 *  (docs/bento/70-decisions/2026-12-flights.md). */
export const AIRPORT_BEFORE_MIN = 60;
export const AIRPORT_AFTER_MIN = 20;
const AIRPORT_MIN = AIRPORT_BEFORE_MIN + AIRPORT_AFTER_MIN;

/** Stations where a change between the Shinkansen and another line takes
 *  longer than the usual penalty: minutes for that change. At Shin-Osaka
 *  the Shinkansen platforms are behind their own transfer gates, about ten
 *  minutes from the JR platforms (MATCHA, citing JR West's own site; JR
 *  West's page not read, 23 Nov 2026). With five, Osaka → Himeji went by
 *  Shin-Osaka and a change rather than the direct Special Rapid. Code, not
 *  data: the database has no column for it, like `CITY_HUBS`. At Tsuruga,
 *  between the Thunderbird and the Shinkansen, 8 minutes by JR West's own
 *  page (eki.jr-odekake.net, premises 0541413, 27 Dec 2026). */
export const SLOW_SHINKANSEN_CHANGES: Record<string, number> = { "shin-osaka": 10, tsuruga: 8 };

/** Stations where two of a train's lines meet only because the seeds keep
 *  one exact edge per station pair (one line name each, so no journey is
 *  priced as several tickets): changing from one to another there is
 *  getting off and waiting for the next such train, so it costs at least
 *  this many minutes. At Noboribetsu and Toya the Hokuto runs about every
 *  one to two hours (Ekitan, 22 Dec 2026). Without it, Sapporo → Toya →
 *  Shin-Hakodate-Hokuto (two runs' times added up) undercut the direct
 *  Sapporo – Shin-Hakodate-Hokuto edge and made up a change at Toya, and
 *  JR Noboribetsu → Noboribetsu Onsen went by two buses changing at Date
 *  Jidaimura.
 *  Code, not data, like `SLOW_SHINKANSEN_CHANGES`. */
export const NEXT_TRAIN_CHANGES: Record<string, { line: string; minutes: number }> = {
  noboribetsu: { line: "JR Limited Express Hokuto", minutes: 60 },
  // Kyoto to Ise: the two limited expresses meet with 7 to 15 minutes
  // between them (Ekitan, 27 Dec 2026).
  "yamato-yagi": { line: "Kintetsu Limited Express", minutes: 10 },
  toya: { line: "JR Limited Express Hokuto", minutes: 60 },
  // Any change at Yudanaka: the bus to the snow monkeys leaves 4 to 12
  // minutes after the limited express gets in, and gets back 14 to 16
  // before one leaves (both timetables, 27 Dec 2026).
  yudanaka: { line: "", minutes: 12 },
  // A routing allowance, not a published time (a real change here can be 9
  // minutes): it keeps a journey the trains run straight through, Tsuruga to
  // Nagano, from being split at Toyama, where nobody would get off.
  toyama: { line: "Hokuriku Shinkansen", minutes: 10 },
  // Getting off one Donan bus at Date Jidaimura for another: the next bus,
  // two or three an hour (donanbus.co.jp/map/noboribetsu_ashiyu/).
  "date-jidaimura-bus": { line: "Donan Bus", minutes: 30 },
  // The Furano Line's pairs meet at Biei and Naka-Furano: a local about
  // every hour (Ekitan, 22 Dec 2026).
  biei: { line: "JR Furano Line", minutes: 60 },
  "naka-furano": { line: "JR Furano Line", minutes: 60 },
  bibaushi: { line: "JR Furano Line", minutes: 60 },
  // Any change at Sorahashi on Kouri Island ("" is every line): Tokyo Bus's
  // TK06 leaves 30 to 60 minutes after the Three Islands bus gets in from
  // the village (15 or 45 after its island loop), and
  // that bus can stand there for half an hour between its loop and the run
  // back (both timetables, 25 Dec 2026).
  "kouri-sorahashi": { line: "", minutes: 30 },
};
const isShinkansen = (line: string) => line.includes("Shinkansen");

/** The order the search explores routes in: minutes as the traveller sees
 *  them (rides, walks and the change penalty: exactly `Route.minutes`), then
 *  changes of train (`Route.transfers`), then legs. `route` then trades up
 *  to FEWER_CHANGES_SLACK_MIN minutes for fewer window changes; among routes
 *  with the same window changes this order decides. The last,
 *  `sig`, settles routes tied on all three the same way whatever order the
 *  edges come in: each edge adds its line, mode and arrival station, and
 *  the smaller string wins. Edge tokens are joined with a separator that
 *  sorts below every character in them, so comparing two signatures
 *  compares their edges one by one, and adding an edge never makes a
 *  signature smaller. That keeps the search order consistent. */
interface Cost {
  min: number;
  changes: number;
  legs: number;
  sig: string;
  /** What the window counts, which is not `Route.transfers`: each new leg
   *  that is a walk, or a ride straight after a ride. So a walk at either
   *  end counts (a train and a long walk is not "no change"), and a walk
   *  between two trains counts once, as the change it is. It depends only
   *  on the state and the edge, as the pruning in `route` needs. Not in
   *  `less`. */
  windowChanges: number;
}

const ZERO: Cost = { min: 0, changes: 0, legs: 0, sig: "", windowChanges: 0 };

const SEP = "\u0001";
const edgeToken = (e: Edge) => `${e.line}\u0002${e.mode}\u0002${e.to}`;

function less(a: Cost, b: Cost): boolean {
  if (a.min !== b.min) return a.min < b.min;
  if (a.changes !== b.changes) return a.changes < b.changes;
  if (a.legs !== b.legs) return a.legs < b.legs;
  return a.sig < b.sig;
}

class MinHeap {
  private a: { c: Cost; s: State }[] = [];
  push(c: Cost, s: State) {
    this.a.push({ c, s });
    let i = this.a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (!less(this.a[i].c, this.a[p].c)) break;
      [this.a[p], this.a[i]] = [this.a[i], this.a[p]];
      i = p;
    }
  }
  pop() {
    const top = this.a[0];
    const last = this.a.pop()!;
    if (this.a.length) {
      this.a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < this.a.length && less(this.a[l].c, this.a[m].c)) m = l;
        if (r < this.a.length && less(this.a[r].c, this.a[m].c)) m = r;
        if (m === i) break;
        [this.a[m], this.a[i]] = [this.a[i], this.a[m]];
        i = m;
      }
    }
    return top;
  }
  get size() {
    return this.a.length;
  }
}

/** What changing from one line to another at a station costs, in minutes:
 *  the usual penalty, or more where the change is slow or means waiting for
 *  the next train. */
export function changeCost(station: string, from: string, to: string, penalty = 5): number {
  const next = NEXT_TRAIN_CHANGES[station];
  if (next && from.startsWith(next.line) && to.startsWith(next.line)) return Math.max(penalty, next.minutes);
  const slow = SLOW_SHINKANSEN_CHANGES[station];
  return slow != null && isShinkansen(from) !== isShinkansen(to) ? Math.max(penalty, slow) : penalty;
}

/** The fewest minutes from every station to one, with no change penalties,
 *  so never more than a real route takes. Kept per graph and destination. */
const leftMemo = new WeakMap<Graph, Map<string, Map<string, number>>>();
function minutesLeft(g: Graph, toId: string): Map<string, number> {
  let byStation = leftMemo.get(g);
  if (!byStation) leftMemo.set(g, (byStation = new Map()));
  const known = byStation.get(toId);
  if (known) return known;
  const into = new Map<string, Edge[]>();
  for (const list of g.out.values()) for (const e of list) into.set(e.to, [...(into.get(e.to) ?? []), e]);
  const left = new Map<string, number>([[toId, 0]]);
  const queue = [toId];
  // A station goes back in the queue whenever a quicker way on is found.
  for (let i = 0; i < queue.length; i++) {
    for (const e of into.get(queue[i]) ?? []) {
      const min = left.get(queue[i])! + e.minutes;
      if (min < (left.get(e.from) ?? Infinity)) {
        left.set(e.from, min);
        queue.push(e.from);
      }
    }
  }
  byStation.set(toId, left);
  return left;
}

export function route(g: Graph, fromId: string, toId: string, opts: RouteOptions = {}): Route | null {
  const from = g.stations.get(fromId);
  const to = g.stations.get(toId);
  if (!from || !to) return null;
  if (fromId === toId) {
    // No journey, so no flight: a flight was asked for, and there is none.
    if (opts.requireFlight) return null;
    return { from, to, legs: [], minutes: 0, fareJpy: 0, fareKind: "exact", transfers: 0 };
  }

  const penalty = opts.transferPenaltyMin ?? 5;
  // Only between cities. Inside one city the hops are short, and 20 minutes
  // more can double one (Shibuya → Tochomae: 11 minutes with a change, 23
  // without), which would make a day's timings silly.
  const sameCity = from.cityId != null && from.cityId === to.cityId;
  const slack = opts.fewerChangesSlackMin ?? (sameCity ? 0 : FEWER_CHANGES_SLACK_MIN);
  // With no window the fastest route is the answer, and window changes
  // needn't be part of the state: every state keeps the count at 0.
  const window = slack > 0;
  const dist = new Map<string, Cost>();
  const prev = new Map<string, { state: State; edge: Edge }>();
  const heap = new MinHeap();

  const start: State = { station: fromId, line: "", mode: "", rode: false, flown: false, windowChanges: 0 };
  dist.set(key(start), ZERO);
  heap.push(ZERO, start);

  // States come off the heap in the order of `less`, and the window
  // changes are part of the state. So the first arrival is the fastest
  // route (T minutes), and the first arrival with k window changes is the
  // best route (in `less` order) of those with exactly k. After the first
  // arrival only a route with fewer window changes than the best so far,
  // within T + slack, can replace it; nothing else is explored. A state
  // reached with more window changes than an earlier one at the same
  // station, line and mode is dropped too: the earlier one was no slower,
  // and whatever follows adds the same to both.
  let best: State | null = null;
  let bestWindowChanges = Infinity;
  let limit = Infinity;
  const fewestAt = new Map<string, number>();
  const { withinMin } = opts;
  const left = withinMin == null ? null : minutesLeft(g, toId);
  const hopeless = (c: Cost, s: State) =>
    c.min > limit || (left != null && c.min + (left.get(s.station) ?? Infinity) > withinMin!) || (opts.maxMinutes != null && c.min > opts.maxMinutes) || c.windowChanges >= bestWindowChanges || (fewestAt.get(baseKey(s)) ?? Infinity) < c.windowChanges;

  while (heap.size) {
    const { c, s } = heap.pop();
    const known = dist.get(key(s));
    if (known && less(known, c)) continue;
    if (hopeless(c, s)) continue;
    if (s.station === toId && (!opts.requireFlight || s.flown)) {
      if (!best) limit = c.min + slack;
      best = s;
      bestWindowChanges = c.windowChanges;
      if (!window || c.windowChanges === 0) break;
      continue;
    }
    // Reached without the flight asked for: going on from here would only
    // pass through the destination and come back to it.
    if (s.station === toId) continue;
    if (window) {
      const bk = baseKey(s);
      if (!fewestAt.has(bk)) fewestAt.set(bk, c.windowChanges);
    }
    for (const e of g.out.get(s.station) ?? []) {
      if (opts.avoidLines?.has(e.line)) continue;
      if (opts.avoidModes?.has(e.mode)) continue;
      const flight = e.mode === "flight";
      if (flight && s.flown) continue;
      // The airport time replaces the change penalty on and off a flight.
      const isTransfer = s.line !== "" && s.line !== e.line && e.mode !== "walk" && s.line !== "walk" && !flight && s.mode !== "flight";
      // The rules `assemble` uses: a new line or a new mode starts a new
      // leg, and a new train after an earlier one is a change, even across
      // a walk.
      const newLeg = s.line !== e.line || s.mode !== e.mode;
      const newTrain = newLeg && e.mode !== "walk";
      const nc: Cost = {
        min: c.min + e.minutes + (flight ? AIRPORT_MIN : 0) + (isTransfer ? changeCost(s.station, s.line, e.line, penalty) : 0),
        changes: c.changes + (newTrain && s.rode ? 1 : 0),
        legs: c.legs + (newLeg ? 1 : 0),
        sig: c.sig === "" ? edgeToken(e) : c.sig + SEP + edgeToken(e),
        windowChanges: window ? c.windowChanges + (newLeg && (e.mode === "walk" || (s.rode && s.line !== "walk")) ? 1 : 0) : 0,
      };
      const ns: State = { station: e.to, line: e.line, mode: e.mode, rode: s.rode || e.mode !== "walk", flown: s.flown || flight, windowChanges: nc.windowChanges };
      if (hopeless(nc, ns)) continue;
      const nk = key(ns);
      const old = dist.get(nk);
      if (!old || less(nc, old)) {
        dist.set(nk, nc);
        prev.set(nk, { state: s, edge: e });
        heap.push(nc, ns);
      }
    }
  }

  if (!best) return null;

  // Walk the predecessor chain back to the start to recover the edges.
  const path: Edge[] = [];
  let cur: State = best;
  while (cur.line !== "") {
    const p = prev.get(key(cur))!;
    path.unshift(p.edge);
    cur = p.state;
  }

  return assemble(g, from, to, path, dist.get(key(best))!.min);
}

// ---------------------------------------------------------------- legs & fares

const sameOperator = (a: Edge, b: Edge) => (a.operator ?? null) === (b.operator ?? null);

/** A train ridden on past a stop is the direct ride between its two ends
 *  where that has an edge and a fare of its own: one ticket and one note,
 *  not a ticket to each stop on the way. The search may go either way round
 *  (Tokyo → Kyoto → Shin-Osaka is a minute shorter than Tokyo → Shin-Osaka,
 *  the minute the train stands at Kyoto), so it is settled here and not by
 *  padding a seed's minutes. The minutes stay those of the way searched.
 *  One operator throughout, or a pass check would lose whose ride is whose. */
function rideThrough(g: Graph, path: Edge[]): Edge[] {
  const out: Edge[] = [];
  for (let i = 0; i < path.length; ) {
    const first = path[i];
    let end = i + 1;
    while (end < path.length && path[end].line === first.line && path[end].mode === first.mode) end++;
    const train = path.slice(i, end);
    const to = train[train.length - 1].to;
    const direct = train.length > 1 && first.mode !== "walk" && train.every((e) => sameOperator(e, first))
      ? g.out.get(first.from)?.find((e) => e.to === to && e.line === first.line && e.mode === first.mode && sameOperator(e, first) && e.fareJpy != null)
      : undefined;
    if (direct) out.push({ ...direct, minutes: train.reduce((sum, e) => sum + e.minutes, 0) });
    else out.push(...train);
    i = end;
  }
  return out;
}

function assemble(g: Graph, from: Station, to: Station, searched: Edge[], minutes: number): Route {
  const path = rideThrough(g, searched);
  // Consecutive edges on the same line are one leg: one train, one ticket.
  const legs: RouteLeg[] = [];
  const legIndexOfEdge: number[] = [];
  for (const e of path) {
    const last = legs[legs.length - 1];
    if (last && last.line === e.line && last.mode === e.mode) {
      last.to = g.stations.get(e.to)!;
      last.stops += e.stops ?? 1;
      last.minutes += e.minutes;
      if (e.note && !last.notes.includes(e.note)) last.notes.push(e.note);
    } else {
      legs.push({
        mode: e.mode,
        line: e.line,
        operator: e.operator ?? null,
        from: g.stations.get(e.from)!,
        to: g.stations.get(e.to)!,
        stops: e.stops ?? 1,
        minutes: e.minutes,
        fareJpy: 0,
        fareExact: true,
        fareRun: null,
        unpriced: false,
        rides: [],
        notes: e.note ? [e.note] : [],
        ...(e.mode === "flight" ? { airportMinutes: AIRPORT_MIN } : {}),
      });
    }
    legIndexOfEdge.push(legs.length - 1);
  }

  // Fares. A run of consecutive edges on one operator is one ticket, so the
  // run's km are summed and the band looked up once — summing per-hop
  // minimums would double-charge a two-stop ride. An edge with an explicit
  // fare is exact and stands alone, unless a published through fare covers
  // its whole stretch on that operator (below). A walk ends a run, unless it carries the
  // run's operator: a designated transfer between two of that operator's
  // stations, charged as one journey.
  //
  // Each run gets an id, numbered from 1 within the route, and each leg
  // keeps its rides (`RouteLeg.rides`): one per operator and run, so a
  // rail-pass check can tell which rides one band fare paid for. A leg
  // usually holds one, but a train that keeps its line name across two
  // operators (the Toyoko Limited Express onto the Minatomirai Line) is one
  // leg with two rides and two fares.
  let fareJpy = 0;
  let allExact = true;
  let unpricedRides = 0;
  let runs = 0;
  let run: { id: number; operator: string; km: number; kmKnown: boolean; leg: number; ride: Ride } | null = null;

  // The ride this edge belongs to: the leg's last one if the edge continues
  // it (same operator, same run, same kind of fare), else a new one.
  const rideFor = (e: Edge, leg: number, fareRun: number | null): Ride => {
    const rides = legs[leg].rides;
    const last = rides[rides.length - 1];
    const operator = e.operator ?? null;
    const to = g.stations.get(e.to)!;
    if (last && last.operator === operator && last.fareRun === fareRun) {
      last.toStationId = to.id;
      last.toName = to.name;
      return last;
    }
    const fromStation = g.stations.get(e.from)!;
    const ride: Ride = {
      operator,
      line: e.line,
      fromStationId: fromStation.id,
      toStationId: to.id,
      fromName: fromStation.name,
      toName: to.name,
      fareJpy: 0,
      fareExact: fareRun == null,
      fareRun,
      unpriced: false,
    };
    rides.push(ride);
    return ride;
  };

  const closeRun = () => {
    if (!run) return;
    allExact = false;
    // An operator with no fare table, or a run with no distance, has no
    // price Bento can stand behind. Count it rather than charge ¥0: a ride
    // must never read as free because the data is missing.
    const fare = run.kmKnown ? bandFare(run.operator, run.km) : null;
    if (fare == null) {
      unpricedRides++;
      const id = run.id;
      for (const l of legs) {
        for (const r of l.rides) if (r.fareRun === id) r.unpriced = true;
        if (l.rides.some((r) => r.unpriced)) l.unpriced = true;
      }
    } else {
      legs[run.leg].fareJpy += fare; // attributed to the run's first leg
      run.ride.fareJpy += fare; // and to its first ride
      fareJpy += fare;
    }
    run = null;
  };

  // Stretches of consecutive rides on one operator, joined as a run is (a
  // walk on that operator doesn't end one): where a published through fare
  // covers a stretch's two ends (fares.ts), it is one ticket at that fare.
  // Counted in edges, not rides: two exact-fare edges on one line make one
  // ride whose fare is their sum, and a through fare replaces that too.
  const tickets: { operator: string; from: string; to: string; rides: Ride[]; edges: number }[] = [];
  let ticket: (typeof tickets)[number] | null = null;
  const onTicket = (e: Edge, ride: Ride) => {
    if (!ticket || ticket.operator !== e.operator) {
      ticket = { operator: e.operator!, from: e.from, to: e.to, rides: [], edges: 0 };
      tickets.push(ticket);
    }
    ticket.to = e.to;
    ticket.edges++;
    if (!ticket.rides.includes(ride)) ticket.rides.push(ride);
  };

  path.forEach((e, i) => {
    const leg = legIndexOfEdge[i];
    if (e.mode === "walk") {
      if (ticket && e.operator != null && e.operator === ticket.operator) ticket.to = e.to;
      else ticket = null;
      if (run && e.operator != null && e.operator === run.operator) return;
      closeRun();
      return;
    }
    if (e.operator == null) ticket = null;
    if (e.fareJpy != null) {
      closeRun();
      legs[leg].fareJpy += e.fareJpy;
      const ride = rideFor(e, leg, null);
      ride.fareJpy += e.fareJpy;
      // A flight's fare is a typical one: priced, but never exact.
      if (e.mode === "flight") {
        ride.fareExact = false;
        legs[leg].fareExact = false;
        allExact = false;
      }
      fareJpy += e.fareJpy;
      if (e.operator != null) onTicket(e, ride);
      return;
    }
    const operator = e.operator ?? "unknown";
    if (run && run.operator !== operator) closeRun();
    const ride = rideFor(e, leg, run && run.operator === operator ? run.id : runs + 1);
    if (!run) run = { id: ++runs, operator, km: 0, kmKnown: true, leg, ride };
    legs[leg].fareExact = false;
    legs[leg].fareRun ??= run.id;
    if (e.km == null) run.kmKnown = false;
    else run.km += e.km;
    if (e.operator != null) onTicket(e, ride);
  });
  closeRun();

  // A through fare replaces what its stretch was charged: the whole fare
  // on the stretch's first ride, 0 on the rest, all in one new run, so a
  // rail-pass check sees one ticket. Exact, as a published fare is.
  for (const tk of tickets) {
    // A single edge with its own exact fare has nothing to replace; one
    // priced by its band does (Keihan's Sanjo – Demachiyanagi costs more).
    if ((tk.edges < 2 && tk.rides.every((r) => r.fareExact)) || tk.rides.some((r) => r.unpriced)) continue;
    const fare = throughFare(tk.operator, tk.from, tk.to);
    if (fare == null) continue;
    const id = ++runs;
    tk.rides.forEach((r, n) => {
      r.fareJpy = n === 0 ? fare : 0;
      r.fareExact = true;
      r.fareRun = id;
    });
  }
  // Connecting discounts: one operator's stretch handing over to another's
  // at a listed station, both priced, each side's fare reduced on the ride
  // that carries it.
  const order = legs.flatMap((l) => l.rides);
  const stretches: { operator: string; from: string; to: string; rides: Ride[] }[] = [];
  for (const r of order) {
    const last = stretches[stretches.length - 1];
    if (last && r.operator != null && last.operator === r.operator && last.to === r.fromStationId) {
      last.to = r.toStationId;
      last.rides.push(r);
    } else stretches.push({ operator: r.operator ?? "unknown", from: r.fromStationId, to: r.toStationId, rides: [r] });
  }
  // Where two discounts would fall on one ride, only the one giving the
  // lower fare applies, the earlier on a tie (Keikyu's IC rules, 15(5)).
  const payer = (x: (typeof stretches)[number]) => x.rides.find((r) => r.fareJpy > 0);
  const offers: { at: number; rides: [Ride, Ride]; off: [number, number] }[] = [];
  for (let i = 0; i + 1 < stretches.length; i++) {
    const [s, t] = [stretches[i], stretches[i + 1]];
    if (s.to !== t.from || [...s.rides, ...t.rides].some((r) => r.unpriced)) continue;
    const off = connectingDiscount(s, s.to, t);
    const [ps, pt] = [payer(s), payer(t)];
    if (off && ps && pt) offers.push({ at: i, rides: [ps, pt], off });
  }
  offers.sort((x, y) => y.off[0] + y.off[1] - (x.off[0] + x.off[1]) || x.at - y.at);
  const used = new Set<Ride>();
  let discounted = false;
  for (const o of offers) {
    if (o.rides.some((r) => used.has(r))) continue;
    o.rides.forEach((r, n) => { r.fareJpy -= o.off[n]; used.add(r); });
    discounted = true;
  }

  if (runs > 0 || discounted) {
    // Legs, the route's total and its kind follow from the rides.
    fareJpy = 0;
    for (const l of legs) {
      if (l.mode === "walk") continue;
      l.fareJpy = l.rides.reduce((sum, r) => sum + (r.unpriced ? 0 : r.fareJpy), 0);
      l.fareExact = l.rides.every((r) => r.fareExact);
      l.fareRun = l.rides.find((r) => r.fareRun != null)?.fareRun ?? null;
      fareJpy += l.fareJpy;
    }
    allExact = legs.every((l) => l.fareExact);
  }

  // Through fares over two trains (fares.ts `twoTrainFare`): the last ride
  // of one leg and the first of the next, meeting at one station, each
  // priced on its own (an exact fare, in no run, not discounted). The
  // rides keep their fares; the pair carries the saving and the total
  // drops by it. The pass check weighs each pair on its own
  // (engine/passes.ts), so pairs must never compete: the table can't name
  // one line with two change stations (`twoTrainFaresChainFree`, tested),
  // and should a ride still be shared, it joins neither pair.
  const alone = (r: Ride | undefined): r is Ride =>
    r != null && r.fareRun == null && r.fareExact && !r.unpriced && r.fareJpy > 0 && !used.has(r) && !chained.has(r);
  // Through fares over three trains first (fares.ts `threeTrainFare`): the
  // last ride of one leg, a leg of one ride, and the first ride of the next,
  // each priced alone as a pair's are. Their rides carry one id, as a
  // pair's do, so the pass check weighs them as one ticket; none of them
  // joins a pair. An estimated total makes the route an estimate while each
  // ride keeps its own exact fare.
  const chained = new Set<Ride>();
  const triples: { rides: [Ride, Ride, Ride]; total: number; saving: number; estimate: boolean; legs: number[] }[] = [];
  for (let i = 0; i + 2 < legs.length; i++) {
    const [la, lb, lc] = [legs[i], legs[i + 1], legs[i + 2]];
    if (la.mode === "walk" || lb.mode === "walk" || lc.mode === "walk" || lb.rides.length !== 1) continue;
    const [a, b, c] = [la.rides[la.rides.length - 1], lb.rides[0], lc.rides[0]];
    if (!alone(a) || !alone(b) || !alone(c) || a.toStationId !== b.fromStationId || b.toStationId !== c.fromStationId) continue;
    const hit = threeTrainFare(a.line, a.fromStationId, a.toStationId, b.line, b.toStationId, c.line, c.toStationId);
    const sum = a.fareJpy + b.fareJpy + c.fareJpy;
    if (hit && sum - hit.totalJpy > 0) triples.push({ rides: [a, b, c], total: hit.totalJpy, saving: sum - hit.totalJpy, estimate: hit.kind === "estimate", legs: [i, i + 1, i + 2] });
  }
  const tripleTaken = triples.filter((p) => !triples.some((q) => q !== p && q.rides.some((r) => p.rides.includes(r))));
  tripleTaken.forEach((p, n) => {
    for (const r of p.rides) { r.twoTrainFare = { id: n + 1, savingJpy: p.saving }; chained.add(r); }
    fareJpy -= p.saving;
    if (p.estimate) {
      for (const i of p.legs) legs[i].fareExact = false;
      allExact = false;
    }
  });
  const pairs: { a: Ride; b: Ride; total: number; saving: number }[] = [];
  for (let i = 0; i + 1 < legs.length; i++) {
    const [la, lb] = [legs[i], legs[i + 1]];
    if (la.mode === "walk" || lb.mode === "walk") continue;
    const [a, b] = [la.rides[la.rides.length - 1], lb.rides[0]];
    if (!alone(a) || !alone(b) || a.toStationId !== b.fromStationId) continue;
    const total = twoTrainFare(a.line, a.fromStationId, a.toStationId, b.line, b.toStationId);
    if (total != null && a.fareJpy + b.fareJpy - total > 0) pairs.push({ a, b, total, saving: a.fareJpy + b.fareJpy - total });
  }
  const shared = (p: (typeof pairs)[number]) => pairs.some((q) => q !== p && (q.a === p.b || q.b === p.a));
  const taken = pairs.filter((p) => !shared(p));
  taken.forEach((p, n) => {
    p.a.twoTrainFare = p.b.twoTrainFare = { id: tripleTaken.length + n + 1, savingJpy: p.saving };
    fareJpy -= p.saving;
  });
  const through = [
    ...tripleTaken.map((p) => ({ fromName: p.rides[0].fromName, toName: p.rides[2].toName, totalJpy: p.total, savingJpy: p.saving })),
    ...taken.map((p) => ({ fromName: p.a.fromName, toName: p.b.toName, totalJpy: p.total, savingJpy: p.saving })),
  ];

  const ridden = legs.filter((l) => l.mode !== "walk").length;

  return {
    from,
    to,
    legs,
    minutes,
    fareJpy,
    fareKind: allExact ? "exact" : "estimate",
    unpricedRides,
    transfers: Math.max(0, ridden - 1),
    ...(through.length ? { twoTrainFares: through } : {}),
  };
}

/** The rides of a route, in order: every leg but the walks, split where
 *  the operator or the fare run changes within a leg. Copies, so a caller
 *  can't change the route. */
export function ridesOf(r: Route): Ride[] {
  return r.legs.filter((l) => l.mode !== "walk").flatMap((l) => l.rides.map((x) => ({ ...x })));
}

/** Door to door between two places: walk to the station, ride, walk out. */
export function placeRoute(
  g: Graph,
  a: { stationId: string; walkMin: number },
  b: { stationId: string; walkMin: number },
  opts?: RouteOptions,
): Route | null {
  const r = route(g, a.stationId, b.stationId, opts);
  if (!r) return null;
  return { ...r, minutes: r.minutes + a.walkMin + b.walkMin };
}
