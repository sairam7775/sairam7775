/** The Bookings page as a side page: calm with nothing to book yet, the
 *  gaps once a day is planned, and old welcome links still opening it.
 *  The page's element tree is read without drawing it (the tour and the
 *  chat are client pieces), with every read answered from memory. */
import { isValidElement, type ReactElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const TRIP = "11111111-1111-4111-8111-111111111111";
const db = vi.hoisted(() => ({
  trip: { id: "", start_date: "2027-04-10" as string | null, end_date: "2027-04-13" as string | null },
  days: [] as { date: string; itinerary_items: { place_id: string }[] }[],
  bookings: [] as unknown[],
  tier: "deep",
  cities: null as null | { city_id: string; nights: number; sort_order: number; arrive_date: string; depart_date: string }[],
}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => { throw new Error(`redirect:${to}`); },
  notFound: () => { throw new Error("notFound"); },
}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: "u1" } } }) },
    from: (table: string) => {
      const rows = (): unknown[] => table === "trip_cities"
        ? (db.cities ?? [{ city_id: "kyoto", nights: 3, sort_order: 0, arrive_date: "2027-04-10", depart_date: "2027-04-13" }]).map((c) => ({ ...c, cities: { name: "Kyoto", coverage_tier: db.tier } }))
        : table === "itinerary_days" ? db.days : [];
      const chain: Record<string, unknown> = {};
      for (const m of ["select", "eq", "order", "in"]) chain[m] = () => chain;
      chain.maybeSingle = async () => ({ data: table === "trips" ? { ...db.trip, id: TRIP } : null, error: null });
      chain.then = (ok: (v: unknown) => unknown) => ok({ data: rows(), error: null });
      return chain;
    },
  }),
}));
vi.mock("@/lib/vault/store", async (actual) => ({ ...(await actual<typeof import("@/lib/vault/store")>()), loadBookings: async () => db.bookings }));
vi.mock("./load-luggage", () => ({ loadTravelDays: async () => null }));
vi.mock("../load-chat", () => ({ loadChat: async () => ({ messages: [], cityNames: {}, cityTiers: {} }) }));
vi.mock("@/lib/bento-man/store.supabase", () => ({ SupabaseStore: class {} }));
vi.mock("./actions", () => ({ deleteBooking: async () => {}, dismissGap: async () => {}, restoreGap: async () => {}, saveBooking: async () => {} }));

const { default: VaultPage, outsideTrip } = await import("./page");
const { BentoManCard } = await import("./bento-man-card");
const { GapList, CoverageRibbon } = await import("./gap-cards");
const { BackToPlanLink, ScrollToForm, VaultCalm } = await import("./planning-links");
const { Chat } = await import("../chat");
const { PageTour } = await import("@/components/tour/page-tour");
const { BookingForm } = await import("./booking-form");
const { copy } = await import("@/copy");

function elements(node: ReactNode): ReactElement<Record<string, unknown>>[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!isValidElement(node)) return [];
  const el = node as ReactElement<Record<string, unknown>>;
  return [el, ...elements(el.props.children as ReactNode), ...elements(el.props.heading as ReactNode)];
}
const text = (els: ReactElement<Record<string, unknown>>[]) => els.map((e) => e.props.children).flat().filter((c) => typeof c === "string").join("|");
const page = async (sp: Record<string, string> = {}) =>
  elements(await VaultPage({ params: Promise.resolve({ id: TRIP }), searchParams: Promise.resolve(sp) } as never));
const booking = { id: "b1", type: "accommodation", title: "Guesthouse", provider: null, startsAt: "2027-04-10T15:00:00Z", endsAt: "2027-04-11T10:00:00Z", startTimeKnown: true, endTimeKnown: true, reference: null, referenceMasked: null, referenceError: null, notes: null, costAmount: null, costCurrency: null, cityId: "kyoto", toCityId: null, placeId: null, plannedOn: null };

vi.useFakeTimers({ toFake: ["Date"] });
vi.setSystemTime(new Date("2027-01-01T03:00:00Z"));

beforeEach(() => {
  db.trip = { id: TRIP, start_date: "2027-04-10", end_date: "2027-04-13" };
  db.days = [];
  db.bookings = [];
  db.tier = "deep";
  db.cities = null;
});

/** A same-day trip: both dates the one day, and its city on no night. */
const sameDay = (date: string) => {
  db.trip = { id: TRIP, start_date: date, end_date: date };
  db.cities = [{ city_id: "kyoto", nights: 0, sort_order: 0, arrive_date: date, depart_date: date }];
};

describe("Bookings before any day is planned (a route just accepted)", () => {
  it("is calm: no blocking count, no wall of gap cards, a friendly empty state", async () => {
    const els = await page();
    expect(els.some((e) => e.type === VaultCalm)).toBe(true);
    expect(els.some((e) => e.type === GapList)).toBe(false);
    // The red ribbon of unbooked nights is left out too.
    expect(els.some((e) => e.type === CoverageRibbon)).toBe(false);
    expect(text(els)).not.toMatch(/\d+ blocking/);
    const card = els.find((e) => e.type === BentoManCard)!;
    expect(card.props.tip).toEqual({ tip: copy.vault.bentoMan.calm, asks: [] });
    // Said once: not again under the form ("the ribbon above" isn't there).
    expect(text(els)).not.toContain(copy.vault.empty);
    // A shorter intro: "Every night needs a bed" isn't said while calm.
    expect(text(els)).toContain(copy.vault.calm.intro);
    expect(text(els)).not.toContain(copy.vault.intro);
  });

  it("puts the way back to planning right under Bento Man's bubble, well above the Ask Bento Man dock", async () => {
    const els = await page();
    const card = els.findIndex((e) => e.type === BentoManCard);
    const back = els.findIndex((e) => e.type === BackToPlanLink);
    const heading = els.findIndex((e) => e.type === "h1");
    expect(card).toBeGreaterThan(-1);
    expect(back).toBeGreaterThan(card);
    expect(back).toBeLessThan(heading);
    expect(els[back].props).toMatchObject({ tripId: TRIP, calm: true });
  });

  it("is never calm for a trip that starts within two weeks: its nights are urgent", async () => {
    db.trip = { id: TRIP, start_date: "2027-01-10", end_date: "2027-01-13" };
    const els = await page();
    expect(els.some((e) => e.type === VaultCalm)).toBe(false);
    expect(els.some((e) => e.type === GapList)).toBe(true);
  });

  it("with no dates, keeps the ribbon's line, now with a way to add them", async () => {
    db.trip = { id: TRIP, start_date: null, end_date: null };
    const els = await page();
    expect(els.some((e) => e.type === VaultCalm)).toBe(true);
    const ribbon = els.find((e) => e.type === CoverageRibbon)!;
    expect(ribbon.props).toMatchObject({ tripId: TRIP, nights: [], sameDay: false });
    expect(els.find((e) => e.type === BentoManCard)!.props.tip).toEqual({ tip: copy.vault.bentoMan.calmNoDates, asks: [] });
  });

  it("with an arrival date and no leaving date, says so on the ribbon and in the tip, with the way to add it", async () => {
    db.trip = { id: TRIP, start_date: "2027-04-10", end_date: null };
    const els = await page();
    expect(els.find((e) => e.type === CoverageRibbon)!.props).toMatchObject({ tripId: TRIP, nights: [], sameDay: false, arrivalOnly: true });
    expect(els.find((e) => e.type === BentoManCard)!.props.tip).toEqual({ tip: copy.vault.bentoMan.calmArrivalOnly, asks: [] });
  });

  it("with an arrival date within two weeks and no leaving date, is never calm and never says there's no rush", async () => {
    db.trip = { id: TRIP, start_date: "2027-01-02", end_date: null };
    const els = await page();
    expect(els.some((e) => e.type === VaultCalm)).toBe(false);
    expect(els.find((e) => e.type === CoverageRibbon)!.props).toMatchObject({ nights: [], arrivalOnly: true });
    expect((els.find((e) => e.type === BentoManCard)!.props.tip as { tip: string }).tip).not.toBe(copy.vault.bentoMan.calmArrivalOnly);
    // With the flight in booked, nothing is missing but the leaving date.
    db.bookings = [{ ...booking, type: "flight", title: "Flight", startsAt: "2027-01-02T01:00:00Z", endsAt: "2027-01-02T03:00:00Z", cityId: null }];
    const booked = await page();
    expect(booked.some((e) => e.type === VaultCalm)).toBe(false);
    expect(booked.find((e) => e.type === BentoManCard)!.props.tip).toEqual({ tip: copy.vault.bentoMan.arrivalOnly, asks: [] });
  });

  it("on a same-day trip, calm words with no nights or beds, and never a request for dates", async () => {
    sameDay("2027-04-10");
    const els = await page();
    expect(els.find((e) => e.type === CoverageRibbon)!.props).toMatchObject({ tripId: TRIP, nights: [], sameDay: true });
    expect(els.find((e) => e.type === VaultCalm)!.props).toMatchObject({ sameDay: true });
    expect(els.find((e) => e.type === BentoManCard)!.props.tip).toEqual({ tip: copy.vault.bentoMan.calmSameDay, asks: [] });
  });

  it("on a same-day trip about to start with its flight booked, says no night needs a bed", async () => {
    sameDay("2027-01-10");
    db.bookings = [{ ...booking, type: "flight", title: "Flight", startsAt: "2027-01-10T01:00:00Z", endsAt: "2027-01-10T03:00:00Z", cityId: null }];
    const els = await page();
    expect(els.some((e) => e.type === VaultCalm)).toBe(false);
    expect(els.find((e) => e.type === CoverageRibbon)!.props).toMatchObject({ nights: [], sameDay: true });
    expect(els.find((e) => e.type === BentoManCard)!.props.tip).toEqual({ tip: copy.vault.bentoMan.sameDay, asks: [] });
  });
});

describe("Bookings once a day has a stop", () => {
  it("shows the gaps as before, with the way back to planning at the top", async () => {
    db.days = [{ date: "2027-04-10", itinerary_items: [{ place_id: "kyt-kiyomizu" }] }];
    const els = await page();
    expect(els.some((e) => e.type === VaultCalm)).toBe(false);
    const gaps = els.find((e) => e.type === GapList)!;
    expect((gaps.props.gaps as unknown[]).length).toBeGreaterThan(0);
    expect(text(els)).toContain(copy.vault.blocking(1));
    expect(els.find((e) => e.type === BackToPlanLink)!.props).toMatchObject({ tripId: TRIP, calm: false });
    expect(text(els)).toContain(copy.vault.empty);
  });

});

describe("Bookings with something booked but no day planned (the chat's Add a booking)", () => {
  it("stays calm, lists what is booked, and never says nothing is booked", async () => {
    db.bookings = [booking];
    const els = await page();
    expect(els.find((e) => e.type === VaultCalm)!.props.booked).toBe(true);
    expect(els.some((e) => e.type === GapList)).toBe(false);
    expect(els.some((e) => e.type === CoverageRibbon)).toBe(false);
    expect(els.find((e) => e.type === BentoManCard)!.props.tip).toEqual({ tip: copy.vault.bentoMan.calmBooked, asks: [] });
    expect(text(els)).toContain("Guesthouse");
    expect(text(els)).not.toMatch(/nothing (?:recorded|booked)/i);
    expect(text(els)).not.toMatch(/\d+ blocking/);
  });

  it("shows the gaps once a day is planned, as before", async () => {
    db.bookings = [booking];
    db.days = [{ date: "2027-04-10", itinerary_items: [{ place_id: "kyt-kiyomizu" }] }];
    const els = await page();
    expect(els.some((e) => e.type === VaultCalm)).toBe(false);
    expect(els.some((e) => e.type === GapList)).toBe(true);
  });
});

describe("the way back to planning", () => {
  it("sits beside the confirmation once a booking is saved", async () => {
    db.bookings = [booking];
    const els = await page({ saved: "1" });
    // The tour doesn't open over the confirmation either: this visit is a save, not a plain one.
    expect(els.find((e) => e.type === PageTour)!.props.hold).toBe(true);
    // Brought into view once drawn: the address's #add-booking alone didn't
    // always hold on a phone (the page was still settling).
    expect(els.some((e) => e.type === ScrollToForm)).toBe(true);
    // Inside the form's block (the scroll target), above the form, on its own line.
    const block = els.find((e) => e.props.id === "add-booking")!;
    const inBlock = elements(block.props.children as never);
    const said = inBlock.find((e) => e.props.role === "status" && elements(e.props.children as never).some((c) => c.type === BackToPlanLink))!;
    expect(inBlock.indexOf(said)).toBeLessThan(inBlock.findIndex((e) => e.type === BookingForm));
    expect(said).toBeDefined();
    expect(text(elements(said.props.children as never))).toContain(copy.vault.saved);
  });

  it("is beside the form when arriving from the chat's question, and the first-visit tour waits", async () => {
    const els = await page({ add: "flight" });
    const block = els.find((e) => e.props.id === "add-booking")!;
    expect(elements(block.props.children as never).some((e) => e.type === BackToPlanLink)).toBe(true);
    const links = els.filter((e) => e.type === BackToPlanLink);
    expect(links.length).toBe(2);
    expect(els.find((e) => e.type === PageTour)!.props.hold).toBe(true);
  });

  it("lets the tour run on a plain visit", async () => {
    const els = await page();
    expect(els.some((e) => e.type === ScrollToForm)).toBe(false);
    expect(els.find((e) => e.type === PageTour)!.props.hold).toBeFalsy();
  });
});

describe("old addresses", () => {
  it("open the page from a first route's welcome link, tidied to the plain address", async () => {
    await expect(page({ welcome: "1", accepted: "22222222-2222-4222-8222-222222222222" })).rejects.toThrow(`redirect:/trips/${TRIP}/vault`);
    // Anything else in the address stays.
    await expect(page({ welcome: "1", add: "flight" })).rejects.toThrow(`redirect:/trips/${TRIP}/vault?add=flight`);
  });

  it("the page itself no longer says bookings come next", async () => {
    const tip = (await page()).find((e) => e.type === BentoManCard)!.props.tip as Record<string, unknown>;
    expect(tip).not.toHaveProperty("lead");
    expect(JSON.stringify(tip)).not.toMatch(/where you.ll sleep/i);
  });
});

describe("the chat on Bookings", () => {
  it("knows it is on Bookings, so an accepted change links to the plan", async () => {
    const els = await page();
    expect(els.find((e) => e.type === Chat)!.props.onBookings).toBe(true);
  });
});

describe("Bookings on a route Bento can't plan days in", () => {
  it("stays calm but never says a day will be planned", async () => {
    db.tier = "stub";
    const els = await page();
    expect(els.find((e) => e.type === VaultCalm)!.props.plannable).toBe(false);
    expect(els.find((e) => e.type === BentoManCard)!.props.tip).toEqual({ tip: copy.vault.bentoMan.calmNotCovered, asks: [] });
  });

  it("a route Bento can plan keeps the usual calm words", async () => {
    const els = await page();
    expect(els.find((e) => e.type === VaultCalm)!.props.plannable).toBe(true);
  });
});

describe("a booking outside the trip's dates, while calm", () => {
  it("says so under it, from the dates the page already has", async () => {
    db.bookings = [{ ...booking, id: "b2", title: "Early stay", startsAt: "2027-02-02T15:00:00Z", endsAt: "2027-02-04T10:00:00Z" }, booking];
    const out = text(await page());
    expect(out.split(copy.vault.outsideTrip).length - 1).toBe(1);
  });
});

describe("outsideTrip: only a booking wholly away from the trip", () => {
  const trip = ["2027-02-12", "2027-02-14"] as const;
  const at = (type: string, startsAt: string | null, endsAt: string | null = null) => ({ type, startsAt, endsAt });
  it("flags a stay whose nights are all before or after the trip", () => {
    expect(outsideTrip(at("accommodation", "2027-02-02T15:00:00Z", "2027-02-04T10:00:00Z"), ...trip)).toBe(true);
    expect(outsideTrip(at("accommodation", "2027-02-20T15:00:00Z", "2027-02-22T10:00:00Z"), ...trip)).toBe(true);
  });
  it("never a booking that overlaps the trip, even in part", () => {
    expect(outsideTrip(at("accommodation", "2027-02-11T15:00:00Z", "2027-02-13T10:00:00Z"), ...trip)).toBe(false);
    expect(outsideTrip(at("accommodation", "2027-02-14T15:00:00Z", "2027-02-16T10:00:00Z"), ...trip)).toBe(false);
  });
  it("never the flights that bring them or take them home", () => {
    // Leaves home the day before arrival, no arrival entered.
    expect(outsideTrip(at("flight", "2027-02-11T22:00:00Z"), ...trip)).toBe(false);
    // Overnight, landing on the first day.
    expect(outsideTrip(at("flight", "2027-02-11T22:00:00Z", "2027-02-12T06:00:00Z"), ...trip)).toBe(false);
    // Leaves on the last day, lands the next.
    expect(outsideTrip(at("flight", "2027-02-14T21:00:00Z", "2027-02-15T09:00:00Z"), ...trip)).toBe(false);
    // Only flights and rides get the day's grace: a stay ending the day
    // before the trip starts, or starting the day after it ends, is outside.
    expect(outsideTrip(at("accommodation", "2027-02-10T15:00:00Z", "2027-02-11T10:00:00Z"), ...trip)).toBe(true);
    expect(outsideTrip(at("accommodation", "2027-02-15T15:00:00Z", "2027-02-16T10:00:00Z"), ...trip)).toBe(true);
    // But a flight a week early is outside.
    expect(outsideTrip(at("flight", "2027-02-04T10:00:00Z"), ...trip)).toBe(true);
  });
  it("never without dates on both sides", () => {
    expect(outsideTrip(at("flight", null), ...trip)).toBe(false);
    expect(outsideTrip(at("accommodation", "2027-02-02T15:00:00Z"), null, null)).toBe(false);
  });
});

describe("the outside-the-trip note only while calm", () => {
  it("isn't shown once a day is planned (the gap cards speak then)", async () => {
    db.bookings = [{ ...booking, id: "b2", title: "Early stay", startsAt: "2027-02-02T15:00:00Z", endsAt: "2027-02-04T10:00:00Z" }];
    db.days = [{ date: "2027-04-10", itinerary_items: [{ place_id: "kyt-kiyomizu" }] }];
    expect(text(await page())).not.toContain(copy.vault.outsideTrip);
  });
});

describe("room for the Ask Bento Man dock", () => {
  it("keeps it under the page's last lines on a phone", async () => {
    const { ROOM_FOR_ASK_DOCK } = await import("../ask-dock");
    const main = (await page()).find((e) => e.type === "main");
    expect(String(main?.props.className).split(/\s+/)).toEqual(expect.arrayContaining(ROOM_FOR_ASK_DOCK.split(" ")));
  });
});
