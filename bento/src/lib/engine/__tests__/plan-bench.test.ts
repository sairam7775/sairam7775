import { describe, expect, it, vi } from "vitest";

// Timing for planning a whole trip on the seed data, and how many route
// searches it makes. Skipped unless BENTO_BENCH=1, since wall time is no
// test: `BENTO_BENCH=1 npx vitest run src/lib/engine/__tests__/plan-bench.test.ts`.

const counts = vi.hoisted(() => ({ route: 0, placeRoute: 0, routeMs: 0 }));
vi.mock("@/lib/transit/graph", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/transit/graph")>();
  return {
    ...real,
    route: (...a: Parameters<typeof real.route>) => {
      counts.route++;
      const t = performance.now();
      try { return real.route(...a); } finally { counts.routeMs += performance.now() - t; }
    },
    placeRoute: (...a: Parameters<typeof real.placeRoute>) => {
      counts.placeRoute++;
      const t = performance.now();
      try { return real.placeRoute(...a); } finally { counts.routeMs += performance.now() - t; }
    },
  };
});

import { buildGraph } from "@/lib/transit/graph";
import { stations, edges } from "@/lib/transit/seed";
import { placeSeeds } from "@/lib/places/seed";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { hubFor, type CityFacts } from "@/lib/engine/route";
import { planTrip } from "@/lib/engine/trip";
import { travelFromGraph } from "@/lib/engine/travel";
import { cityTrainMinutes } from "@/lib/engine/travel-day";
import type { PlaceInput } from "@/lib/engine/types";
import { readyMadeTrips } from "@/lib/trips/ready-made";
import { READY_MADE_CITIES } from "@/lib/trips/ready-made/types";
import { readyMadeToPlan } from "@/lib/trips/ready-made/to-plan";

const graph = buildGraph(stations, edges);
const placesByCity: Record<string, PlaceInput[]> = {};
for (const p of placeSeeds.flatMap((s) => s.places)) (placesByCity[p.city] ??= []).push(seedToPlaceInput(p));
const facts = new Map<string, CityFacts>(
  READY_MADE_CITIES.map((id) => [id, { id, name: id, tier: "deep", verifiedPlaces: 0, transitNote: null, hubStation: hubFor(id, graph) }]),
);

/** One planning call as the ready-made start makes it: a fresh travel
 *  function and train table for the call. */
const planOnce = (tripId: string) => {
  const trip = readyMadeTrips.find((t) => t.id === tripId)!;
  return planTrip({
    days: readyMadeToPlan(trip, "2027-05-12").days,
    traveller: { pace: "standard", interestTags: [], energy: 0.5, crowdTolerance: 0.6, discovery: 0.5, excludes: [], mobility: [] },
    budgetByCity: {},
    placesByCity,
    travel: travelFromGraph(graph),
    trainMinutes: cityTrainMinutes(graph, facts),
  });
};

describe.skipIf(!process.env.BENTO_BENCH)("planning benchmark", () => {
  it("plans the 14-day trip and reports time and route searches", () => {
    planOnce("all-nine-14"); // warm up
    const runs = 5;
    const times: number[] = [];
    let route = 0, placeRoute = 0, routeMs = 0;
    for (let i = 0; i < runs; i++) {
      Object.assign(counts, { route: 0, placeRoute: 0, routeMs: 0 });
      const t = performance.now();
      const plan = planOnce("all-nine-14");
      times.push(performance.now() - t);
      expect(plan.days).toHaveLength(14);
      ({ route, placeRoute, routeMs } = counts);
    }
    times.sort((a, b) => a - b);
    console.log(JSON.stringify({ trip: "all-nine-14", runs, medianMs: +times[runs >> 1].toFixed(1), minMs: +times[0].toFixed(1), route, placeRoute, routeMsLastRun: +routeMs.toFixed(1) }));
  }, 120_000);
});
