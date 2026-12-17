/** Time or money on a travel day: the traveller picks the fastest way or
 *  the much cheaper one, and everything that reads the journey follows. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/copy";
import { MemoryStore } from "@/lib/bento-man/store.memory";
import { OutcomeUnknownError, StaleDayError, type ItemRow } from "@/lib/bento-man/store";
import { tripMoves, tripTravelDays } from "@/lib/bento-man/trip-view";
import { replanDay } from "@/lib/bento-man/tools";
import { withRide } from "@/lib/trips/ride-choice";
import { tripRides } from "@/lib/trips/trip-rides";

const mocks = vi.hoisted(() => ({ store: null as unknown, user: { id: "u1" } as { id: string } | null }));
vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw new Error(`redirect:${path}`); } }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: mocks.user } }) } }),
}));
vi.mock("@/lib/bento-man/store.supabase", () => ({
  SupabaseStore: function SupabaseStore() { return mocks.store; },
}));

import { chooseRide } from "./ride-actions";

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
const starts = async (s: MemoryStore) => (await s.state()).days.find((d) => d.date === MOVE_DAY)!.items.map((i) => i.startMin);

beforeEach(() => { mocks.store = null; mocks.user = { id: "u1" }; });

describe("choosing the cheaper way", () => {
  it("saves the pick and starts the day once they can be there", async () => {
    const store = trip();
    const to = await choose(store, "cheaper");
    expect(to.searchParams.get("error")).toBeNull();
    expect(to.searchParams.get("note")).toBe("ride-moved");
    expect((await store.state()).trip.ridePicks).toEqual(["kyoto-city>himeji=cheaper"]);
    // There at 11:33: lunch first, as the planner has it, then the garden.
    const [first, second] = await starts(store);
    expect(first).toBe(CHEAP + 60);
    expect(second).toBeGreaterThan(first! + 60);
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

  it("goes back to where it was with the fastest way", async () => {
    const store = trip();
    const before = await starts(store);
    await choose(store, "cheaper");
    await choose(store, "fastest");
    expect((await store.state()).trip.ridePicks).toEqual(["kyoto-city>himeji=fastest"]);
    expect((await starts(store))[0]).toBe(before[0]);
  });

  it("starts right at the arrival when lunch isn't due", async () => {
    const store = trip();
    await store.savePreferences({ crowdTolerance: 0.2 }); // up early: out at 07:00
    const day = (await store.state()).days[0];
    await store.saveDay({ ...day, items: day.items.map((it, i) => ({ ...it, startMin: FAST - 120 + i * 130 })) });
    await choose(store, "cheaper");
    expect((await starts(store))[0]).toBe(CHEAP - 120);
  });

  it("leaves a later start the traveller chose where it is", async () => {
    const store = trip([row("hmj-castle", 0, { startMin: 14 * 60 })]);
    await choose(store, "cheaper");
    expect(await starts(store)).toEqual([14 * 60]);
    await choose(store, "fastest");
    expect(await starts(store)).toEqual([14 * 60]);
  });

  it("keeps a pin's time, even one they can no longer make", async () => {
    const store = trip([row("hmj-castle", 0, { startMin: 11 * 60, locked: true }), row("hmj-kokoen", 1, { startMin: 750 })]);
    await choose(store, "cheaper");
    const [pin, next] = await starts(store);
    expect(pin).toBe(11 * 60);
    expect(next).toBeGreaterThanOrEqual(CHEAP + 60);
  });

  it("works with nothing planned that day yet", async () => {
    const store = new MemoryStore({ trip: { startDate: "2026-11-20", endDate: "2026-11-24" }, cities: [{ cityId: "kyoto-city", nights: 2 }, { cityId: "himeji", nights: 2 }] });
    expect((await choose(store, "cheaper")).searchParams.get("note")).toBe("ride-changed");
    const state = await store.state();
    expect(state.trip.ridePicks).toEqual(["kyoto-city>himeji=cheaper"]);
    expect(state.days).toEqual([]);
  });

  it("writes nothing, and says nothing, when that way is already picked", async () => {
    const store = trip();
    const write = vi.spyOn(store, "chooseRide");
    const to = await choose(store, "fastest");
    expect([to.searchParams.get("note"), to.searchParams.get("error")]).toEqual([null, null]);
    expect(write).not.toHaveBeenCalled();
  });

  it("re-times a day kept in the city they leave only if its start moves", async () => {
    const store = new MemoryStore({
      trip: { startDate: "2026-11-20", endDate: "2026-11-24" },
      cities: [{ cityId: "kyoto-city", nights: 2 }, { cityId: "himeji", nights: 2 }],
      days: [{ date: MOVE_DAY, cityId: "kyoto-city", items: [row("kyt-nanzenji", 0, { startMin: 540 })] }],
    });
    await choose(store, "cheaper");
    expect(await starts(store)).toEqual([540]);
    expect((await store.state()).trip.ridePicks).toEqual(["kyoto-city>himeji=cheaper"]);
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

describe("the write, as the database checks it (0044)", () => {
  it("writes nothing when the route, the picks or a day changed since it was read", async () => {
    const store = trip();
    const state = await store.state();
    const { swapRouteOf } = await import("@/lib/bento-man/store");
    const base = { picks: ["kyoto-city>himeji=cheaper"], was: [] as string[], route: swapRouteOf(state), days: [] };
    await expect(store.chooseRide({ ...base, was: ["a>b=cheaper"] })).rejects.toBeInstanceOf(StaleDayError);
    await expect(store.chooseRide({ ...base, route: { ...base.route, start: "2026-11-19" } })).rejects.toBeInstanceOf(StaleDayError);
    const day = state.days[0];
    await expect(store.chooseRide({ ...base, days: [{ day, base: [], wasCity: "himeji" }] })).rejects.toBeInstanceOf(StaleDayError);
    expect((await store.state()).trip.ridePicks ?? []).toEqual([]);
  });
});
