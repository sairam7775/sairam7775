/** BN-03: cities and nights. "Is five cities in nine days mad?" It is,
 *  and the traveller needs telling with the arithmetic shown — so the
 *  arithmetic is computed here, in code, and handed to Bento Man as data.
 *  The model narrates a verdict; it never decides one. */
import { FEWER_CHANGES_SLACK_MIN, ridesOf, route, type Graph } from "@/lib/transit/graph";
import type { Ride, Route } from "@/lib/transit/types";
import { describeRoute } from "@/lib/transit/describe";
import type { CoverageTier, InterestTag } from "@/lib/types";
import { CHEAPER_MAX_SLOWER_MIN, NO_FLIGHTS, cheaperRoute, nearlyAsFast, pickedFlight, pickedWay, type FlightWayName, type RideWayName } from "./cheaper";
import { copy } from "@/copy";

export interface RouteCityInput {
  cityId: string;
  nights: number;
}

export interface CityFacts {
  id: string;
  name: string;
  tier: CoverageTier;
  verifiedPlaces: number;
  transitNote: string | null;
  /** The station a trip arrives at. Null when the graph does not cover it. */
  hubStation: string | null;
}

export interface RouteLegAssessment {
  fromCityId: string;
  toCityId: string;
  /** The stay this journey ends at, so it can be shown on the day you
   *  arrive there. Null for a day trip there and back. */
  movingTo: string | null;
  /** Null when the graph has no route between the hubs. */
  minutes: number | null;
  fareJpy: number | null;
  fareKind: "exact" | "estimate";
  summary: string;
  lines: string[];
  /** Each ride, for the rail-pass check; absent when Bento has no route. */
  rides?: Ride[];
  /** Graph endpoints for a directions link; absent when Bento has no route. */
  fromStation?: { name: string; lat?: number | null; lon?: number | null };
  toStation?: { name: string; lat?: number | null; lon?: number | null };
  /** Both ways, where a much cheaper one exists (`cheaper.ts`) or a flight
   *  is one of them, and the one this leg is. Only for a trip's own journeys, where it can be picked. */
  choice?: RideChoice;
  /** The journey includes a flight. */
  flies?: true;
}

/** One way to make a journey, in figures. */
export interface RideWay {
  /** A flight's time at the airports included. */
  minutes: number;
  /** Null when a ride on the way has no fare in Bento's data. */
  fareJpy: number | null;
  fareKind: "exact" | "estimate";
}

/** `picked` is the way the journey goes: the traveller's pick, else Bento's
 *  own. Two choices, never both on one journey: time or money, or whether
 *  to fly. */
export type RideChoice =
  | { kind: "ride"; picked: RideWayName; fastest: RideWay & { fareJpy: number }; cheaper: RideWay & { fareJpy: number } }
  | { kind: "flight"; picked: FlightWayName; flight: RideWay; ground: RideWay };

/** Whether the way the journey goes is the slower of the two. */
export function slowerPicked(c: RideChoice): boolean {
  if (c.kind === "ride") return c.picked === "cheaper";
  return c[c.picked].minutes > c[c.picked === "flight" ? "ground" : "flight"].minutes;
}

/** How many minutes quicker the way not picked is; null when the journey
 *  already goes the quicker one. */
export function fasterByMin(c: RideChoice): number | null {
  if (!slowerPicked(c)) return null;
  const [taken, other] = c.kind === "ride" ? [c.cheaper, c.fastest] : c.picked === "flight" ? [c.flight, c.ground] : [c.ground, c.flight];
  return taken.minutes - other.minutes;
}

export type RouteVerdict = "fine" | "tight" | "overpacked";

export interface RouteAssessment {
  cities: {
    cityId: string;
    name: string;
    nights: number;
    tier: CoverageTier;
    verifiedPlaces: number;
    /** What the planner can honestly do here (§06). */
    planning: string;
  }[];
  legs: RouteLegAssessment[];
  totalNights: number;
  cityChanges: number;
  trainMinutes: number;
  /** Trains plus the hours a city change really costs. */
  movingMinutes: number;
  /** Share of waking time spent moving, 0–1. */
  movingShare: number;
  nightsPerCity: number;
  verdict: RouteVerdict;
  reasons: string[];
  /** The sentence to show the traveller. */
  arithmetic: string;
  /** The nights the trip has, when known, and whether the route uses them. */
  tripNights: number | null;
  nightsMismatch: string | null;
}

/** Where a trip lands in each city: the station a stay there starts from,
 *  not the one a fast train happens to stop at. Every city-to-city leg
 *  (route proposals, travel days, the move minutes, ready-made trips)
 *  runs hub to hub, and the route search finds the way to a Shinkansen
 *  stop on its own. So Osaka is Osaka Station (Umeda): from Shin-Osaka,
 *  the edge of town, the Kyoto leg was a 13-minute Nozomi nobody staying
 *  in Osaka would take over the 29-minute Special Rapid. Mapped cities
 *  land at their main station; any other city falls back to its station
 *  with the smallest id (`hubFor`). A new network adds its city here with
 *  its station file. */
/** Stops a day trip's train calls at before the city's hub, and how much
 *  sooner than the hub: a day that starts or ends there never goes on to it.
 *  Only where every way in passes them. Obuse: 10:16 for the 10:37 at
 *  Yudanaka, 17:10 back for the 16:45 (Nagano Electric Railway). */
export const BEFORE_HUB: Record<string, Record<string, number>> = { yudanaka: { obuse: 21 } };

/** How much sooner than the hub a day trip's train is at this place's stop,
 *  coming in or going home; 0 where it isn't on the way. */
export const beforeHubMin = (p: { cityId: string; nearestStation: string | null } | undefined): number =>
  p ? BEFORE_HUB[CITY_HUBS[p.cityId]]?.[p.nearestStation ?? ""] ?? 0 : 0;

export const CITY_HUBS: Record<string, string> = {
  "tokyo-city": "tokyo",
  "kyoto-city": "kyoto",
  "osaka-city": "osaka",
  "nara-city": "kintetsu-nara",
  "hiroshima-city": "hiroshima",
  himeji: "himeji",
  miyajima: "miyajima-pier",
  yokohama: "yokohama",
  kamakura: "kamakura",
  // Among the sights: Hakone-Yumoto is the foot of the mountain, and most
  // of them are another 40 minutes or more up from it.
  hakone: "gora",
  nikko: "tobu-nikko",
  // By the lake, as with Hakone: the station is a bus ride short of it.
  kawaguchiko: "kawaguchiko-ropeway",
  // The JR and Tobu station; the old town is a bus ride or about half an
  // hour on foot north, nearer Kawagoeshi and Seibu's Hon-Kawagoe.
  kawagoe: "kawagoe",
  // The bus terminal in the onsen town, where a stay is: no train goes up
  // there, and Naganohara-Kusatsuguchi, the station below, is a bus ride off.
  "kusatsu-onsen": "kusatsu-onsen-bt",
  // Ito, the east coast's big onsen town, where the JR Ito Line meets the
  // Izukyu Line: Atami about 25 minutes north, Shimoda an hour south.
  izu: "ito",
  kanazawa: "kanazawa",
  "shirakawa-go": "shirakawa-go",
  // The middle of the temple town: the station is a cable car's top, a bus
  // ride short of it.
  koyasan: "senjuinbashi",
  takayama: "takayama",
  // The middle of town: Kobe Station is at its western edge.
  kobe: "sannomiya",
  // The Shinkansen station; Tenjin, the shopping centre, is 5 minutes on.
  "fukuoka-city": "hakata",
  // The station by the shrine; Tofuromae is for the old government ruins.
  dazaifu: "dazaifu",
  // The JR station; the trams start across the road.
  "nagasaki-city": "nagasaki",
  // The JR station; the tram to the castle starts outside.
  "kumamoto-city": "kumamoto",
  // The JR station; the tram to Tenmonkan starts outside.
  "kagoshima-city": "kagoshima-chuo",
  // The JR station; the tram to the castle and the garden starts outside.
  "okayama-city": "okayama",
  // The JR station; the Bikan quarter is a 15-minute walk.
  kurashiki: "kurashiki",
  // The ferry port; the town bus to Honmura and the museums starts there.
  naoshima: "miyanoura",
  // The JR station; the ferry port is a 5-minute walk.
  takamatsu: "takamatsu",
  // The JR station; the tram to Okaido and Dogo starts outside.
  matsuyama: "matsuyama",
  // The JR station; the ropeway is a 15-minute walk.
  onomichi: "onomichi",
  // The JR station; the Loople bus starts at the West Exit.
  sendai: "sendai",
  // The station for the bay; the temples and the pier are a walk away.
  matsushima: "matsushima-kaigan",
  // The town's station; Ichinoseki, the Shinkansen stop, is 8 minutes south.
  hiraizumi: "hiraizumi",
  // The city station by the harbour; the Shinkansen stops at Shin-Aomori,
  // one stop away.
  "aomori-city": "aomori",
  hakodate: "hakodate",
  sapporo: "sapporo",
  otaru: "otaru",
  // The onsen towns where a stay is, not the JR stations below them.
  noboribetsu: "noboribetsu-onsen-bus",
  "lake-toya": "toyako-onsen-bus",
  asahikawa: "asahikawa",
  biei: "biei",
  furano: "furano",
  // Kenchomae, the west end of Kokusai-dori, where a downtown stay is.
  naha: "kenchomae",
  // The ferry terminal downtown; Taketomi's village, a walk from its port.
  ishigaki: "ishigaki-port",
  taketomi: "taketomi-village",
  // Ohara's ferry terminal, in the south, where the boats run most days.
  iriomote: "ohara-port",
  motobu: "kinen-koen-mae",
  // Each island's port, where its boats and its bus leave.
  zamami: "zamami-port",
  tokashiki: "tokashiki-port",
  // The city centre's stop, near the hotels and restaurants.
  miyakojima: "ichiba-dori",
  // The Komachi's stop; the samurai street is a 20-minute walk.
  kakunodate: "kakunodate",
  // The station; the castle is a 20-minute walk.
  matsumoto: "matsumoto",
  // The station; the baths are a short walk up the river.
  "kinosaki-onsen": "kinosaki-onsen",
  // JR Uji; Byodoin is a 10-minute walk.
  uji: "uji",
  // The JR station; the castle is a 15-minute walk.
  hikone: "hikone",
  // Meitetsu's station; the castle is a 20-minute walk.
  inuyama: "inuyama",
  nagoya: "nagoya",
  ise: "ise-shi",
  // The JR station; Zenkoji is a 15-minute bus ride up the hill.
  "nagano-city": "nagano",
  "toyama-city": "toyama",
  // Murodo, the middle of the Alpine Route, where its hotels and most sights
  // are: above every seasonal ride, so each way in is shut in winter.
  tateyama: "murodo",
  yudanaka: "yudanaka",
  // The bus terminal, where every visit starts; the bridge is 6 minutes on.
  kamikochi: "kamikochi-terminal",
  // Trains from Nagoya every half hour, and the bus to Magome from outside.
  "kiso-valley": "nakatsugawa",
  // The post town's own station: only local trains stop, nine to eleven a
  // day each way, up to about three and a quarter hours apart.
  narai: "narai",
  // The JR stations; Beppu's hells are a bus ride up to Kannawa.
  beppu: "beppu",
  yufuin: "yufuin",
};

/** When the day's first bus or train gets in, for a city with so few that
 *  an early start would miss them: the graph says how long a ride takes,
 *  never when it runs. Minutes after midnight, at the hub. */
export const FIRST_ARRIVAL_MIN: Record<string, number> = {
  // The 8:10 from Kanazawa gets in at 9:25 (japan-guide.com, December 2026).
  // From Takayama the first is in at 8:10: this is the later of the two.
  "shirakawa-go": 9 * 60 + 25,
  // The first useful bus from Ohara Port to Yubu is the 10:00.
  iriomote: 10 * 60,
};

/** The last bus or train out of such a city, from the hub. */
export const LAST_DEPARTURE_MIN: Record<string, number> = {
  // The 17:30s to Kanazawa and Takayama (the same timetable).
  "shirakawa-go": 17 * 60 + 30,
  // Yanbaru Express's last to Naha, the line Bento's fare and time are for
  // (timetable from 1 November 2025). Another company's 117 leaves at 17:22.
  motobu: 17 * 60 + 15,
  // Anei Kanko's last from Ohara (winter 2026–27); Yaeyama Kanko's is 17:10.
  iriomote: 17 * 60,
};

/** How long before the hub that last ride leaves an outlying stop on its
 *  way: a visit there must end that much sooner. By station id. For a day
 *  trip only: someone who sleeps in the city has the later local buses.
 *  Counted from the usual times: a stop here can't be given a date's own
 *  (`DEPARTURES_ON`, `STOP_LAST_RIDE_ON`) until its lead can have one too. */
export const LAST_RIDE_LEAD_MIN: Record<string, number> = {
  // 16:58 at the castle's entrance stop, 17:15 at Kinen-koen-mae. The local
  // 65 and 66 reach Kinen-koen-mae into the evening (oki-park.jp acc/147).
  "nakijin-castle-entrance": 17,
  // 14:04 from Yubu: the next, the 16:39, reaches the port at 17:10.
  "yubu-buffalo-bus": 176,
  // The Kerama boats are boarded from 30 minutes before, and these count
  // from then: 15:30 and 16:30. The 14:35 from Furuzamami (the 15:55 makes
  // only the usual 16:20 boat); Ama is a 15-minute walk from the port; the
  // 16:00 from Aharen, the last.
  "furuzamami-bus": 55,
  "ama-bus": 20,
  "aharen-bus": 30,
  // The bus or a taxi back to Yudanaka, and 5 minutes to change.
  "shibu-onsen": 15,
  "snow-monkey-park": 19,
  // The 21:17 from Yudanaka, the last, calls at 21:58.
  obuse: -41,
};

/** The last ride Bento plans on from a stop with few, for everyone: a
 *  traveller who sleeps in the city needs it to get back too. A visit there
 *  must end in time for it. By station id. */
export const STOP_LAST_RIDE_MIN: Record<string, number> = {
  // Kouri Island: the last loop bus that meets a Yanbaru Express at Nakijin's
  // village office (16:50). Tokyo Bus's 17:05 runs straight to Naha, but has no slack
  // and doesn't call at Motobu (timetables of 1 November 2025 and 24 July 2026).
  "tokei-hama": 16 * 60 + 10,
  "kouri-ocean-tower-stop": 16 * 60 + 15,
  "kouri-sorahashi": 16 * 60 + 30,
  // Miyakojima (timetables read 25 December 2026). The German Village's last
  // bus of the day; and the Ikema line's last afternoon bus that runs every
  // day: the 18:08 from Karimata is weekdays only, the next is at 19:48.
  "ueno-german-village": 18 * 60 + 28,
  "chugakko-mae": 16 * 60 + 10,
  "karimata": 16 * 60 + 8,
  // Yubu's last bus, for someone sleeping on Iriomote (read 25 December
  // 2026, winter timetable).
  "yubu-buffalo-bus": 16 * 60 + 39,
  // The Kerama Islands' last buses, for someone sleeping there (winter
  // timetables, read 26 December 2026).
  "furuzamami-bus": 16 * 60 + 45,
  // The Kiso Valley: the last bus to Nagiso, which meets the 18:04 back to
  // Nakatsugawa; and Magome's last to Nakatsugawa that runs every day.
  "tsumago-bus": 17 * 60 + 41,
  "magome-bus": 18 * 60 + 15,
  "aharen-bus": 16 * 60,
};

/** A date's own last ride from such a stop, where a notice changes it. */
export const STOP_LAST_RIDE_ON: Record<string, Record<string, number>> = {
  // The town of Nagiso's New Year notice.
  "2026-12-31": { "tsumago-bus": 15 * 60 + 26 },
  "2027-01-01": { "tsumago-bus": 15 * 60 + 26 },
  "2027-01-02": { "tsumago-bus": 15 * 60 + 26 },
  "2027-01-03": { "tsumago-bus": 15 * 60 + 26 },
};

/** When a day's sights end, back at the hub, in a city whose evening starts
 *  early. A stop the traveller chose may run later. */
export const SIGHTS_END_MIN: Record<string, number> = {
  // Its temples serve their guests dinner from 17:30 and want them in by
  // 17:00 (japan-guide.com, e4905); the sights shut then anyway.
  koyasan: 17 * 60,
  // Beaches and lookouts, up unlit hill roads: the afternoon boats arrive at
  // 16:10 and 16:40, and in January the sun sets about 18:00. The way to a
  // day's first stop isn't counted, so an hour is left for it.
  zamami: 17 * 60,
  tokashiki: 17 * 60,
};

/** Packing up, checking out, getting to the station, checking in at the
 *  other end. Two hours is what it costs a first-timer with luggage. */
export const CHANGE_COST_MIN = 120;
/** A long day is 10 waking hours you could have spent somewhere. */
const WAKING_MIN_PER_DAY = 600;

export function hubFor(cityId: string, graph: Graph): string | null {
  const mapped = CITY_HUBS[cityId];
  if (mapped && graph.stations.has(mapped)) return mapped;
  // Unmapped: the city's station with the smallest id, so the pick never
  // depends on the order the stations were loaded in.
  let first: string | null = null;
  for (const s of graph.stations.values()) if (s.cityId === cityId && (first === null || s.id < first)) first = s.id;
  return first;
}

const hasFlights = new WeakMap<Graph, boolean>();
function graphHasFlights(g: Graph): boolean {
  let v = hasFlights.get(g);
  if (v === undefined) {
    v = false;
    for (const es of g.out.values()) if (es.some((e) => e.mode === "flight")) { v = true; break; }
    hasFlights.set(g, v);
  }
  return v;
}

/** The journey between two cities' hubs: what a route leg shows. Null when
 *  either city has no station or the graph has no route between them. The
 *  way the traveller picked (`picks`, the trip's `ridePicks`) while there
 *  still is one; with no pick the fastest, or the much cheaper way when it
 *  is nearly as fast. */
export function routeBetweenCities(a: string, b: string, graph: Graph, facts?: Map<string, CityFacts>, picks?: ReadonlySet<string>) {
  return waysBetween(a, b, graph, facts, picks).taken;
}

/** The way a journey goes, and the two it is chosen from where there are
 *  two. `offer` looks for a cheaper way by train even where it isn't the
 *  one taken; the flight is looked for whenever a trip's picks are given,
 *  so the card and the day never differ. */
function waysBetween(a: string, b: string, graph: Graph, facts?: Map<string, CityFacts>, picks?: ReadonlySet<string>, offer = false): { taken: Route | null; choice?: RideChoice } {
  const { ground, flying } = groundAndFlying(a, b, graph, facts, picks ? CHEAPER_MAX_SLOWER_MIN : 0);
  if (!ground) return { taken: flying };
  if (flying && flying.minutes <= ground.minutes + CHEAPER_MAX_SLOWER_MIN) {
    const picked = (picks && pickedFlight(picks, a, b)) ?? (flying.minutes < ground.minutes ? "flight" : "ground");
    // With no trip there is no card to show the other way on: don't look for it.
    if (!picks && picked === "flight") return { taken: flying };
    // Without flying, the way Bento would go if there were no flight.
    const land = nearlyAsFast(graph, ground) ?? ground;
    return { taken: picked === "flight" ? flying : land, choice: { kind: "flight", picked, flight: wayOf(flying), ground: wayOf(land) } };
  }
  const pick = picks ? pickedWay(picks, a, b) : null;
  const near = nearlyAsFast(graph, ground);
  // Much cheaper and just as fast: that is the way, with nothing to pick.
  if (near && near.minutes === ground.minutes) return { taken: near };
  const other = near ?? (offer || pick === "cheaper" ? cheaperRoute(graph, ground) : null);
  if (!other) return { taken: ground };
  const picked: RideWayName = pick ?? (near ? "cheaper" : "fastest");
  // `cheaperRoute` compares whole fares only.
  const priced = (r: Route) => ({ ...wayOf(r), fareJpy: r.fareJpy });
  return { taken: picked === "cheaper" ? other : ground, choice: { kind: "ride", picked, fastest: priced(ground), cheaper: priced(other) } };
}

/** Two searches (the flights decision): the best way without a flight and
 *  the best with one. The ordinary search alone could keep a direct train
 *  within its fewer-changes window of a faster flight. The flight's is
 *  bounded: it counts only up to `slowerMin` over the ground way, and the
 *  fewer-changes window above the fastest flight is kept whole. */
function groundAndFlying(a: string, b: string, graph: Graph, facts: Map<string, CityFacts> | undefined, slowerMin: number): { ground: Route | null; flying: Route | null } {
  const ha = facts?.get(a)?.hubStation ?? hubFor(a, graph);
  const hb = facts?.get(b)?.hubStation ?? hubFor(b, graph);
  if (!ha || !hb) return { ground: null, flying: null };
  if (!graphHasFlights(graph)) return { ground: route(graph, ha, hb), flying: null };
  const ground = route(graph, ha, hb, { avoidModes: NO_FLIGHTS });
  const flying = route(graph, ha, hb, { requireFlight: true, ...(ground ? { maxMinutes: ground.minutes + slowerMin + FEWER_CHANGES_SLACK_MIN } : {}) });
  return { ground, flying };
}

/** The fastest journey between two cities' hubs, flying or not (the ground
 *  way on a tie). */
export function fastestBetweenCities(a: string, b: string, graph: Graph, facts?: Map<string, CityFacts>) {
  const { ground, flying } = groundAndFlying(a, b, graph, facts, 0);
  return flying && (!ground || flying.minutes < ground.minutes) ? flying : ground;
}

const PLANNING: Record<CoverageTier, string> = copy.plan.route.canPlan;

/** A zero-night city is a stop on the way to the next stay, or a day trip
 *  there and back from where the traveller sleeps. */
export type StopKind = "on-the-way" | "day-trip";

/** What each zero-night city is, from the day it is spent (`day`: 0 is the
 *  trip's first day). On the way only when that day is the day the next
 *  stay begins, after a stay: the day of the move, which the planner plans
 *  in that city after the ride from the last stay (`travelDayMoves`). Any
 *  other day is a day trip. A city with no day given is left out, and
 *  `assessRoute` guesses it from the trains. */
export function stopKinds(cities: RouteCityInput[], dayTrips: { day: number; cityId: string }[]): Map<string, StopKind> {
  const out = new Map<string, StopKind>();
  cities.forEach((c, i) => {
    if (c.nights > 0) return;
    const days = dayTrips.filter((t) => t.cityId === c.cityId).map((t) => t.day);
    if (!days.length) return;
    const stayedBefore = cities.slice(0, i).some((x) => x.nights > 0);
    const j = cities.findIndex((x, k) => k > i && x.nights > 0);
    const nextArrives = j < 0 ? null : cities.slice(0, j).reduce((n, x) => n + x.nights, 0);
    out.set(c.cityId, stayedBefore && nextArrives != null && days.includes(nextArrives) ? "on-the-way" : "day-trip");
  });
  return out;
}

/** One journey between two cities' hubs, as a route card shows it. With no
 *  train in Bento's data, the leg says so and carries no figures. With
 *  `picks` (a trip's own, empty or not) it goes the picked way and carries
 *  the choice, where there is one. */
export function cityLeg(a: string, b: string, movingTo: string | null, graph: Graph, facts: Map<string, CityFacts>, picks?: ReadonlySet<string>): RouteLegAssessment {
  const { taken: r, choice } = waysBetween(a, b, graph, facts, picks, Boolean(picks));
  if (!r) {
    const nameOf = (id: string) => facts.get(id)?.name ?? id;
    return {
      fromCityId: a, toCityId: b, movingTo, minutes: null, fareJpy: null, fareKind: "estimate",
      summary: copy.plan.route.noLeg(nameOf(a), nameOf(b)), lines: [],
    };
  }
  const d = describeRoute(r);
  return {
    fromCityId: a,
    toCityId: b,
    movingTo,
    minutes: r.minutes,
    // Part of a fare is not the fare: a leg with any ride Bento can't
    // price has no fare figure (its summary says what is missing).
    fareJpy: (r.unpricedRides ?? 0) > 0 ? null : r.fareJpy,
    fareKind: r.fareKind,
    summary: d.summary,
    lines: d.lines,
    rides: ridesOf(r),
    fromStation: { name: r.from.name, lat: r.from.lat, lon: r.from.lon },
    toStation: { name: r.to.name, lat: r.to.lat, lon: r.to.lon },
    ...(picks && choice ? { choice } : {}),
    ...(r.legs.some((l) => l.mode === "flight") ? { flies: true as const } : {}),
  };
}

const wayOf = (r: Route): RideWay => ({ minutes: r.minutes, fareJpy: (r.unpricedRides ?? 0) > 0 ? null : r.fareJpy, fareKind: r.fareKind });

export function assessRoute(
  input: RouteCityInput[],
  facts: Map<string, CityFacts>,
  graph: Graph,
  tripNights: number | null = null,
  stops?: Map<string, StopKind>,
): RouteAssessment {
  const cities = input.map((c) => {
    const f = facts.get(c.cityId);
    const tier = f?.tier ?? "stub";
    return {
      cityId: c.cityId,
      name: f?.name ?? c.cityId,
      nights: c.nights,
      tier,
      verifiedPlaces: f?.verifiedPlaces ?? 0,
      planning: PLANNING[tier],
    };
  });

  const between = (a: string, b: string) => routeBetweenCities(a, b, graph, facts);
  const legs: RouteLegAssessment[] = [];
  const leg = (a: string, b: string, movingTo: string | null) => legs.push(cityLeg(a, b, movingTo, graph, facts));
  // A 0-night city is either a stop on the way between two stays (Himeji
  // between Kyoto and Hiroshima: get off, see the castle, get back on) or a
  // day trip from where you sleep (Nara from Kyoto: there and back). Costing
  // every city as a leg from the one before charged Kyoto → Nara → Hiroshima
  // for a trip that goes Kyoto ⇄ Nara, then Kyoto → Hiroshima.
  // When the day each one is spent is known (`stops`, from `stopKinds`),
  // that decides it, as the planner's move does (`travelDayMoves`); only a
  // route with no days yet is guessed from the trains.
  const onTheWay = (from: string, stop: string, to: string) => {
    const kind = stops?.get(stop);
    if (kind) return kind === "on-the-way";
    const a = between(from, stop);
    const b = between(stop, to);
    const direct = between(from, to);
    return a != null && b != null && direct != null && a.minutes + b.minutes <= direct.minutes * 1.25 + 30;
  };
  let at: string | null = null; // where the traveller is when the next move starts
  let base: string | null = null; // where they last slept
  input.forEach((c, i) => {
    if (c.nights > 0) {
      if (at && at !== c.cityId) leg(at, c.cityId, c.cityId);
      at = base = c.cityId;
      return;
    }
    const next = input.slice(i + 1).find((x) => x.nights > 0)?.cityId ?? null;
    if (at && next && at !== next && onTheWay(at, c.cityId, next)) {
      leg(at, c.cityId, next);
      at = c.cityId;
      return;
    }
    const home = base ?? next;
    if (home && home !== c.cityId) {
      leg(home, c.cityId, null);
      leg(c.cityId, home, null);
    }
  });

  const totalNights = input.reduce((s, c) => s + c.nights, 0);
  const staying = input.filter((c) => c.nights > 0).length;
  const cityChanges = Math.max(0, staying - 1);
  const trainMinutes = legs.reduce((s, l) => s + (l.minutes ?? 0), 0);
  const unknownLegs = legs.filter((l) => l.minutes == null).length;
  const movingMinutes = trainMinutes + cityChanges * CHANGE_COST_MIN;
  const days = Math.max(1, totalNights + 1);
  const movingShare = movingMinutes / (days * WAKING_MIN_PER_DAY);
  const nightsPerCity = staying ? totalNights / staying : 0;

  const reasons: string[] = [];
  let verdict: RouteVerdict = "fine";
  if (staying >= 2 && nightsPerCity < 2) {
    verdict = "overpacked";
    reasons.push(copy.plan.route.tooManyCities(staying, totalNights, nightsPerCity.toFixed(1)));
  }
  if (movingShare > 0.3) {
    verdict = "overpacked";
    reasons.push(copy.plan.route.movingShare(Math.round(movingShare * 100)));
  }
  if (verdict === "fine" && (nightsPerCity < 2.5 && staying >= 2)) {
    verdict = "tight";
    reasons.push(copy.plan.route.shortStops(nightsPerCity.toFixed(1)));
  }
  if (verdict === "fine" && movingShare > 0.2) {
    verdict = "tight";
    reasons.push(copy.plan.route.movingShare(Math.round(movingShare * 100)));
  }
  for (const c of cities) {
    if (c.tier === "stub" && c.nights > 0) reasons.push(copy.plan.route.notCovered(c.name));
  }
  if (unknownLegs) reasons.push(copy.plan.route.unknownLegs(unknownLegs));

  const nightsMismatch =
    tripNights != null && tripNights !== totalNights
      ? copy.plan.route.nightsMismatch(tripNights, totalNights)
      : null;

  const h = copy.plan.route.hours;
  const arithmetic =
    staying <= 1
      ? copy.plan.route.oneCity(staying === 1 ? cities.find((c) => c.nights > 0)!.name : copy.plan.route.oneCityUnnamed, totalNights)
      : copy.plan.route.arithmetic(staying, totalNights, nightsPerCity.toFixed(1), cityChanges, CHANGE_COST_MIN / 60, h(trainMinutes), h(movingMinutes), Math.round(movingShare * 100), legs.some((l) => l.flies));

  return { cities, legs, totalNights, cityChanges, trainMinutes, movingMinutes, movingShare, nightsPerCity, verdict, reasons, arithmetic, tripNights, nightsMismatch };
}

export interface CityDates {
  cityId: string;
  nights: number;
  arriveDate: string | null;
  departDate: string | null;
  /** The dates whose days are planned in this city. */
  dates: string[];
}

const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** Lays the route out on the calendar. The departure day belongs to the
 *  next city — you wake up, pack, and the day is spent where you arrive.
 *  A zero-night city (a day trip, an en-route stop) takes no dates of its
 *  own; its day is planned by overriding a date's city. */
export function allocateDates(startDate: string | null, cities: RouteCityInput[], endDate: string | null = null): CityDates[] {
  if (!startDate) return cities.map((c) => ({ cityId: c.cityId, nights: c.nights, arriveDate: null, departDate: null, dates: [] }));
  const out: CityDates[] = [];
  let cursor = startDate;
  const staying = cities.filter((c) => c.nights > 0);
  const last = staying[staying.length - 1];
  for (const c of cities) {
    if (c.nights === 0) {
      out.push({ cityId: c.cityId, nights: 0, arriveDate: null, departDate: null, dates: [] });
      continue;
    }
    const arrive = cursor;
    const depart = addDays(cursor, c.nights);
    const dates: string[] = [];
    for (let i = 0; i < c.nights; i++) dates.push(addDays(arrive, i));
    // The last city keeps its departure day if the trip's end date allows a
    // final day there (an evening flight, say).
    if (c === last && endDate && endDate >= depart) dates.push(depart);
    out.push({ cityId: c.cityId, nights: c.nights, arriveDate: arrive, departDate: depart, dates });
    cursor = depart;
  }
  return out;
}

/** A starting route for the corridor by trip length. A table, not a
 *  search: there is one good answer per length and it should be the same
 *  answer every time. Bento Man explains it; assess_route checks it. */
export function suggestRoute(totalNights: number, interests: InterestTag[] = []): { cities: (RouteCityInput & { reason: string })[]; note: string } {
  const likesHistory = interests.includes("history") || interests.includes("shrines");
  const kyoto = (n: number) => ({ cityId: "kyoto-city", nights: n, reason: copy.plan.route.suggestions.kyoto });
  const osaka = (n: number) => ({ cityId: "osaka-city", nights: n, reason: copy.plan.route.suggestions.osaka });
  const nara = { cityId: "nara-city", nights: 0, reason: copy.plan.route.suggestions.nara };
  const hiroshima = (n: number) => ({ cityId: "hiroshima-city", nights: n, reason: copy.plan.route.suggestions.hiroshima });
  const himeji = { cityId: "himeji", nights: 0, reason: copy.plan.route.suggestions.himeji };

  if (totalNights <= 2) return { cities: [kyoto(totalNights)], note: copy.plan.route.suggestions.tooShort };
  if (totalNights === 3) return { cities: [kyoto(3), nara], note: copy.plan.route.suggestions.kyotoNara };
  if (totalNights <= 5) return { cities: [osaka(Math.min(2, totalNights - 3)), kyoto(totalNights - Math.min(2, totalNights - 3)), nara], note: copy.plan.route.suggestions.osakaKyoto };
  if (totalNights <= 7) {
    return {
      cities: [osaka(2), kyoto(totalNights - 4), nara, hiroshima(2)],
      note: likesHistory ? copy.plan.route.suggestions.hiroshimaHistory : copy.plan.route.suggestions.hiroshimaOptional,
    };
  }
  const extra = totalNights - 8;
  return {
    cities: [osaka(2), kyoto(4 + extra), nara, himeji, hiroshima(2)],
    note: copy.plan.route.suggestions.full,
  };
}
