/** "Re-plan this day" when the engine can't: the page shows words from
 *  copy, never the error written for Bento Man (review F-03). */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/copy";
import { MemoryStore } from "@/lib/bento-man/store.memory";
import { replanDay, runTool, type ToolContext } from "@/lib/bento-man/tools";
import { OutcomeUnknownError, type DayRow } from "@/lib/bento-man/store";
import { daySeen } from "@/lib/trips/day-seen";

const mocks = vi.hoisted(() => ({ store: null as unknown }));

vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw new Error(`redirect:${path}`); } }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: "u1" } } }) } }),
}));
vi.mock("@/lib/bento-man/store.supabase", () => ({
  SupabaseStore: function SupabaseStore() { return mocks.store; },
}));

import { moveItem, removeItem, reorderDay, replanDayAction, togglePin } from "./day-actions";

const TRIP = "11111111-1111-4111-8111-111111111111";
const nov = { startDate: "2026-11-20", endDate: "2026-11-29" };
const routed = () => new MemoryStore({ trip: nov, cities: [{ cityId: "osaka-city", nights: 2 }, { cityId: "kyoto-city", nights: 5 }, { cityId: "hiroshima-city", nights: 2 }] });

async function planned(date: string) {
  const store = routed();
  const ctx: ToolContext = { store, today: "2026-09-15", proposal: null };
  await runTool("plan_days", { dates: [{ date }] }, ctx);
  await store.applyProposal(ctx.proposal!);
  return store;
}

async function errorShown(date: string): Promise<string | null> {
  const form = new FormData();
  form.set("tripId", TRIP);
  form.set("date", date);
  const thrown = await replanDayAction(form).then(() => null, (e: Error) => e.message);
  const to = new URL(String(thrown).replace(/^redirect:/, ""), "https://bento.test");
  return to.searchParams.get("error");
}

beforeEach(() => { mocks.store = null; });

describe("re-plan this day, on a travel day", () => {
  it("starts after the move, even when the day was saved at the old start", async () => {
    const store = await planned("2026-11-22");
    const day = (await store.state()).days.find((d) => d.date === "2026-11-22")!;
    // As saved before travel days allowed for the move: first stop at 09:00.
    await store.saveDay({ ...day, items: day.items.map((it, i) => ({ ...it, locked: false, startMin: i === 0 ? 9 * 60 : it.startMin })) });
    mocks.store = store;
    const append = vi.spyOn(store, "append");
    const form = new FormData();
    form.set("tripId", TRIP);
    form.set("date", "2026-11-22");
    await replanDayAction(form).catch(() => null);
    const proposal = append.mock.calls[0][2]!;
    expect(proposal.days![0].after[0].startMin).toBeGreaterThan(9 * 60 + 60);
    // The lift is said, with the arrival time to five minutes (09:00 + 89
    // min: the hour's allowance and the 29-minute Special Rapid).
    expect(proposal.days![0].warnings).toContain(copy.plan.warnings.liftedStart("10:30", "Osaka"));
  });

  it("an edit lifts a start saved before the move and says so on the page", async () => {
    const store = await planned("2026-11-22");
    const day = (await store.state()).days.find((d) => d.date === "2026-11-22")!;
    await store.saveDay({ ...day, items: day.items.map((it, i) => ({ ...it, locked: false, startMin: i === 0 ? 9 * 60 : it.startMin })) });
    mocks.store = store;
    const to = await redirectOf(togglePin, "2026-11-22", day.items[1].placeId);
    expect(to.searchParams.get("note")).toBe("start-lifted");
    const saved = (await store.state()).days.find((d) => d.date === "2026-11-22")!;
    expect(saved.items[0].startMin).toBeGreaterThan(9 * 60 + 60);
  });
});

describe("pinning a stop already pinned, with no time given", () => {
  it("keeps the time it has", async () => {
    const store = await planned("2026-11-24");
    const day = (await store.state()).days.find((d) => d.date === "2026-11-24")!;
    const stop = day.items[1];
    await store.saveDay({ ...day, items: day.items.map((it) => ({ ...it, locked: it === stop, startMin: it === stop ? 14 * 60 : it.startMin })) });
    const r = await replanDay(store, "2026-11-24", [{ op: "pin", place_id: stop.placeId }]);
    if (!("diff" in r)) throw new Error(r.error);
    expect(r.diff.after.find((i) => i.placeId === stop.placeId)!.startMin).toBe(14 * 60);
  });
});

describe("an edit on a travel day whose arrival leaves no evening", () => {
  it("keeps the saved start rather than push a stop past midnight", async () => {
    const store = await planned("2026-11-22");
    const day = (await store.state()).days.find((d) => d.date === "2026-11-22")!;
    // From 9:00 the second stop is at about 23:20; lifted to the arrival at
    // 10:30 it would be tomorrow, which the day can't hold.
    await store.saveDay({ ...day, items: day.items.slice(0, 2).map((it, i) => ({ ...it, locked: false, startMin: i === 0 ? 9 * 60 : 23 * 60 + 20, durationMin: i === 0 ? 14 * 60 : 30 })) });
    mocks.store = store;
    const to = await redirectOf(togglePin, "2026-11-22", day.items[0].placeId);
    expect(to.searchParams.get("note")).toBeNull();
    const saved = (await store.state()).days.find((d) => d.date === "2026-11-22")!;
    expect(saved.items[0].startMin).toBe(9 * 60);
    expect(Math.max(...saved.items.map((i) => i.startMin ?? 0))).toBeLessThan(24 * 60);
  });
});

describe("re-plan this day and edits, on an ordinary day", () => {
  it("re-plan with no pins keeps the first stop's start exactly as before", async () => {
    const store = await planned("2026-11-24");
    const day = (await store.state()).days.find((d) => d.date === "2026-11-24")!;
    await store.saveDay({ ...day, items: day.items.map((it, i) => ({ ...it, locked: false, startMin: i === 0 ? 10 * 60 + 10 : it.startMin })) });
    mocks.store = store;
    // Before: the action sent the first stop's start as start_at.
    const before = await replanDay(store, "2026-11-24", [{ op: "start_at", time: "10:10" }]);
    if (!("diff" in before)) throw new Error(before.error);
    const append = vi.spyOn(store, "append");
    const form = new FormData();
    form.set("tripId", TRIP);
    form.set("date", "2026-11-24");
    await replanDayAction(form).catch(() => null);
    expect(append.mock.calls[0][2]!.days![0]).toEqual(before.diff);
  });

  it("an edit still works, with no note, when the city list can't be read", async () => {
    const store = await planned("2026-11-24");
    const day = (await store.state()).days.find((d) => d.date === "2026-11-24")!;
    vi.spyOn(store, "cities").mockRejectedValue(new Error("down"));
    mocks.store = store;
    const to = await redirectOf(togglePin, "2026-11-24", day.items[0].placeId);
    expect(to.searchParams.get("note")).toBeNull();
    const saved = (await store.state()).days.find((d) => d.date === "2026-11-24")!;
    expect(saved.items[0].locked).toBe(!day.items[0].locked);
  });
});

/** An edit made from the page as it shows the day now, unless `seen` says
 *  which day the page showed. */
describe("an edit that pushes a stop past midnight", () => {
  it("is refused, naming the stop and the way there, and nothing is written", async () => {
    const store = await planned("2026-11-24");
    const day = (await store.state()).days.find((d) => d.date === "2026-11-24")!;
    // The first stop runs to 23:50; the next is a journey away.
    await store.saveDay({ ...day, items: day.items.slice(0, 2).map((it, i) => ({ ...it, locked: false, startMin: i === 0 ? 9 * 60 : 23 * 60 + 55, durationMin: i === 0 ? 14 * 60 + 50 : 30 })) });
    mocks.store = store;
    const before = JSON.stringify((await store.state()).days);
    const to = await redirectOf(togglePin, "2026-11-24", day.items[0].placeId);
    expect(to.searchParams.get("error")).toMatch(/midnight/);
    expect(to.searchParams.get("error")).toContain(day.items[1].name);
    expect(to.searchParams.get("error")).toContain(day.items[0].name);
    expect(JSON.stringify((await store.state()).days)).toBe(before);
  });
});

async function redirectOf(action: (f: FormData) => Promise<void>, date: string, placeId: string, more: Record<string, string> = {}): Promise<URL> {
  const form = new FormData();
  form.set("tripId", TRIP);
  form.set("date", date);
  form.set("placeId", placeId);
  form.set("seen", daySeen((await (mocks.store as MemoryStore).state()).days.find((d) => d.date === date)));
  for (const [k, v] of Object.entries(more)) form.set(k, v);
  const thrown = await action(form).then(() => "", (e: Error) => e.message);
  return new URL(thrown.replace(/^redirect:/, ""), "https://bento.test");
}

describe("re-plan this day, when it can't", () => {
  it("shows the copy line, not the model's error, for a pinned stop from another city", async () => {
    const store = await planned("2026-11-28");
    const day = (await store.state()).days.find((d) => d.date === "2026-11-28")!;
    await store.saveDay({ ...day, items: [{ ...day.items[0], placeId: "miy-itsukushima", locked: true }, ...day.items.slice(1)] });
    mocks.store = store;
    const shown = await errorShown("2026-11-28");
    expect(shown).toBe(copy.trip.replan.errors.placeGone(day.items[0].name));
    expect(shown).toContain(day.items[0].name);
    expect(shown).not.toMatch(/plan_days|place_id|Nothing was proposed/);
  });

  it("shows the copy line for a pinned stop Bento no longer has", async () => {
    const store = await planned("2026-11-24");
    const day = (await store.state()).days.find((d) => d.date === "2026-11-24")!;
    await store.saveDay({ ...day, items: [{ ...day.items[0], placeId: "kyt-gone", name: "kyt-gone", locked: true }] });
    mocks.store = store;
    const shown = await errorShown("2026-11-24");
    expect(shown).toBe(copy.trip.replan.errors.placeGone(null));
    expect(shown).not.toContain("kyt-gone");
  });

  it("shows the copy line for a date that isn't a day of the trip", async () => {
    mocks.store = routed();
    expect(await errorShown("2026-12-30")).toBe(copy.trip.replan.errors.notADay);
  });
});

describe("stop edits are written only onto the day the page showed", () => {
  const DATE = "2026-11-24";
  const dayOf = async (store: MemoryStore) => (await store.state()).days.find((d) => d.date === DATE)!;
  // Each stop edit, as the box sends it: the stop, and what else the form has.
  const edits: [string, (f: FormData) => Promise<void>, (d: DayRow) => Record<string, string>, (before: DayRow, after: DayRow) => void][] = [
    ["reorder", reorderDay, (d) => ({ order: JSON.stringify([...d.items].reverse().map((i) => i.placeId)) }), (b, a) => expect(a.items.map((i) => i.placeId)).toEqual([...b.items].reverse().map((i) => i.placeId))],
    ["move down", moveItem, () => ({ dir: "down" }), (b, a) => expect(a.items.map((i) => i.placeId).slice(0, 2)).toEqual([b.items[1].placeId, b.items[0].placeId])],
    ["move up", moveItem, () => ({ dir: "up" }), (b, a) => expect(a.items.map((i) => i.placeId)).toEqual(b.items.map((i) => i.placeId))],
    ["pin", togglePin, () => ({}), (b, a) => expect(a.items[0].locked).toBe(!b.items[0].locked)],
    ["remove", removeItem, () => ({}), (b, a) => expect(a.items.map((i) => i.placeId)).toEqual(b.items.slice(1).map((i) => i.placeId))],
  ];
  // Somewhere else (another tab, an accepted proposal, a swap) the day lost its last stop.
  const changedElsewhere = (d: DayRow): DayRow => ({ ...d, items: d.items.slice(0, -1) });

  for (const [kind, action, form, applied] of edits) {
    it(`${kind}: unchanged since the page showed it, applied as before`, async () => {
      const store = await planned(DATE);
      mocks.store = store;
      const before = await dayOf(store);
      expect(before.items.length).toBeGreaterThan(2);
      const to = await redirectOf(action, DATE, before.items[0].placeId, form(before));
      expect(to.searchParams.get("error")).toBeNull();
      applied(before, await dayOf(store));
    });

    it(`${kind}: changed since the page showed it, refused and nothing written`, async () => {
      const store = await planned(DATE);
      mocks.store = store;
      const shown = await dayOf(store);
      const seen = daySeen(shown);
      await store.saveDay(changedElsewhere(shown));
      const now = await dayOf(store);
      const save = vi.spyOn(store, "saveDay");
      const to = await redirectOf(action, DATE, shown.items[0].placeId, { ...form(shown), seen });
      expect(to.searchParams.get("error")).toBe(copy.day.editChanged);
      expect(to.searchParams.get("day")).toBe(DATE);
      expect(save).not.toHaveBeenCalled();
      expect(await dayOf(store)).toEqual(now);
    });

    it(`${kind}: changed between the action's read and its write, refused and nothing written`, async () => {
      const store = await planned(DATE);
      mocks.store = store;
      const shown = await dayOf(store);
      const save = store.saveDay.bind(store);
      let raced = false;
      vi.spyOn(store, "saveDay").mockImplementation(async (day, expectBase) => {
        if (!raced) {
          raced = true;
          await save(changedElsewhere(await dayOf(store)));
        }
        return save(day, expectBase);
      });
      const to = await redirectOf(action, DATE, shown.items[0].placeId, form(shown));
      expect(to.searchParams.get("error")).toBe(copy.day.editChanged);
      expect((await dayOf(store)).items.map((i) => i.placeId)).toEqual(shown.items.slice(0, -1).map((i) => i.placeId));
    });

    it(`${kind}: the day's city changed between the action's read and its write, refused; the new city stays`, async () => {
      const store = await planned(DATE);
      mocks.store = store;
      const shown = await dayOf(store);
      const save = store.saveDay.bind(store);
      let raced = false;
      vi.spyOn(store, "saveDay").mockImplementation(async (day, check) => {
        if (!raced) {
          raced = true;
          // Same stops, another city (a swap would change both; this is the gap).
          await save({ ...(await dayOf(store)), cityId: "osaka-city" });
        }
        return save(day, check);
      });
      const to = await redirectOf(action, DATE, shown.items[0].placeId, form(shown));
      expect(to.searchParams.get("error")).toBe(copy.day.editChanged);
      const now = await dayOf(store);
      expect(now.cityId).toBe("osaka-city");
      expect(now.items).toEqual(shown.items);
    });

    it(`${kind}: the day was deleted between render and submit, refused`, async () => {
      const store = await planned(DATE);
      mocks.store = store;
      const shown = await dayOf(store);
      const seen = daySeen(shown);
      const state = await store.state();
      vi.spyOn(store, "state").mockResolvedValue({ ...state, days: state.days.filter((d) => d.date !== DATE) });
      const save = vi.spyOn(store, "saveDay");
      const to = await redirectOf(action, DATE, shown.items[0].placeId, { ...form(shown), seen });
      expect(to.searchParams.get("error")).toBe(copy.day.editChanged);
      expect(save).not.toHaveBeenCalled();
    });

    it(`${kind}: the trip's dates moved between render and submit, refused`, async () => {
      const store = await planned(DATE);
      mocks.store = store;
      const shown = await dayOf(store);
      const seen = daySeen(shown);
      await store.setTripDates({ startDate: "2026-11-13", endDate: "2026-11-22" });
      expect((await store.state()).days.some((d) => d.date === DATE)).toBe(false);
      const save = vi.spyOn(store, "saveDay");
      const to = await redirectOf(action, DATE, shown.items[0].placeId, { ...form(shown), seen });
      expect(to.searchParams.get("error")).toBe(copy.day.editChanged);
      expect(save).not.toHaveBeenCalled();
    });

    it(`${kind}: a write that timed out says it can't confirm, not that nothing changed`, async () => {
      const store = await planned(DATE);
      mocks.store = store;
      const shown = await dayOf(store);
      vi.spyOn(store, "saveDay").mockRejectedValue(new OutcomeUnknownError(copy.day.saveUnknown));
      const to = await redirectOf(action, DATE, shown.items[0].placeId, form(shown));
      expect(to.searchParams.get("error")).toBe(copy.day.saveUnknown);
    });

    it(`${kind}: a page that sent no day is refused`, async () => {
      const store = await planned(DATE);
      mocks.store = store;
      const shown = await dayOf(store);
      const save = vi.spyOn(store, "saveDay");
      const to = await redirectOf(action, DATE, shown.items[0].placeId, { ...form(shown), seen: "" });
      expect(to.searchParams.get("error")).toBe(copy.day.editChanged);
      expect(save).not.toHaveBeenCalled();
    });
  }
});

describe("re-plan this day, on a day planned for rain with a ticketed stop it would miss", () => {
  it("says so in the page's words and proposes nothing", async () => {
    const date = "2026-11-24";
    const item = (placeId: string, name: string, sortOrder: number, startMin: number) =>
      ({ placeId, name, sortOrder, startMin, durationMin: 60, locked: false, reason: "", reasonTerms: [], arriveMode: null, arriveMinutes: null, arriveDetail: null });
    // Saved starting at 11:00 (the first stop), with a booked garden at 09:00:
    // the kept start can't reach the ticket's time.
    const store = new MemoryStore({
      trip: nov, cities: [{ cityId: "osaka-city", nights: 2 }, { cityId: "kyoto-city", nights: 5 }, { cityId: "hiroshima-city", nights: 2 }],
      days: [{ date, cityId: "kyoto-city", underCover: true, items: [item("kyt-sanjusangendo", "Sanjusangen-do", 0, 660), item("kyt-okochi-sanso", "Okochi Sanso Villa", 1, 540)] }],
      bookings: [{ type: "activity", title: "Okochi Sanso Villa", startsOn: date, placeId: "kyt-okochi-sanso" }],
    });
    mocks.store = store;
    const append = vi.spyOn(store, "append");
    expect(await errorShown(date)).toBe(copy.trip.replan.errors.bookingClash("Okochi Sanso Villa", "09:00"));
    expect(append).not.toHaveBeenCalled();
  });
});
