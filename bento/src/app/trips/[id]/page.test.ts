/** The plan after a route is accepted: one prompt on what to do next, the
 *  Bookings bar under the days and quiet until a day is planned, and the
 *  first route counted once. The page's element tree is read without
 *  drawing it, with every read answered from memory. */
import { isValidElement, type ReactElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TripState } from "@/lib/bento-man/store";
import { DEFAULT_PREFS } from "@/lib/bento-man/store";

const TRIP = "11111111-1111-4111-8111-111111111111";
const read = vi.hoisted(() => ({ state: null as unknown, bookings: [] as unknown[], messages: [] as unknown[] }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => { throw new Error(`redirect:${to}`); },
  notFound: () => { throw new Error("notFound"); },
}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers({ host: "localhost" }) }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: "u1" } } }) } }) }));
vi.mock("@/lib/bento-man/store.supabase", () => ({ SupabaseStore: class {} }));
vi.mock("./load-trip", () => ({
  readTrip: async () => ({
    state: read.state, chat: { messages: read.messages, cityNames: {}, cityTiers: {} }, bookingRows: read.bookings,
    reviewRow: null, reviewUnread: false, share: null, dismissals: [],
  }),
}));
vi.mock("@/lib/bento-man/trip-view", async (actual) => ({
  ...(await actual<typeof import("@/lib/bento-man/trip-view")>()),
  tripMoves: async () => null, tripTravelDays: async () => null, dayTripRides: async () => null,
}));
vi.mock("@/lib/places/backgrounds", () => ({ loadBackgrounds: async () => new Map(), withBackgrounds: (items: unknown[]) => items }));
vi.mock("@/lib/trips/stop-warnings", () => ({ stopWarningPlaces: async () => null, savedStopWarnings: () => new Map() }));
vi.mock("@/lib/trips/trip-rides", () => ({ tripRides: async () => null }));
vi.mock("@/lib/vault/store", async (actual) => {
  const real = await actual<typeof import("@/lib/vault/store")>();
  const { detectGaps } = await import("@/lib/vault/gaps");
  return { ...real, gapsFrom: async (_db: unknown, src: Parameters<typeof real.gapsFrom>[1], today: string) => ({ ...detectGaps({ ...src, days: undefined, places: [], today, dismissed: new Set(src.dismissed) } as never), incomplete: false }) };
});
vi.mock("./no-undo", () => ({ noUndoUnderstood: async () => true }));
vi.mock("./actions", () => ({ acceptProposal: async () => {}, rejectProposal: async () => {}, setDatePermission: async () => {}, shareTrip: async () => {}, renewShareLink: async () => {}, stopSharing: async () => {}, saveTripReview: async () => {} }));
vi.mock("../actions", () => ({ updateTrip: async () => {} }));

const { default: TripPage } = await import("./page");
const { NextStepCard } = await import("./next-step-card");
const { BookingsBar } = await import("./bookings-bar");
const { DayStrip } = await import("./day-strip");
const { Chat } = await import("./chat");
const { copy } = await import("@/copy");

function elements(node: ReactNode): ReactElement<Record<string, unknown>>[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!isValidElement(node)) return [];
  const el = node as ReactElement<Record<string, unknown>>;
  return [el, ...elements(el.props.children as ReactNode)];
}
const page = async (sp: Record<string, string> = {}) =>
  elements(await TripPage({ params: Promise.resolve({ id: TRIP }), searchParams: Promise.resolve(sp) } as never));

const item = { placeId: "kyt-kiyomizu", name: "Kiyomizu-dera", sortOrder: 0, startMin: 540, durationMin: 60, locked: false, reason: null, reasonTerms: [], arriveMode: null, arriveMinutes: null, arriveDetail: null };
const kyoto = { cityId: "kyoto-city", name: "Kyoto", tier: "deep" as const, nights: 3, sortOrder: 0, budgetBand: null, reason: null, arriveDate: "2027-04-10", departDate: "2027-04-13" };
const trip = (over: Partial<TripState> & { dates?: boolean } = {}): TripState => {
  const { dates = true, ...rest } = over;
  return {
    trip: { id: TRIP, title: "Kyoto", startDate: dates ? "2027-04-10" : null, endDate: dates ? "2027-04-13" : null, partySize: 1, status: "planning" },
    prefs: { ...DEFAULT_PREFS },
    cities: [dates ? kyoto : { ...kyoto, arriveDate: null, departDate: null }],
    days: [],
    pendingProposal: null,
    ...rest,
  };
};

beforeEach(() => {
  read.state = trip();
  read.bookings = [];
  read.messages = [];
});

describe("the plan right after a first route (dates, no day planned)", () => {
  it("offers to plan the days, and keeps Bookings quiet", async () => {
    const els = await page();
    expect(els.find((e) => e.type === NextStepCard)!.props).toEqual({ tripId: TRIP, step: "plan-days" });
    expect(els.find((e) => e.type === BookingsBar)!.props.calm).toBe(true);
  });

  it("puts the Bookings bar under the day strip", async () => {
    const els = await page();
    const strip = els.findIndex((e) => e.type === DayStrip);
    const bar = els.findIndex((e) => e.type === BookingsBar);
    expect(strip).toBeGreaterThan(-1);
    expect(bar).toBeGreaterThan(strip);
  });

  it("fills the chat box with 'Plan my days' from the card's address, without JavaScript", async () => {
    const els = await page({ ask: "plan-days" });
    expect(els.find((e) => e.type === Chat)!.props.ask).toBe(copy.chat.examples.days);
  });
});

describe("the plan with a route and no dates", () => {
  it("asks for the dates first", async () => {
    read.state = trip({ dates: false });
    const els = await page();
    expect(els.find((e) => e.type === NextStepCard)!.props).toEqual({ tripId: TRIP, step: "add-dates" });
  });
});

describe("the plan once a day is planned", () => {
  it("has no prompt, and Bookings shows what's blocking as before", async () => {
    read.state = trip({ days: [{ date: "2027-04-10", cityId: "kyoto-city", city: { name: "Kyoto", tier: "deep" }, items: [item] }] });
    const els = await page();
    expect(els.some((e) => e.type === NextStepCard)).toBe(false);
    expect(els.find((e) => e.type === BookingsBar)!.props.calm).toBe(false);
  });
});
