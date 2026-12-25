/** Time or money on a travel day: the traveller picks the fastest way or
 *  the much cheaper one, and everything that reads the journey follows. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/copy";
import { MemoryStore } from "@/lib/bento-man/store.memory";
import { OutcomeUnknownError, StaleDayError, type ItemRow } from "@/lib/bento-man/store";
import { tripMoves, tripTravelDays } from "@/lib/bento-man/trip-view";
import { replanDay } from "@/lib/bento-man/tools";
import { rideRetime, withRide } from "@/lib/trips/ride-choice";
import { tripRides } from "@/lib/trips/trip-rides";
import { buildGraph } from "@/lib/transit/graph";
import { edges, stations } from "@/lib/transit/seed";
import { allPlaces } from "@/lib/places/seed";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";

const mocks = vi.hoisted(() => ({ store: null as unknown, user: { id: "u1" } as { id: string } | null }));
vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw new Error(`redirect:${path}`); } }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: mocks.user } }) } }),
}));
vi.mock("@/lib/bento-man/store.supabase", () => ({
  SupabaseStore: function SupabaseStore() { return mocks.store; },
}));

import { chooseRide, retimeForRide } from "./ride-actions";
import { daySeen } from "@/lib/trips/day-seen";

const TRIP = "11111111-1111-4111-8111-111111111111";
// Kyoto 20–21 Nov, Himeji 22–23 Nov. The Shinkansen takes 50 minutes, the
// Special Rapid 93; the move allows an hour besides, from 09:00.
const MOVE_DAY = "2026-11-22";
const FAST = 9 * 60 + 60 + 50;
const CHEAP = 9 * 60 + 60 + 93;

const row = (placeId: string, i: number, over: Partial<ItemRow> = {}): ItemRow =>
  ({ placeId, name: placeId, sortOrder: i, startMin: null, durationMin: 60, locked: false, reason: null, reasonTerms: [], arriveMode: null, arriveMinutes: null, arriveDetail: null, ...over });

function trip(items: ItemRow[] = [row("hmj-kokoen", 0, { startMin: FAST }), row("hmj-castle", 1, { startMin: 780 })]): MemoryStore {
  return new MemoryStore({
    trip: { startDate: "2026-11-20", endDate: "2026-11-24" },
    cities: [{ cityId: "kyoto-city", nights: 2 }, { cityId: "himeji", nights: 2 }],
    days: [{ date: MOVE_DAY, cityId: "himeji", items }],
  });
}

async function choose(store: MemoryStore, way: string, over: Record<string, string> = {}): Promise<URL> {
  mocks.store = store;
  const form = new FormData();
  for (const [k, v] of Object.entries({ tripId: TRIP, date: MOVE_DAY, from: "kyoto-city", to: "himeji", way, ...over })) form.set(k, v);
  const thrown = await chooseRide(form).then(() => "", (e: Error) => e.message);
  expect(thrown).toMatch(/^redirect:/);
  return new URL(thrown.replace(/^redirect:/, ""), "https://bento.test");
}
/** Presses the re-time button as the page shows it: the start it names, on the day it shows. */
async function retime(store: MemoryStore, over: Record<string, string> = {}): Promise<URL> {
  mocks.store = store;
  const state = await store.state();
  const day = state.days.find((d) => d.date === MOVE_DAY)!;
  const plan = await rideRetime(store, state, MOVE_DAY);
  const form = new FormData();
  for (const [k, v] of Object.entries({ tripId: TRIP, date: MOVE_DAY, seen: daySeen(day), start: String(plan?.startMin ?? ""), ...over })) form.set(k, v);
  const thrown = await retimeForRide(form).then(() => "", (e: Error) => e.message);
  expect(thrown).toMatch(/^redirect:/);
  return new URL(thrown.replace(/^redirect:/, ""), "https://bento.test");
}
const starts = async (s: MemoryStore) => (await s.state()).days.find((d) => d.date === MOVE_DAY)!.items.map((i) => i.startMin);

beforeEach(() => { mocks.store = null; mocks.user = { id: "u1" }; });

describe("choosing the cheaper way", () => {
  it("saves the pick and leaves every time as it was", async () => {
    const store = trip();
    const before = await starts(store);
    const to = await choose(store, "cheaper");
    expect(to.searchParams.get("error")).toBeNull();
    expect([to.searchParams.get("note"), to.searchParams.get("ride")]).toEqual(["ride-changed", "kyoto-city>himeji"]);
    expect((await store.state()).trip.ridePicks).toEqual(["kyoto-city>himeji=cheaper"]);
    expect(await starts(store)).toEqual(before);
  });

  it("back and forth never loses a start the traveller chose", async () => {
    const store = trip([row("hmj-castle", 0, { startMin: 675 })]);
    for (const way of ["cheaper", "fastest", "cheaper", "fastest"]) await choose(store, way);
    expect(await starts(store)).toEqual([675]);
    expect((await store.state()).trip.ridePicks).toEqual(["kyoto-city>himeji=fastest"]);
  });

  it("is followed by the travel card, the day's move, a re-plan and the fares", async () => {
    const store = trip();
    await choose(store, "cheaper");
    const state = await store.state();
    expect((await tripTravelDays(store, state)).get(MOVE_DAY)![0]).toMatchObject({ minutes: 93, fareJpy: 2210, choice: { picked: "cheaper" } });
    expect((await tripMoves(store, state)).get(MOVE_DAY)!.trainMin).toBe(93);
    expect((await tripRides(store, state)).rides.filter((r) => r.date === MOVE_DAY)[0]).toMatchObject({ line: "JR Kobe Line · Special Rapid", fareJpy: 2210 });
    const r = await replanDay(store, MOVE_DAY, []);
    if ("error" in r) throw new Error(r.error);
    expect(r.diff.after[0].startMin).toBeGreaterThanOrEqual(CHEAP);
  });

  it("is for the move only: a day trip to the same city goes as Bento suggests", async () => {
    const store = new MemoryStore({
      trip: { startDate: "2026-11-20", endDate: "2026-11-24", ridePicks: ["kyoto-city>himeji=cheaper"] },
      cities: [{ cityId: "kyoto-city", nights: 2 }, { cityId: "himeji", nights: 2 }],
      days: [{ date: "2026-11-21", cityId: "himeji", items: [row("hmj-castle", 0, { startMin: 600 })] }],
    });
    const state = await store.state();
    const moves = await tripMoves(store, state);
    expect([moves.get("2026-11-21")!.trainMin, moves.get(MOVE_DAY)!.trainMin]).toEqual([50, 93]);
    const lines = (await tripRides(store, state)).rides.filter((r) => r.date === "2026-11-21").map((r) => r.line);
    expect(lines[0]).not.toMatch(/Special Rapid/);
  });

  it("works with nothing planned that day yet", async () => {
    const store = new MemoryStore({ trip: { startDate: "2026-11-20", endDate: "2026-11-24" }, cities: [{ cityId: "kyoto-city", nights: 2 }, { cityId: "himeji", nights: 2 }] });
    expect((await choose(store, "cheaper")).searchParams.get("note")).toBe("ride-changed");
    const state = await store.state();
    expect(state.trip.ridePicks).toEqual(["kyoto-city>himeji=cheaper"]);
    expect(state.days).toEqual([]);
  });

  it("saves the way Bento goes anyway as the traveller's own pick, once", async () => {
    const store = trip();
    expect((await choose(store, "fastest")).searchParams.get("note")).toBe("ride-changed");
    expect((await store.state()).trip.ridePicks).toEqual(["kyoto-city>himeji=fastest"]);
    const write = vi.spyOn(store, "chooseRide");
    const to = await choose(store, "fastest");
    expect([to.searchParams.get("note"), to.searchParams.get("error")]).toEqual([null, null]);
    expect(write).not.toHaveBeenCalled();
  });
});

describe("re-timing the day for the picked train", () => {
  it("uses the hours a place has on that date (0046)", async () => {
    const store = trip([row("hmj-castle", 0, { startMin: 540 })]);
    await choose(store, "cheaper");
    const usual = (await rideRetime(store, await store.state(), MOVE_DAY))!.rows[0].startMin!;
    const places = await store.places("himeji");
    const on = (date: string) => vi.spyOn(store, "places").mockResolvedValue(places.map((p) => (p.id === "hmj-castle" ? { ...p, datedHours: [{ date, opens: "14:00", closes: "17:00" }] } : p)));
    on(MOVE_DAY);
    expect((await rideRetime(store, await store.state(), MOVE_DAY))!.rows[0].startMin).toBe(14 * 60);
    on("2027-01-01");
    expect((await rideRetime(store, await store.state(), MOVE_DAY))!.rows[0].startMin).toBe(usual);
    expect(usual).toBeLessThan(14 * 60);
  });

  it("starts the day once they can be there, with lunch first as the planner has it", async () => {
    const store = trip();
    await choose(store, "cheaper");
    const to = await retime(store);
    expect([to.searchParams.get("note"), to.searchParams.get("error")]).toEqual(["ride-retimed", null]);
    const [first, second] = await starts(store);
    expect(first).toBe(CHEAP + 60);
    expect(second).toBeGreaterThan(first! + 60);
  });

  it("starts right at the arrival when lunch isn't due, and goes back with the faster train", async () => {
    const store = trip();
    await store.savePreferences({ crowdTolerance: 0.2 }); // up early: out at 07:00
    const day = (await store.state()).days[0];
    await store.saveDay({ ...day, items: day.items.map((it, i) => ({ ...it, startMin: FAST - 120 + i * 130 })) });
    await choose(store, "cheaper");
    await retime(store);
    expect((await starts(store))[0]).toBe(CHEAP - 120);
    await choose(store, "fastest");
    await retime(store);
    // There at 08:50; the garden opens at 09:00.
    expect((await starts(store))[0]).toBe(9 * 60);
  });

  it("keeps a pin's time, and says which pins the day then misses", async () => {
    const store = trip([row("hmj-kokoen", 0, { startMin: FAST }), row("hmj-castle", 1, { startMin: 13 * 60, locked: true })]);
    await choose(store, "cheaper");
    const before = await rideRetime(store, await store.state(), MOVE_DAY);
    expect(before!.late).toEqual([{ name: "hmj-castle", pinned: 780, reached: expect.any(Number), lunch: true }]);
    expect(before!.late[0].reached).toBeGreaterThan(780);
    await retime(store);
    expect((await starts(store))[1]).toBe(13 * 60);
    // Still said once the day is re-timed, when there is nothing left to change.
    const after = await rideRetime(store, await store.state(), MOVE_DAY);
    expect([after!.changes, after!.late.length]).toEqual([false, 1]);
  });

  it("doesn't count lunch against a pin it comes after", async () => {
    const store = trip([row("hmj-castle", 0, { startMin: 600, locked: true })]);
    await store.savePreferences({ crowdTolerance: 0.2 }); // there at 09:33 by the cheaper way
    await choose(store, "cheaper");
    expect((await rideRetime(store, await store.state(), MOVE_DAY))!.late).toEqual([]);
    const day = (await store.state()).days[0];
    await store.saveDay({ ...day, items: [{ ...day.items[0], startMin: 560 }] });
    expect((await rideRetime(store, await store.state(), MOVE_DAY))!.late).toMatchObject([{ lunch: false }]);
  });

  it("names the real start, not the time of a first pin it can't make", async () => {
    const store = trip([row("hmj-castle", 0, { startMin: 11 * 60, locked: true }), row("hmj-kokoen", 1, { startMin: 750 })]);
    await choose(store, "cheaper");
    const plan = await rideRetime(store, await store.state(), MOVE_DAY);
    expect(plan!.startMin).toBeGreaterThanOrEqual(CHEAP);
    expect(plan!.rows[0].startMin).toBe(11 * 60);
  });

  it("has nothing to work out without a move, stops or a city", async () => {
    const store = trip([]);
    const state = await store.state();
    expect(await rideRetime(store, state, MOVE_DAY)).toBeNull();
    expect(await rideRetime(store, state, "2026-11-21")).toBeNull();
  });

  it("writes nothing on a day, or for a train, other than the page showed", async () => {
    const store = trip();
    await choose(store, "cheaper");
    const before = await starts(store);
    for (const over of [{ seen: "other" }, { start: "600" }] as Record<string, string>[]) {
      expect((await retime(store, over)).searchParams.get("error")).toBe(copy.day.editChanged);
      expect(await starts(store)).toEqual(before);
    }
    vi.spyOn(store, "saveDay").mockRejectedValueOnce(new StaleDayError("x"));
    expect((await retime(store)).searchParams.get("error")).toBe(copy.day.editChanged);
    vi.spyOn(store, "saveDay").mockRejectedValueOnce(new OutcomeUnknownError("may have saved"));
    expect((await retime(store)).searchParams.get("error")).toBe("may have saved");
  });

  it("checks the write against the day it read", async () => {
    const store = trip();
    await choose(store, "cheaper");
    const save = vi.spyOn(store, "saveDay");
    await retime(store);
    expect(save.mock.calls[0][1]).toMatchObject({ wasCity: "himeji", base: [{}, {}] });
  });
});

describe("the picks a trip keeps", () => {
  it("holds one for each journey, the last one made", () => {
    const one = withRide([], "a", "b", "cheaper");
    expect(withRide(withRide(one, "b", "a", "cheaper"), "a", "b", "fastest")).toEqual(["b>a=cheaper", "a>b=fastest"]);
  });

  it("lets the oldest go past the database's sixty, so a pick never fails for old ones", () => {
    const full = Array.from({ length: 60 }, (_, i) => `a${i}>b=cheaper`);
    const next = withRide(full, "x", "y", "fastest");
    expect([next.length, next[0], next.at(-1)]).toEqual([60, "a1>b=cheaper", "x>y=fastest"]);
  });
});

describe("what it refuses", () => {
  it("a journey that day doesn't have, or that has no cheaper way", async () => {
    for (const over of [{ from: "himeji", to: "kyoto-city" }, { date: "2026-11-21" }, { from: "kyoto-city", to: "osaka-city" }] as Record<string, string>[]) {
      const store = trip();
      const to = await choose(store, "cheaper", over);
      expect(to.searchParams.get("error")).toBe(copy.trip.travelDay.choice.gone);
      expect((await store.state()).trip.ridePicks ?? []).toEqual([]);
    }
  });

  it("a malformed form, or nobody signed in", async () => {
    const store = trip();
    expect((await choose(store, "slowest")).pathname).toBe("/trips");
    mocks.user = null;
    expect((await choose(store, "cheaper")).pathname).toBe("/sign-in");
    expect((await store.state()).trip.ridePicks ?? []).toEqual([]);
  });

  it("says so, and claims nothing, when the plan moved or the write timed out", async () => {
    const store = trip();
    vi.spyOn(store, "chooseRide").mockRejectedValueOnce(new StaleDayError("x"));
    expect((await choose(store, "cheaper")).searchParams.get("error")).toBe(copy.trip.travelDay.choice.changed);
    vi.spyOn(store, "chooseRide").mockRejectedValueOnce(new OutcomeUnknownError("may have saved"));
    expect((await choose(store, "cheaper")).searchParams.get("error")).toBe("may have saved");
  });
});

describe("the write (0044)", () => {
  it("writes nothing when the picks changed since they were read", async () => {
    const store = trip();
    await expect(store.chooseRide(["kyoto-city>himeji=cheaper"], ["a>b=cheaper"])).rejects.toBeInstanceOf(StaleDayError);
    expect((await store.state()).trip.ridePicks ?? []).toEqual([]);
  });
});

describe("choosing to go without flying", () => {
  const whole = buildGraph(stations, edges);
  /** Two nights each, moving on MOVE_DAY; the memory store knows only the corridor. */
  function far(from: string, to: string, items: ItemRow[]): MemoryStore {
    const store = new MemoryStore({
      trip: { startDate: "2026-11-20", endDate: "2026-11-24" },
      cities: [{ cityId: from, nights: 2 }, { cityId: to, nights: 2 }],
      days: [{ date: MOVE_DAY, cityId: to, items }],
    });
    store.graph = async () => whole;
    store.places = async (cityId) => allPlaces.filter((p) => p.city === cityId).map((p) => seedToPlaceInput(p, { tier: "deep", status: "verified" }));
    return store;
  }
  const [one, two] = allPlaces.filter((p) => p.city === "sapporo").map((p) => p.id);
  const sapporo = (from = "tokyo-city") => far(from, "sapporo", [row(one, 0, { startMin: 14 * 60 }), row(two, 1, { startMin: 16 * 60 })]);
  const go = (from: string) => ({ from, to: "sapporo" });
  const legOf = async (s: MemoryStore) => (await tripTravelDays(s, await s.state())).get(MOVE_DAY)![0];

  it("moves the card, the day's travel and the passes together, and back", async () => {
    const store = sapporo();
    const flying = await legOf(store);
    expect(flying).toMatchObject({ flies: true, choice: { kind: "flight", picked: "flight" } });
    expect((await choose(store, "ground", go("tokyo-city"))).searchParams.get("note")).toBe("ride-changed");
    const ground = await legOf(store);
    expect(ground.flies).toBeUndefined();
    expect(ground.minutes).toBeGreaterThan(flying.minutes! + 120);
    expect((await tripMoves(store, await store.state())).get(MOVE_DAY)!.trainMin).toBe(ground.minutes);
    const operators = async () => (await tripRides(store, await store.state())).rides.map((r) => r.operator);
    expect(await operators()).not.toContain("air");
    await choose(store, "flight", go("tokyo-city"));
    expect((await store.state()).trip.ridePicks).toEqual(["tokyo-city>sapporo=flight"]);
    expect(await legOf(store)).toMatchObject({ minutes: flying.minutes, flies: true });
    expect(await operators()).toContain("air");
  });

  it("refuses a way that isn't one of this journey's, from a page opened before", async () => {
    const store = sapporo();
    for (const way of ["cheaper", "fastest"]) expect((await choose(store, way, go("tokyo-city"))).searchParams.get("error")).toBe(copy.trip.travelDay.choice.gone);
    expect((await store.state()).trip.ridePicks ?? []).toEqual([]);
    const train = trip();
    for (const way of ["flight", "ground"]) expect((await choose(train, way)).searchParams.get("error")).toBe(copy.trip.travelDay.choice.gone);
  });

  it("never saves a time past midnight", async () => {
    const store = sapporo("kagoshima-city");
    await choose(store, "ground", go("kagoshima-city"));
    const plan = await rideRetime(store, await store.state(), MOVE_DAY);
    expect(plan).toMatchObject({ pastMidnight: true });
    expect((await retime(store)).searchParams.get("error")).toBe(copy.day.editChanged);
    expect(await starts(store)).toEqual([14 * 60, 16 * 60]);
  });
});
