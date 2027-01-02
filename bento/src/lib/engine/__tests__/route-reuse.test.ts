import { describe, expect, it, vi } from "vitest";

// One planning call reuses the train search between two stations for every
// pair of places at those stations (`travelFromGraph`). These tests hold it
// to "the plan is the same with and without it". Every search a day's hop
// makes is recorded here, by its two stations.
const searches = vi.hoisted(() => ({ hops: [] as string[] }));
vi.mock("@/lib/transit/graph", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/transit/graph")>();
  const note = (from: string, to: string, opts?: { fewerChangesSlackMin?: number }) => {
    if (opts?.fewerChangesSlackMin === 0) searches.hops.push(`${from}>${to}`);
  };
  return {
    ...real,
    route: (...a: Parameters<typeof real.route>) => (note(a[1], a[2], a[3]), real.route(...a)),
    placeRoute: (...a: Parameters<typeof real.placeRoute>) => (note(a[1].stationId, a[2].stationId, a[3]), real.placeRoute(...a)),
  };
});

// A reader on a hop's way that tries to change the route it reads, when
// `tamper.on`: the remembered route must refuse it.
const tamper = vi.hoisted(() => ({ on: false }));
vi.mock("@/lib/transit/describe", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/transit/describe")>();
  return {
    ...real,
    describeLeg: (...a: Parameters<typeof real.describeLeg>) => {
      if (tamper.on) (a[0] as { minutes: number }).minutes = 1;
      return real.describeLeg(...a);
    },
  };
});

import { buildGraph } from "@/lib/transit/graph";
import { stations, edges } from "@/lib/transit/seed";
import { placeSeeds } from "@/lib/places/seed";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { hubFor, type CityFacts } from "@/lib/engine/route";
import { planTrip, type TripDay } from "@/lib/engine/trip";
import { travelFromGraph } from "@/lib/engine/travel";
import { cityTrainMinutes } from "@/lib/engine/travel-day";
import type { PlaceInput, TravelFn, TravellerInput } from "@/lib/engine/types";
import type { TravelPace } from "@/lib/types";
import { readyMadeTrips } from "@/lib/trips/ready-made";
import { READY_MADE_CITIES } from "@/lib/trips/ready-made/types";
import { readyMadeToPlan } from "@/lib/trips/ready-made/to-plan";

const graph = buildGraph(stations, edges);
const allPlaces = placeSeeds.flatMap((s) => s.places).map((p) => seedToPlaceInput(p));
const placesByCity: Record<string, PlaceInput[]> = {};
for (const p of allPlaces) (placesByCity[p.cityId] ??= []).push(p);
const facts = new Map<string, CityFacts>(
  [...READY_MADE_CITIES, "kiso-valley"].map((id) => [id, { id, name: id, tier: "deep", verifiedPlaces: 0, transitNote: null, hubStation: hubFor(id, graph) }]),
);

type Traveller = Omit<TravellerInput, "budgetBand">;
const traveller = (o: Partial<Traveller> = {}): Traveller =>
  ({ pace: "standard", interestTags: [], energy: 0.5, crowdTolerance: 0.6, discovery: 0.5, excludes: [], mobility: [], ...o });

/** Without any reuse: a new travel function, so a new search, for every
 *  hop asked for. */
const uncached = (mobility: readonly string[] = []): TravelFn => (a, b) => travelFromGraph(graph, { mobility })(a, b);

const plan = (days: TripDay[], who: Traveller, travel: TravelFn, bookedPlaceIds?: string[]) =>
  planTrip({ days, traveller: who, budgetByCity: {}, placesByCity, travel, trainMinutes: cityTrainMinutes(graph, facts), ...(bookedPlaceIds ? { bookedPlaceIds } : {}) });
const readyMade = (id: string, start: string) => readyMadeToPlan(readyMadeTrips.find((t) => t.id === id)!, start).days;

/** A required booking in one of the trip's cities, held. */
const bookedIn = (days: TripDay[]) => allPlaces.filter((p) => p.bookingReq === "required" && days.some((d) => d.cityId === p.cityId)).slice(0, 2).map((p) => p.id);

describe("route reuse within one planning call", () => {
  const cases: { name: string; days: () => TripDay[]; who: Traveller; booked?: boolean }[] = [
    { name: "1 day, Osaka", days: () => readyMade("osaka-day", "2027-05-12"), who: traveller() },
    { name: "3 days, Tokyo and Hakone, packed, early start", days: () => readyMade("tokyo-hakone-3", "2027-03-02"), who: traveller({ pace: "packed" as TravelPace, crowdTolerance: 0.1 }) },
    { name: "3 days, Kanazawa and Shirakawa-go, with bookings held", days: () => readyMade("kanazawa-shirakawago-3", "2027-06-07"), who: traveller(), booked: true },
    { name: "7 days, Kyushu, relaxed, late start", days: () => readyMade("kyushu-7", "2027-10-18"), who: traveller({ pace: "relaxed" as TravelPace, crowdTolerance: 1 }) },
    { name: "7 days, Kansai and Hiroshima, in a wheelchair", days: () => readyMade("kansai-hiroshima-7", "2027-04-05"), who: traveller({ mobility: ["wheelchair"] }) },
    { name: "14 days, all nine, with bookings held", days: () => readyMade("all-nine-14", "2027-05-12"), who: traveller(), booked: true },
    { name: "14 days, all nine, over the year end's closures", days: () => readyMade("all-nine-14", "2027-12-24"), who: traveller({ pace: "packed" as TravelPace }) },
    {
      name: "Kiso day trips on New Year's bus times and on usual ones",
      days: () => ["2026-12-31", "2027-01-02", "2027-01-20"].map((date) => ({ date, cityId: "kiso-valley", bed: "nagoya" })),
      who: traveller({ pace: "packed" as TravelPace }),
    },
  ];

  for (const c of cases)
    it(`plans the same with and without it: ${c.name}`, () => {
      const days = c.days();
      const booked = c.booked ? bookedIn(days) : undefined;
      if (c.booked) expect(booked!.length).toBeGreaterThan(0);
      const reused = plan(days, c.who, travelFromGraph(graph, { mobility: c.who.mobility }), booked);
      const fresh = plan(days, c.who, uncached(c.who.mobility), booked);
      expect(reused.days.some((d) => d.items.length > 0)).toBe(true);
      expect(reused).toEqual(fresh);
    }, 120_000);

  it("searches each pair of stations once for the 14-day trip, and far fewer times than before", () => {
    searches.hops.length = 0;
    plan(readyMade("all-nine-14", "2027-05-12"), traveller(), travelFromGraph(graph));
    const pairs = new Set(searches.hops);
    expect(searches.hops.length).toBe(pairs.size);
    // Before: 2,719 searches over 1,134 pairs, one for every pair of places.
    expect(searches.hops.length).toBeLessThan(1_200);
  }, 120_000);

  // Two places by each of two stations, so the second pair's hop is served
  // from the first pair's search.
  const at = (station: string) => allPlaces.filter((p) => p.nearestStation === station && p.category !== "hike");
  const pairAt = () => {
    for (const p of allPlaces) {
      if (!p.nearestStation) continue;
      const here = at(p.nearestStation);
      if (here.length < 2) continue;
      const there = allPlaces.find((q) => q.cityId === p.cityId && q.nearestStation && q.nearestStation !== p.nearestStation && at(q.nearestStation).length >= 2 && uncached()(p, q)?.rides?.length);
      if (there) return { a: here.slice(0, 2), b: at(there.nearestStation!).slice(0, 2) };
    }
    throw new Error("no two stations with two places each");
  };

  it("a caller changing a hop it was given changes no later hop", () => {
    const { a, b } = pairAt();
    const travel = travelFromGraph(graph);
    const first = travel(a[0], b[0])!;
    expect(first.rides?.length).toBeGreaterThan(0);
    // Whatever a caller does to what it got back.
    try { first.rides![0].fareJpy = 999_999; } catch { /* frozen is fine too */ }
    try { first.rides!.push({ ...first.rides![0], line: "made up" }); } catch { /* frozen is fine too */ }
    try { first.lines.push("made up"); } catch { /* frozen is fine too */ }
    try { first.minutes = 1; } catch { /* frozen is fine too */ }
    // No straight walk: the second pair goes by the same train.
    const [p, q] = [a[1], b[1]].map((x) => ({ ...x, lat: null, lon: null }));
    const later = travel(p, q);
    expect(later?.rides?.length).toBeGreaterThan(0);
    expect(later).toEqual(uncached()(p, q));
    expect(JSON.stringify(later)).not.toContain("made up");
  });

  it("adds each place's own walk to its station: the search is shared, the walk is not", () => {
    const { a, b } = pairAt();
    const travel = travelFromGraph(graph);
    const slow = { ...a[1], id: `${a[1].id}-far`, stationWalkMin: (a[0].stationWalkMin ?? 10) + 7, lat: null, lon: null };
    const near = { ...a[0], lat: null, lon: null };
    const one = travel(near, b[0])!;
    const two = travel(slow, b[0])!;
    expect(two.minutes - one.minutes).toBe(7);
    expect(two).toEqual(uncached()(slow, b[0]));
  });

  it("keeps the two directions apart", () => {
    const { a, b } = pairAt();
    const travel = travelFromGraph(graph);
    const there = travel(a[0], b[0]);
    const back = travel(b[1], a[1]);
    expect(there).toEqual(uncached()(a[0], b[0]));
    expect(back).toEqual(uncached()(b[1], a[1]));
    expect(back!.detail).not.toEqual(there!.detail);
  });

  it("never answers from another graph's search: a travel function follows its own graph", () => {
    const { a, b } = pairAt();
    const first = travelFromGraph(graph)(a[0], b[0])!;
    // The same stations, one line of the hop made 30 minutes slower.
    const line = edges.find((e) => first.rides!.some((r) => r.line === e.line && r.fromStationId === e.from))!.line;
    const slower = buildGraph(stations, edges.map((e) => (e.line === line ? { ...e, minutes: e.minutes + 30 } : e)));
    const other = travelFromGraph(slower)(a[0], b[0])!;
    expect(other.minutes).toBeGreaterThan(first.minutes);
  });

  it("refuses a change to the remembered route from anything on a hop's way", () => {
    const { a, b } = pairAt();
    const travel = travelFromGraph(graph);
    const [p, q] = [a[1], b[1]].map((x) => ({ ...x, lat: null, lon: null }));
    tamper.on = true;
    try {
      expect(() => travel(a[0], b[0])).toThrow(TypeError);
    } finally {
      tamper.on = false;
    }
    expect(travel(p, q)).toEqual(uncached()(p, q));
  });

  it("gives one travel function's Kiso hops each date's own bus times", () => {
    // The search knows no date: each date's departures are read after it, so
    // a function used on New Year's Day and in late January gives each its own.
    const travel = travelFromGraph(graph);
    const days = (date: string): TripDay[] => [{ date, cityId: "kiso-valley", bed: "nagoya" }];
    const who = traveller({ pace: "packed" as TravelPace });
    const newYear = plan(days("2027-01-02"), who, travel);
    const usual = plan(days("2027-01-20"), who, travel);
    expect(newYear).toEqual(plan(days("2027-01-02"), who, uncached()));
    expect(usual).toEqual(plan(days("2027-01-20"), who, uncached()));
    expect(newYear.days[0]).not.toEqual({ ...usual.days[0], date: "2027-01-02" });
  });
});
