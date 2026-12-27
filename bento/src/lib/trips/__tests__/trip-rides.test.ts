/** A saved trip's rides for the rail-pass check, and each day's money:
 *  collected from the computations the trip page already shows. */
import { describe, expect, it } from "vitest";
import { MemoryStore } from "@/lib/bento-man/store.memory";
import type { ItemRow, TripStore } from "@/lib/bento-man/store";
import { customStopKey } from "@/lib/bento-man/custom-stop";
import { buildGraph } from "@/lib/transit/graph";
import { edges, stations } from "@/lib/transit/seed";
import { copy } from "@/copy";
import { allPlaces } from "@/lib/places/seed";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { tripRides } from "../trip-rides";

const item = (placeId: string, sortOrder: number, patch: Partial<ItemRow> = {}): ItemRow => ({
  placeId, name: placeId, sortOrder, startMin: null, durationMin: null, locked: false,
  reason: null, reasonTerms: [], arriveMode: null, arriveMinutes: null, arriveDetail: null, ...patch,
});

/** The memory store, with the whole country's trains (its own graph has
 *  only Kansai and the Sanyo line) and, optionally, places changed. */
function withStore(store: MemoryStore, opts: { wholeGraph?: boolean; costs?: Record<string, number | null> } = {}): Pick<TripStore, "cities" | "graph" | "places"> {
  const whole = buildGraph(stations, edges);
  return {
    cities: () => store.cities(),
    graph: async () => (opts.wholeGraph ? whole : store.graph()),
    places: async (cityId) => (await store.places(cityId)).map((p) => (opts.costs && p.id in opts.costs ? { ...p, costJpy: opts.costs[p.id] } : p)),
  };
}

describe("tripRides", () => {
  it("dates a travel day's Nozomi ride: Tokyo to Kyoto", async () => {
    const mem = new MemoryStore({ trip: { startDate: "2026-11-20", endDate: "2026-11-24" }, cities: [{ cityId: "tokyo-city", nights: 2 }, { cityId: "kyoto-city", nights: 2 }] });
    const out = await tripRides(withStore(mem, { wholeGraph: true }), await mem.state());
    expect(out.rides).toHaveLength(1);
    expect(out.rides[0]).toMatchObject({ date: "2026-11-22", fromStationId: "tokyo", toStationId: "kyoto", operator: "jr-central" });
    expect(out.rides[0].line).toContain("Nozomi");
    expect(out.uncertain).toEqual([]);
  });

  it("counts a day trip's trains there and back, on that date: Nara from a Kyoto stay", async () => {
    const mem = new MemoryStore({
      trip: { startDate: "2026-11-20", endDate: "2026-11-23" },
      cities: [{ cityId: "kyoto-city", nights: 3 }],
      days: [{ date: "2026-11-21", cityId: "nara-city", items: [] }],
    });
    const out = await tripRides(withStore(mem), await mem.state());
    const hubs = out.rides.map((r) => [r.date, r.fromStationId, r.toStationId]);
    expect(hubs[0]).toEqual(["2026-11-21", "kyoto", expect.stringMatching(/nara/)]);
    expect(hubs[hubs.length - 1]).toEqual(["2026-11-21", expect.stringMatching(/nara/), "kyoto"]);
    // There and back are two journeys, never one fare run.
    expect(new Set(out.rides.map((r) => r.journey)).size).toBe(2);
    // Intercity trains are not the day's local fares.
    expect(out.days).toEqual([{ date: "2026-11-21", entriesJpy: 0, entriesUnknown: 0, localFaresJpy: 0, localFareKind: "exact" }]);
  });

  it("dates a JR ride between two saved stops and counts its fare as the day's local fare", async () => {
    const mem = new MemoryStore({
      trip: { startDate: "2026-11-20", endDate: "2026-11-22" },
      cities: [{ cityId: "kyoto-city", nights: 2 }],
      days: [{ date: "2026-11-21", cityId: "kyoto-city", items: [item("kyt-fushimi-inari", 0), item("kyt-kyoto-tower", 1)] }],
    });
    const out = await tripRides(withStore(mem), await mem.state());
    expect(out.rides).toHaveLength(1);
    expect(out.rides[0]).toMatchObject({ date: "2026-11-21", operator: "jr-west", fromStationId: "inari", toStationId: "kyoto" });
    const day = out.days.find((d) => d.date === "2026-11-21")!;
    expect(day.localFaresJpy).toBe(out.rides[0].fareJpy);
    expect(day.localFaresJpy).toBeGreaterThan(0);
    expect(day.localFareKind).toBe("estimate"); // a band fare
    expect(out.uncertain).toEqual([]);
  });

  it("doesn't charge a local bus that has gone: that hop is a taxi, with no fare Bento knows", async () => {
    const day = async (start: number) => {
      const mem = new MemoryStore({
        trip: { startDate: "2027-01-20", endDate: "2027-01-22" }, cities: [{ cityId: "yudanaka", nights: 2 }],
        days: [{ date: "2027-01-21", cityId: "yudanaka", items: [item("yud-shibu-street", 0, { startMin: start, durationMin: 40 }), item("yud-kaede-no-yu", 1)] }],
      });
      const places = allPlaces.filter((x) => x.city === "yudanaka").map((x) => seedToPlaceInput(x, { tier: "deep", status: "verified" }));
      const out = await tripRides({ ...withStore(mem, { wholeGraph: true }), places: async () => places }, await mem.state());
      const d = out.days.find((x) => x.date === "2027-01-21")!;
      return [d.localFaresJpy, d.localFareKind];
    };
    // The last bus from Shibu is the 19:05.
    expect(await day(17 * 60)).toEqual([250, "exact"]);
    expect(await day(19 * 60)).toEqual([0, "estimate"]);
  });

  it("names a custom stop's travel as uncertain and marks the day's fares an estimate", async () => {
    const custom = customStopKey("Grandma's cafe")!;
    const mem = new MemoryStore({
      trip: { startDate: "2026-11-20", endDate: "2026-11-22" },
      cities: [{ cityId: "kyoto-city", nights: 2 }],
      days: [{ date: "2026-11-21", cityId: "kyoto-city", items: [item("kyt-toji", 0), item(custom, 1, { name: "Grandma's cafe", customName: "Grandma's cafe" }), item("kyt-nishi-honganji", 2)] }],
    });
    const out = await tripRides(withStore(mem), await mem.state());
    expect(out.uncertain).toEqual([copy.plan.passes.unknownStop("Grandma's cafe")]);
    const day = out.days.find((d) => d.date === "2026-11-21")!;
    expect(day.localFareKind).toBe("estimate");
    // Nothing is guessed for it: no cost on record.
    expect(day.entriesUnknown).toBe(1);
  });

  it("names a hop between stops Bento can't route, by stop name, instead of dropping it", async () => {
    const mem = new MemoryStore({
      trip: { startDate: "2026-11-20", endDate: "2026-11-22" },
      cities: [{ cityId: "kyoto-city", nights: 2 }],
      // Kurama and Kibune has no station in Bento's data, and is far from Kinkaku-ji.
      days: [{ date: "2026-11-21", cityId: "kyoto-city", items: [item("kyt-kinkakuji", 0, { name: "Kinkaku-ji" }), item("kyt-kurama-kibune", 1, { name: "Kurama and Kibune" })] }],
    });
    const out = await tripRides(withStore(mem), await mem.state());
    expect(out.uncertain).toEqual([copy.plan.passes.noTravel("Kinkaku-ji", "Kurama and Kibune")]);
    expect(out.days[0].localFareKind).toBe("estimate");
  });

  it("names a lone stop with no station, so a day with no rides isn't read as no train travel", async () => {
    const mem = new MemoryStore({
      trip: { startDate: "2026-11-20", endDate: "2026-11-22" },
      cities: [{ cityId: "kyoto-city", nights: 2 }],
      // Kurama and Kibune has no station in Bento's data, and no neighbour to fail a hop with.
      days: [{ date: "2026-11-21", cityId: "kyoto-city", items: [item("kyt-kurama-kibune", 0, { name: "Kurama and Kibune" })] }],
    });
    const out = await tripRides(withStore(mem), await mem.state());
    expect(out.rides).toEqual([]);
    expect(out.uncertain).toEqual([copy.plan.passes.noStation("Kurama and Kibune")]);
    expect(out.days[0]).toMatchObject({ localFaresJpy: 0, localFareKind: "estimate" });
  });

  it("adds up a day's entry fees and counts the stops with no cost on record", async () => {
    const mem = new MemoryStore({
      trip: { startDate: "2026-11-20", endDate: "2026-11-22" },
      cities: [{ cityId: "kyoto-city", nights: 2 }],
      days: [{ date: "2026-11-21", cityId: "kyoto-city", items: [item("kyt-kiyomizu", 0), item("kyt-okochi-sanso", 1), item("kyt-kodaiji", 2)] }],
    });
    const out = await tripRides(withStore(mem, { costs: { "kyt-kiyomizu": 500, "kyt-okochi-sanso": 1000, "kyt-kodaiji": null } }), await mem.state());
    expect(out.days[0]).toMatchObject({ date: "2026-11-21", entriesJpy: 1500, entriesUnknown: 1 });
  });

  it("names a move between cities with no train in Bento's data", async () => {
    // Takayama is in the catalogue but not in the train data.
    const mem = new MemoryStore({ trip: { startDate: "2026-11-20", endDate: "2026-11-24" }, cities: [{ cityId: "kyoto-city", nights: 2 }, { cityId: "takayama", nights: 2 }] });
    const out = await tripRides(withStore(mem), await mem.state());
    expect(out.rides).toEqual([]);
    expect(out.uncertain).toEqual([copy.plan.route.noLeg("Kyoto", "Takayama")]);
  });

  it("names a day trip Bento can't route, there and back, instead of dropping it: Takayama from a Kyoto stay", async () => {
    const mem = new MemoryStore({
      trip: { startDate: "2026-11-20", endDate: "2026-11-23" },
      cities: [{ cityId: "kyoto-city", nights: 3 }],
      days: [{ date: "2026-11-21", cityId: "takayama", items: [] }],
    });
    const out = await tripRides(withStore(mem), await mem.state());
    expect(out.rides).toEqual([]);
    expect(out.uncertain).toEqual([copy.plan.passes.noTravel("Kyoto", "Takayama"), copy.plan.passes.noTravel("Takayama", "Kyoto")]);
  });

  it("keeps a day trip's ride out when only the way back can't be routed, and names the way back", async () => {
    const mem = new MemoryStore({
      trip: { startDate: "2026-11-20", endDate: "2026-11-23" },
      cities: [{ cityId: "kyoto-city", nights: 3 }],
      days: [{ date: "2026-11-21", cityId: "nara-city", items: [] }],
    });
    // No train or walk leaves any Nara station: there is a way there, none back.
    const base = withStore(mem);
    const store: Pick<TripStore, "cities" | "graph" | "places"> = {
      ...base,
      graph: async () => {
        const g = await base.graph();
        return { ...g, out: new Map([...g.out].filter(([from]) => !/nara/.test(from))) };
      },
    };
    const out = await tripRides(store, await mem.state());
    expect(out.rides.length).toBeGreaterThan(0);
    expect(out.rides[0]).toMatchObject({ date: "2026-11-21", fromStationId: "kyoto" });
    expect(out.rides[out.rides.length - 1].toStationId).toMatch(/nara/);
    expect(out.uncertain).toEqual([copy.plan.passes.noTravel("Nara", "Kyoto")]);
  });
});
