/** A saved day trip's rides there and back, for its cards on the trip page. */
import { describe, expect, it } from "vitest";
import { MemoryStore } from "../store.memory";
import type { ItemRow } from "../store";
import { dayTripRides, tripMoves, tripTravelDays } from "../trip-view";
import { ridePick } from "@/lib/engine/cheaper";
import { tripRides } from "@/lib/trips/trip-rides";
import { buildGraph } from "@/lib/transit/graph";
import { edges, stations } from "@/lib/transit/seed";

/** The whole country's trains, with the cities the main route lacks. */
const wider = {
  cities: [{ id: "matsumoto", name: "Matsumoto", tier: "deep" as const }, { id: "kamikochi", name: "Kamikochi", tier: "deep" as const }],
  graph: buildGraph(stations, edges), places: {},
};

const item = (patch: Partial<ItemRow> = {}): ItemRow => ({
  placeId: "stop", name: "Stop", sortOrder: 0, startMin: 660,
  durationMin: 60, locked: false, reason: null, reasonTerms: [],
  arriveMode: null, arriveMinutes: null, arriveDetail: null, ...patch,
});
const trip = (cities: { cityId: string; nights: number }[], date: string, cityId: string, more: { ridePicks?: string[]; start?: string; end?: string } = {}) =>
  new MemoryStore({
    wider,
    trip: { startDate: more.start ?? "2027-06-08", endDate: more.end ?? "2027-06-12", ...(more.ridePicks ? { ridePicks: more.ridePicks } : {}) },
    cities, days: [{ date, cityId, items: [item()] }],
  });
const DAY = "2027-06-10";
const ridesOf = async (store: MemoryStore, date = DAY) => dayTripRides(store, await store.state(), date);

describe("dayTripRides", () => {
  it("has the ride there and the ride back, timed as the planner times them", async () => {
    const store = trip([{ cityId: "kyoto-city", nights: 4 }], "2027-06-10", "nara-city");
    const state = await store.state();
    const { there, back } = (await dayTripRides(store, state, DAY))!;
    expect([there, back].map((l) => `${l.fromCityId}>${l.toCityId}`)).toEqual(["kyoto-city>nara-city", "nara-city>kyoto-city"]);
    const move = (await tripMoves(store, state)).get("2027-06-10")!;
    expect(move.dayTrip).toBe(true);
    expect(there.minutes! + back.minutes!).toBe(move.minutes);
  });

  it("carries each ride's notes: a bus to book both ways, with no lift", async () => {
    const { there, back } = (await ridesOf(trip([{ cityId: "matsumoto", nights: 4 }], "2027-06-10", "kamikochi")))!;
    for (const leg of [there, back]) {
      expect(leg.lines.join(" ")).toMatch(/[Bb]ook/);
      expect(leg.lines.join(" ")).toContain("no lift");
    }
  });

  it("offers no choice, and goes as Bento suggests whatever the trip's moves picked", async () => {
    const cities = [{ cityId: "tokyo-city", nights: 4 }];
    const plain = (await ridesOf(trip(cities, "2027-06-10", "matsumoto")))!;
    const picked = (await ridesOf(trip(cities, "2027-06-10", "matsumoto", { ridePicks: [ridePick("tokyo-city", "matsumoto", "cheaper")] })))!;
    expect(picked).toEqual(plain);
    expect(plain.there.choice).toBeUndefined();
    expect(plain.back.choice).toBeUndefined();
  });

  it("is the same journey the passes card counts", async () => {
    const store = trip([{ cityId: "kyoto-city", nights: 4 }], "2027-06-10", "nara-city");
    const state = await store.state();
    const { there, back } = (await dayTripRides(store, state, DAY))!;
    const counted = (await tripRides(store, state)).rides.filter((r) => r.date === "2027-06-10").map((r) => r.line);
    expect(counted).toEqual([...there.rides!, ...back.rides!].map((r) => r.line));
  });

  it("has none for a day in the city they sleep in, or a day of a move, which has its own card", async () => {
    expect(await ridesOf(trip([{ cityId: "kyoto-city", nights: 4 }], "2027-06-10", "kyoto-city"))).toBeNull();
    const moving = trip([{ cityId: "kyoto-city", nights: 2 }, { cityId: "hiroshima-city", nights: 2 }], "2027-06-10", "himeji");
    const state = await moving.state();
    expect(await dayTripRides(moving, state, DAY)).toBeNull();
    expect((await tripTravelDays(moving, state)).get("2027-06-10")).toHaveLength(2);
  });

  it("has none on a day the way in is shut: the day says that instead", async () => {
    const winter = trip([{ cityId: "matsumoto", nights: 4 }], "2027-01-20", "kamikochi", { start: "2027-01-18", end: "2027-01-22" });
    expect(await ridesOf(winter, "2027-01-20")).toBeNull();
  });

  it("works out only the day asked for: the page shows one", async () => {
    const store = trip([{ cityId: "kyoto-city", nights: 4 }], "2027-06-10", "nara-city");
    const state = await store.state();
    let reads = 0;
    const counted = { cities: () => store.cities(), graph: () => { reads++; return store.graph(); } };
    expect(await dayTripRides(counted, state, "2027-06-09")).toBeNull();
    expect(await dayTripRides(counted, state, null)).toBeNull();
    expect(reads).toBe(0);
    expect(await dayTripRides(counted, state, DAY)).not.toBeNull();
  });
});
