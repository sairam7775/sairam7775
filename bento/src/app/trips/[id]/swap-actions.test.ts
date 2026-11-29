/** Swapping two days from the trip page: the server actions behind the
 *  swap sheet. The check reads both days and says why each is where it is;
 *  the swap writes both at once, only onto the days the sheet read. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/copy";
import { MemoryStore } from "@/lib/bento-man/store.memory";
import { OutcomeUnknownError, swapRouteOf, type DayRow, type ItemRow } from "@/lib/bento-man/store";

const mocks = vi.hoisted(() => ({ store: null as unknown, user: { id: "u1" } as { id: string } | null }));

vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw new Error(`redirect:${path}`); } }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: mocks.user } }) } }),
}));
vi.mock("@/lib/bento-man/store.supabase", () => ({
  SupabaseStore: function SupabaseStore() { return mocks.store; },
}));

import { checkSwap, swapDays } from "./swap-actions";

const TRIP = "11111111-1111-4111-8111-111111111111";
const e = copy.day.swap.errors;
// Osaka 20–21 Nov, Kyoto 22–26 Nov (the 22nd: the travel day), Hiroshima 27–29 Nov.
const OSAKA_DAY = "2026-11-21";
const KYOTO_A = "2026-11-24";
const KYOTO_B = "2026-11-25";

function row(placeId: string, i: number, over: Partial<ItemRow> = {}): ItemRow {
  return { placeId, name: placeId, sortOrder: i, startMin: i === 0 ? 9 * 60 : null, durationMin: 60, locked: false, reason: null, reasonTerms: [], arriveMode: null, arriveMinutes: null, arriveDetail: null, ...over };
}

function trip(): MemoryStore {
  return new MemoryStore({
    trip: { startDate: "2026-11-20", endDate: "2026-11-29" },
    cities: [{ cityId: "osaka-city", nights: 2 }, { cityId: "kyoto-city", nights: 5 }, { cityId: "hiroshima-city", nights: 2 }],
    days: [
      { date: KYOTO_A, cityId: "kyoto-city", items: [row("kyt-nanzenji", 0), row("kyt-gion", 1)] },
      { date: KYOTO_B, cityId: "kyoto-city", items: [row("kyt-kiyomizu", 0), row("custom:ramen-ichiran", 1, { customName: "Ramen Ichiran", name: "Ramen Ichiran" })] },
      { date: OSAKA_DAY, cityId: "osaka-city", items: [row("osk-osaka-castle", 0)] },
    ],
  });
}

const dayOf = async (store: MemoryStore, date: string): Promise<DayRow | undefined> => (await store.state()).days.find((d) => d.date === date);

async function checked(store: MemoryStore, a: string, b: string) {
  mocks.store = store;
  const r = await checkSwap({ tripId: TRIP, a, b });
  if (r.status !== "ok") throw new Error(r.error);
  return r;
}

beforeEach(() => {
  mocks.store = null;
  mocks.user = { id: "u1" };
});

describe("checkSwap and swapDays: validation and ownership", () => {
  it("refuses a malformed request without reading anything", async () => {
    expect(await checkSwap({ tripId: "nope", a: KYOTO_A, b: KYOTO_B })).toEqual({ status: "error", error: e.badInput });
    expect(await checkSwap({ tripId: TRIP, a: "24/11/2026", b: KYOTO_B })).toEqual({ status: "error", error: e.badInput });
    expect(await swapDays({ tripId: TRIP, a: KYOTO_A, b: KYOTO_B, token: "x" })).toEqual({ status: "error", error: e.badInput });
  });

  it("refuses the same day twice and a date off the trip", async () => {
    mocks.store = trip();
    expect(await checkSwap({ tripId: TRIP, a: KYOTO_A, b: KYOTO_A })).toEqual({ status: "error", error: e.same });
    expect(await checkSwap({ tripId: TRIP, a: KYOTO_A, b: "2026-12-30" })).toEqual({ status: "error", error: e.notADay });
  });

  it("refuses when nobody is signed in", async () => {
    mocks.user = null;
    expect(await checkSwap({ tripId: TRIP, a: KYOTO_A, b: KYOTO_B })).toEqual({ status: "error", error: e.signedOut });
    expect(await swapDays({ tripId: TRIP, a: KYOTO_A, b: KYOTO_B, token: "0".repeat(64) })).toEqual({ status: "error", error: e.signedOut });
  });

  it("someone else's trip: RLS shows no trip, and nothing is written", async () => {
    const store = trip();
    vi.spyOn(store, "state").mockRejectedValue(new Error("trip not found"));
    const write = vi.spyOn(store, "swapDays");
    mocks.store = store;
    expect(await checkSwap({ tripId: TRIP, a: KYOTO_A, b: KYOTO_B })).toEqual({ status: "error", error: e.failed });
    expect(await swapDays({ tripId: TRIP, a: KYOTO_A, b: KYOTO_B, token: "0".repeat(64) })).toEqual({ status: "error", error: e.failed });
    expect(write).not.toHaveBeenCalled();
  });
});

describe("checkSwap: the sheet", () => {
  it("says each day's date and city, and that two free Kyoto days can swap freely", async () => {
    const r = await checked(trip(), KYOTO_A, KYOTO_B);
    expect(r.sheet.days.map((d) => [d.date, d.cityName, d.planned])).toEqual([[KYOTO_A, "Kyoto", true], [KYOTO_B, "Kyoto", true]]);
    expect(r.sheet.free).toBe(true);
    expect(r.token).toMatch(/^[0-9a-f]{64}$/);
  });

  it("a Kyoto day on an Osaka date: a day trip, with the train", async () => {
    const r = await checked(trip(), KYOTO_A, OSAKA_DAY);
    expect(r.sheet.days[0].after[0]).toMatch(/^It becomes a day trip to Kyoto from Osaka: about \d+m there and \d+m back by train/);
    expect(r.sheet.days[1].after[0]).toMatch(/^It becomes a day trip to Osaka from Kyoto/);
  });

  it("never sends a day's base or stops to the browser: only the sheet's words and a token", async () => {
    const r = await checked(trip(), KYOTO_A, KYOTO_B);
    expect(JSON.stringify(r)).not.toContain("sortOrder");
    expect(Object.keys(r).sort()).toEqual(["sheet", "status", "token"]);
  });
});

describe("swapDays: the write", () => {
  it("writes both days together, re-timed, the free-text stop kept", async () => {
    const store = trip();
    mocks.store = store;
    const { token } = await checked(store, KYOTO_A, KYOTO_B);
    const write = vi.spyOn(store, "swapDays");
    expect(await swapDays({ tripId: TRIP, a: KYOTO_A, b: KYOTO_B, token })).toEqual({ status: "swapped" });
    expect(write).toHaveBeenCalledTimes(1);
    expect(write.mock.calls[0][0].map((w) => w.day.date)).toEqual([KYOTO_B, KYOTO_A]);
    expect((await dayOf(store, KYOTO_A))!.items.map((i) => i.placeId)).toEqual(["kyt-kiyomizu", "custom:ramen-ichiran"]);
    expect((await dayOf(store, KYOTO_A))!.items[1].customName).toBe("Ramen Ichiran");
    expect((await dayOf(store, KYOTO_B))!.items.map((i) => i.placeId)).toEqual(["kyt-nanzenji", "kyt-gion"]);
    // Re-timed: the second stop has a start and the leg to it.
    expect((await dayOf(store, KYOTO_B))!.items[1].startMin).not.toBeNull();
  });

  it("moves the city with a day trip's plan", async () => {
    const store = trip();
    mocks.store = store;
    const { token } = await checked(store, KYOTO_A, OSAKA_DAY);
    expect(await swapDays({ tripId: TRIP, a: KYOTO_A, b: OSAKA_DAY, token })).toEqual({ status: "swapped" });
    expect((await dayOf(store, OSAKA_DAY))!.cityId).toBe("kyoto-city");
    expect((await dayOf(store, KYOTO_A))!.cityId).toBe("osaka-city");
  });

  it("a day changed since the sheet read it: nothing written, and says to look again", async () => {
    const store = trip();
    mocks.store = store;
    const { token } = await checked(store, KYOTO_A, KYOTO_B);
    const day = (await dayOf(store, KYOTO_B))!;
    await store.saveDay({ ...day, items: day.items.slice(0, 1) });
    const before = JSON.stringify((await store.state()).days);
    expect(await swapDays({ tripId: TRIP, a: KYOTO_A, b: KYOTO_B, token })).toEqual({ status: "error", error: e.changed });
    expect(JSON.stringify((await store.state()).days)).toBe(before);
  });

  it("a token from another pair of days is refused", async () => {
    const store = trip();
    mocks.store = store;
    const { token } = await checked(store, KYOTO_A, OSAKA_DAY);
    expect(await swapDays({ tripId: TRIP, a: KYOTO_A, b: KYOTO_B, token })).toEqual({ status: "error", error: e.changed });
  });

  it("the database's own stale check (a change between the read and the write) is said the same way", async () => {
    const store = trip();
    mocks.store = store;
    const { token } = await checked(store, KYOTO_A, KYOTO_B);
    const real = store.swapDays.bind(store);
    vi.spyOn(store, "swapDays").mockImplementation(async (w, route) => {
      const day = (await dayOf(store, KYOTO_A))!;
      await store.saveDay({ ...day, items: [] });
      return real(w, route);
    });
    expect(await swapDays({ tripId: TRIP, a: KYOTO_A, b: KYOTO_B, token })).toEqual({ status: "error", error: e.changed });
  });

  it("a write that timed out is an unknown outcome, never 'nothing changed'", async () => {
    const store = trip();
    mocks.store = store;
    const { token } = await checked(store, KYOTO_A, KYOTO_B);
    vi.spyOn(store, "swapDays").mockRejectedValue(new OutcomeUnknownError(copy.day.saveUnknown));
    expect(await swapDays({ tripId: TRIP, a: KYOTO_A, b: KYOTO_B, token })).toEqual({ status: "error", error: copy.day.saveUnknown });
  });
});

describe("swapDays: only what the sheet showed", () => {
  it("a new booking that changes the sheet's warnings, with no day changed: refused", async () => {
    const store = trip();
    const { token } = await checked(store, KYOTO_A, KYOTO_B);
    store.ticketRows.push({ id: "bk-new", type: "activity", title: "Nanzen-ji tea ceremony", startsOn: KYOTO_A, placeId: "kyt-nanzenji", startsAt: `${KYOTO_A}T10:00:00Z`, startTimeKnown: true, plannedOn: null });
    const write = vi.spyOn(store, "swapDays");
    expect(await swapDays({ tripId: TRIP, a: KYOTO_A, b: KYOTO_B, token })).toEqual({ status: "error", error: e.changed });
    expect(write).not.toHaveBeenCalled();
  });

  // Codex re-check: the bookings come back in no set order, and the sheet's
  // words are hashed, so the token must not depend on it.
  it("the same bookings read back in another order: the swap still goes through", async () => {
    const store = trip();
    store.ticketRows.push(
      { id: "bk-a", type: "activity", title: "Nanzen-ji tea ceremony", startsOn: KYOTO_A, placeId: "kyt-nanzenji", startsAt: `${KYOTO_A}T10:00:00Z`, startTimeKnown: true, plannedOn: null },
      { id: "bk-b", type: "activity", title: "Gion evening walk", startsOn: KYOTO_A, placeId: "kyt-gion", startsAt: `${KYOTO_A}T18:00:00Z`, startTimeKnown: true, plannedOn: null },
    );
    const { token } = await checked(store, KYOTO_A, KYOTO_B);
    store.ticketRows.reverse();
    expect(await swapDays({ tripId: TRIP, a: KYOTO_A, b: KYOTO_B, token })).toEqual({ status: "swapped" });
  });

  // Codex re-check: the same tie read back the other way round must plan
  // the same beds, so the token still matches.
  it("two stays sharing a position, read back the other way round: the swap still goes through", async () => {
    const store = trip();
    store.tripCities[2] = { ...store.tripCities[2], sortOrder: 1 };
    const { token } = await checked(store, KYOTO_A, KYOTO_B);
    store.tripCities = [store.tripCities[0], store.tripCities[2], store.tripCities[1]];
    expect(await swapDays({ tripId: TRIP, a: KYOTO_A, b: KYOTO_B, token })).toEqual({ status: "swapped" });
  });

  // Codex re-check: two stays may share a sort_order; the route must still
  // read the same way each time (the database orders them the same way).
  it("two stays with the same position: the route reads the same whichever comes back first", () => {
    const c = (cityId: string) => ({ cityId, nights: 1, sortOrder: 0, arriveDate: null, departDate: null });
    const trip = { startDate: "2026-11-20", endDate: "2026-11-22" };
    const one = swapRouteOf({ trip, cities: [c("osaka-city"), c("kyoto-city")] } as never);
    const two = swapRouteOf({ trip, cities: [c("kyoto-city"), c("osaka-city")] } as never);
    expect(one).toEqual(two);
    expect(one.cities.map((x) => x.city_id)).toEqual(["kyoto-city", "osaka-city"]);
  });

  it("the route changing between the read and the write: the database refuses it", async () => {
    const store = trip();
    const { token } = await checked(store, KYOTO_A, KYOTO_B);
    const real = store.swapDays.bind(store);
    const write = vi.spyOn(store, "swapDays").mockImplementation(async (w, route) => {
      store.tripCities[2] = { ...store.tripCities[2], nights: 1 };
      return real(w, route);
    });
    const before = JSON.stringify((await store.state()).days);
    expect(await swapDays({ tripId: TRIP, a: KYOTO_A, b: KYOTO_B, token })).toEqual({ status: "error", error: e.changed });
    // It was given the route the swap was worked out from.
    expect(write.mock.calls[0][1]).toEqual({
      start: "2026-11-20", end: "2026-11-29",
      cities: [
        { city_id: "osaka-city", nights: 2, sort_order: 0, arrive_date: "2026-11-20", depart_date: "2026-11-22" },
        { city_id: "kyoto-city", nights: 5, sort_order: 1, arrive_date: "2026-11-22", depart_date: "2026-11-27" },
        { city_id: "hiroshima-city", nights: 2, sort_order: 2, arrive_date: "2026-11-27", depart_date: "2026-11-29" },
      ],
    });
    expect(JSON.stringify((await store.state()).days)).toBe(before);
  });
});
