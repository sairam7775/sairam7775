/** Moving the dates under planned days, and re-laying a route over them. */
import { describe, expect, it } from "vitest";
import { MemoryStore } from "../store.memory";
import { shiftConflicts, staleDayDates } from "../shift";
import type { ItemRow } from "../store";
import type { Proposal } from "../diff";
import { osaka } from "@/lib/places/seed/osaka";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";
import { copy } from "@/copy";

const prefs = { pace: "standard" as const, interestTags: ["art"] as "art"[], energy: 0.4, crowdTolerance: 0.6, discovery: 0.5, excludes: [] };
const nov = { startDate: "2026-11-20", endDate: "2026-11-29" };
const item = (placeId: string, name: string): ItemRow => ({
  placeId, name, sortOrder: 0, startMin: 600, durationMin: 90, locked: false, reason: null, reasonTerms: [], arriveMode: null, arriveMinutes: null, arriveDetail: null,
});
// 22 Nov 2026 is a Sunday; the National Museum is closed Mondays.
const sundayMuseum = { date: "2026-11-22", cityId: "kyoto-city", items: [item("kyt-national-museum", "Kyoto National Museum")] };
const store = (extra: Partial<ConstructorParameters<typeof MemoryStore>[0]> = {}) =>
  new MemoryStore({ trip: nov, prefs, cities: [{ cityId: "osaka-city", nights: 2 }, { cityId: "kyoto-city", nights: 7 }], days: [sundayMuseum], ...extra });

describe("moving the dates under a plan", () => {
  it("refuses to put a Monday-closed stop on a Monday, and says which", async () => {
    const s = store();
    const err = await s.setTripDates({ startDate: "2026-11-21", endDate: "2026-11-30" }).catch((e) => e);
    expect(err).toBeInstanceOf(Error);
    expect(err.message).toMatch(/Kyoto National Museum is closed on Mondays/);
    expect((await s.state()).trip.startDate).toBe("2026-11-20");
    expect((await s.state()).days[0].date).toBe("2026-11-22");
  });

  it("allows a move that keeps every stop open, and carries the plan with it", async () => {
    const s = store();
    await s.setTripDates({ startDate: "2026-11-27", endDate: "2026-12-06" });
    expect((await s.state()).days[0].date).toBe("2026-11-29");
  });

  it("a stop that needs a ticket needs one for the new date too", async () => {
    const day = { date: "2026-11-21", cityId: "osaka-city", items: [item("osk-teamlab-botanical", "teamLab Botanical Garden")] };
    const ticket = { type: "activity", title: "teamLab Botanical Garden", startsOn: "2026-11-21", placeId: null };
    const s = store({ days: [day], bookings: [ticket] });
    const err = await s.setTripDates({ startDate: "2026-11-22", endDate: "2026-12-01" }).catch((e) => e);
    expect(err.message ?? "").toMatch(/needs a ticket/);
  });

  it("changing only the title or party size touches no day", async () => {
    const s = store();
    await s.setTripDates({ title: "Autumn", partySize: 2 });
    expect((await s.state()).days[0].date).toBe("2026-11-22");
  });
});

describe("shiftConflicts", () => {
  it("is empty for no shift", () => {
    expect(shiftConflicts([sundayMuseum], new Map(), [], 0)).toEqual([]);
  });

  // Osaka Castle's main tower closes 28 Dec – 1 Jan every year.
  const castle = seedToPlaceInput(osaka.find((p) => p.id === "osk-osaka-castle")!);
  const castleDay = { date: "2026-12-26", items: [item("osk-osaka-castle", "Osaka Castle")] };

  it("refuses to move a stop into the dates it closes every year, and says which", () => {
    const out = shiftConflicts([castleDay], new Map([[castle.id, castle]]), [], 3);
    expect(out).toEqual([copy.plan.dates.closedYearly("Osaka Castle", "28 Dec – 1 Jan", "Tue 29 Dec")]);
    expect(out[0]).toBe("Osaka Castle is closed 28 Dec – 1 Jan every year, and would land on Tue 29 Dec");
  });

  it("allows a move past the closure", () => {
    expect(shiftConflicts([castleDay], new Map([[castle.id, castle]]), [], 7)).toEqual([]);
  });

  it("refuses it through the store too", async () => {
    const s = new MemoryStore({ trip: { startDate: "2026-12-24", endDate: "2026-12-28" }, prefs, cities: [{ cityId: "osaka-city", nights: 4 }], days: [{ ...castleDay, cityId: "osaka-city" }] });
    const err = await s.setTripDates({ startDate: "2026-12-27", endDate: "2026-12-31" }).catch((e) => e);
    expect(err).toBeInstanceOf(Error);
    expect(err.message).toMatch(/Osaka Castle is closed 28 Dec – 1 Jan every year/);
  });
});

describe("staleDayDates", () => {
  const cities = (a: [string, string, string][]) => a.map(([cityId, arriveDate, departDate]) => ({ cityId, arriveDate, departDate }));
  const day = (date: string, cityId: string | null) => ({ date, cityId });

  it("drops days whose city was dropped from the route", () => {
    expect(staleDayDates([day("2026-11-20", "osaka-city")], cities([["kyoto-city", "2026-11-20", "2026-11-24"]]))).toEqual(["2026-11-20"]);
  });
  it("drops a day when a reordered route gives its date to another city", () => {
    const reordered = cities([["osaka-city", "2026-11-20", "2026-11-22"], ["kyoto-city", "2026-11-22", "2026-11-24"]]);
    expect(staleDayDates([day("2026-11-20", "kyoto-city"), day("2026-11-22", "kyoto-city"), day("2026-11-20", "osaka-city")], reordered)).toEqual(["2026-11-20"]);
  });
  it("keeps the departure day only for the last city", () => {
    const r = cities([["osaka-city", "2026-11-20", "2026-11-22"], ["kyoto-city", "2026-11-22", "2026-11-24"]]);
    expect(staleDayDates([day("2026-11-24", "kyoto-city"), day("2026-11-22", "osaka-city")], r)).toEqual(["2026-11-22"]);
  });
  it("keeps days with no city, and days in an undated route", () => {
    expect(staleDayDates([day("2026-11-20", null), day("2026-11-21", "kyoto-city")], cities([["kyoto-city", null as unknown as string, null as unknown as string]]))).toEqual([]);
  });
});

describe("accepting a reordered route", () => {
  it("drops the day the new order gives to another city", async () => {
    const s = new MemoryStore({
      trip: { startDate: "2026-11-20", endDate: "2026-11-24" },
      prefs,
      cities: [{ cityId: "kyoto-city", nights: 2 }, { cityId: "osaka-city", nights: 2 }],
      days: [{ date: "2026-11-20", cityId: "kyoto-city", items: [item("kyt-national-museum", "Kyoto National Museum")] }],
    });
    const proposal = {
      summary: "Osaka first",
      route: { before: [], after: [{ cityId: "osaka-city", nights: 2, reason: null, budgetBand: null }, { cityId: "kyoto-city", nights: 2, reason: null, budgetBand: null }] },
      days: [],
    } as unknown as Proposal;
    await s.applyProposal(proposal);
    expect((await s.state()).days).toHaveLength(0);
  });
});

describe("shiftConflicts and a date with its own hours (0046)", () => {
  const view = { ...seedToPlaceInput(osaka.find((p) => p.id === "osk-osaka-castle")!), id: "v", name: "Viewpoint", opensAt: "09:00", closesAt: "19:50",
    closedWeekdays: [], closedDates: [], closedYearly: [], datedHours: [{ date: "2027-01-01", opens: "09:00", closes: "15:50" }] };
  const evening = { date: "2026-12-30", items: [{ ...item("v", "Viewpoint"), startMin: 17 * 60, durationMin: 60 }] };

  it("refuses a move that puts a saved visit outside the new date's own hours", () => {
    expect(shiftConflicts([evening], new Map([["v", view]]), [], 2)).toEqual([copy.plan.dates.shortHours("Viewpoint", "Fri 1 Jan", "09:00", "15:50")]);
  });

  it("lets it move to an ordinary date, or keep a visit that fits the short day", () => {
    expect(shiftConflicts([evening], new Map([["v", view]]), [], 3)).toEqual([]);
    const morning = { ...evening, items: [{ ...evening.items[0], startMin: 10 * 60 }] };
    expect(shiftConflicts([morning], new Map([["v", view]]), [], 2)).toEqual([]);
  });
});

describe("shiftConflicts moving off a date with its own hours (Codex on #217)", () => {
  // Kitaichi-like: 10:00–18:00 usually, 09:00–17:00 on 31 December.
  const shop = { ...seedToPlaceInput(osaka.find((p) => p.id === "osk-osaka-castle")!), id: "k", name: "Glass shop", opensAt: "10:00", closesAt: "18:00",
    closedWeekdays: [], closedDates: [], closedYearly: [], datedHours: [{ date: "2026-12-31", opens: "09:00", closes: "17:00" }] };
  const early = { date: "2026-12-31", items: [{ ...item("k", "Glass shop"), startMin: 9 * 60 + 15, durationMin: 40 }] };

  it("refuses a move that puts a visit that fit the dated day outside the regular hours", () => {
    expect(shiftConflicts([early], new Map([["k", shop]]), [], 4)).toEqual([copy.plan.dates.outsideHours("Glass shop", "Mon 4 Jan", "10:00", "18:00")]);
  });

  it("says nothing of a visit that was already outside its hours before the move", () => {
    const already = { date: "2026-12-30", items: [{ ...early.items[0], startMin: 8 * 60 }] };
    expect(shiftConflicts([already], new Map([["k", shop]]), [], 5)).toEqual([]);
  });
});

describe("shiftConflicts with only one of a place's hours on record (Codex on #217)", () => {
  const base = { ...seedToPlaceInput(osaka.find((p) => p.id === "osk-osaka-castle")!), id: "o", name: "Market", closedWeekdays: [], closedDates: [], closedYearly: [] };
  it("names the one it has, never a missing one", () => {
    const opensOnly = { ...base, opensAt: "10:00", closesAt: null, datedHours: [{ date: "2026-12-31", opens: "09:00", closes: "17:00" }] };
    const day = { date: "2026-12-31", items: [{ ...item("o", "Market"), startMin: 9 * 60 + 15, durationMin: 40 }] };
    const out = shiftConflicts([day], new Map([["o", opensOnly]]), [], 4);
    expect(out).toEqual([copy.plan.dates.outsideHours("Market", "Mon 4 Jan", "10:00", null)]);
    expect(out[0]).not.toMatch(/null/);
    expect(copy.plan.dates.outsideHours("Market", "Mon 4 Jan", null, "16:00")).toMatch(/closes at 16:00/);
  });
});
