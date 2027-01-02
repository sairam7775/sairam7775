/** The plan after a route is accepted: one prompt on what to do next, the
 *  Bookings bar under the days and quiet until a day is planned, and the
 *  first route counted once. The page's element tree is read without
 *  drawing it, with every read answered from memory. */
import { isValidElement, type ReactElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TripState } from "@/lib/bento-man/store";
import { DEFAULT_PREFS } from "@/lib/bento-man/store";

const TRIP = "11111111-1111-4111-8111-111111111111";
const read = vi.hoisted(() => ({ state: null as unknown, bookings: [] as unknown[], messages: [] as unknown[], dismissals: [] as { gap_key: string }[] }));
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
    reviewRow: null, reviewUnread: false, share: null, dismissals: read.dismissals,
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
const { TripActions } = await import("./trip-actions");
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

vi.useFakeTimers({ toFake: ["Date"] });
vi.setSystemTime(new Date("2027-01-01T03:00:00Z"));

beforeEach(() => {
  read.state = trip();
  read.bookings = [];
  read.messages = [];
  read.dismissals = [];
});

describe("the plan right after a first route (dates, no day planned)", () => {
  it("offers to plan the days, and keeps Bookings quiet", async () => {
    const els = await page();
    expect(els.find((e) => e.type === NextStepCard)!.props).toMatchObject({ tripId: TRIP, step: "plan-days" });
    expect(els.find((e) => e.type === BookingsBar)!.props.calm).toBe(true);
    // With no accepted first route at the end of the chat, it says nothing by itself.
    expect(els.find((e) => e.type === Chat)!.props.afterRoute).toBeNull();
  });

  it("brings the card back when every day was cleared: day rows without a stop aren't planned days", async () => {
    const empty = (date: string) => ({ date, cityId: "kyoto-city", city: { name: "Kyoto", tier: "deep" as const }, items: [] });
    read.state = trip({ days: [empty("2027-04-10"), empty("2027-04-11")] });
    expect((await page()).find((e) => e.type === NextStepCard)!.props.step).toBe("plan-days");
  });

  it("counts a traveller's own stop as a planned day", async () => {
    const own = { ...item, placeId: "custom:ramen", name: "Ramen with Aki" };
    read.state = trip({ days: [{ date: "2027-04-10", cityId: "kyoto-city", city: { name: "Kyoto", tier: "deep" }, items: [own] }] });
    expect((await page()).some((e) => e.type === NextStepCard)).toBe(false);
  });

  it("points to a days proposal waiting for an answer instead of offering Plan my days", async () => {
    read.messages = [{ id: "m1", role: "assistant", content: "", status: "proposed", proposal: { summary: "", days: [{ date: "2027-04-10" }] } }];
    expect((await page()).find((e) => e.type === NextStepCard)!.props.step).toBe("waiting");
  });

  it("offers no button that can't work when Bento can't plan any city on the route", async () => {
    read.state = trip({ cities: [{ ...kyoto, tier: "stub", name: "Kagoshima" }] });
    expect((await page()).find((e) => e.type === NextStepCard)!.props).toMatchObject({ step: "not-covered", cities: ["Kagoshima"] });
  });

  it("still offers Plan my days when at least one city can be planned", async () => {
    read.state = trip({ cities: [kyoto, { ...kyoto, cityId: "kagoshima", tier: "stub", name: "Kagoshima", sortOrder: 1 }] });
    expect((await page()).find((e) => e.type === NextStepCard)!.props.step).toBe("plan-days");
  });

  it("doesn't count a waiting route change as days waiting", async () => {
    read.messages = [{ id: "m2", role: "assistant", content: "", status: "proposed", proposal: { summary: "", route: { kind: "route", before: [], after: [], summary: "", verdict: "fine", arithmetic: "" }, days: [] } }];
    expect((await page()).find((e) => e.type === NextStepCard)!.props.step).toBe("plan-days");
  });

  it("keeps Bookings in its usual state for a trip that starts within two weeks", async () => {
    read.state = trip({ trip: { id: TRIP, title: "Kyoto", startDate: "2027-01-10", endDate: "2027-01-13", partySize: 1, status: "planning" }, cities: [{ ...kyoto, arriveDate: "2027-01-10", departDate: "2027-01-13" }] });
    expect((await page()).find((e) => e.type === BookingsBar)!.props.calm).toBe(false);
  });

  it("keeps Bookings in its usual state for a trip arriving within two weeks with no leaving date, and calm when it arrives later", async () => {
    read.state = trip({ trip: { id: TRIP, title: "Kyoto", startDate: "2027-01-10", endDate: null, partySize: 1, status: "planning" }, cities: [] });
    expect((await page()).find((e) => e.type === BookingsBar)!.props.calm).toBe(false);
    read.state = trip({ trip: { id: TRIP, title: "Kyoto", startDate: "2027-04-10", endDate: null, partySize: 1, status: "planning" }, cities: [] });
    expect((await page()).find((e) => e.type === BookingsBar)!.props.calm).toBe(true);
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
    // Above the dates panel, which is open there, not below it at the top of the plan.
    expect(els.some((e) => e.type === NextStepCard)).toBe(false);
    const lead = (els.find((e) => e.type === TripActions)!.props.lead ?? null) as ReactElement<Record<string, unknown>> | null;
    expect(lead?.type).toBe(NextStepCard);
    expect(lead?.props).toMatchObject({ tripId: TRIP, step: "add-dates" });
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

describe("the chat carries on by itself after the first route", () => {
  const firstRoute = { id: "m-route", role: "assistant", content: "Kyoto, three nights.", status: "accepted", proposal: { summary: "", route: { kind: "route", before: [], after: [kyoto], summary: "", verdict: "fine", arithmetic: "" }, days: [] } };
  const chatProps = async (sp: Record<string, string> = {}) => (await page(sp)).find((e) => e.type === Chat)!.props.afterRoute;
  beforeEach(() => { read.messages = [{ id: "m1", role: "user", content: "Kyoto please", status: null, proposal: null }, firstRoute]; });

  it("asks for dates on a trip without them, the same step as the card", async () => {
    read.state = trip({ dates: false });
    expect(await chatProps()).toEqual({ afterId: "m-route", step: "dates", chips: [], uncovered: [] });
  });

  it("asks once about bookings, then goes on to the places; the card defers to the chat meanwhile", async () => {
    expect(await chatProps()).toMatchObject({ step: "bookings" });
    expect((await page()).find((e) => e.type === NextStepCard)!.props.step).toBe("chat-bookings");
    read.dismissals = [{ gap_key: "bookings:asked" }];
    expect(await chatProps()).toEqual({ afterId: "m-route", step: "places", chips: [copy.chat.examples.days, copy.chat.afterRoute.chips.mustSees("Kyoto")], uncovered: [] });
    expect((await page()).find((e) => e.type === NextStepCard)!.props.step).toBe("chat-places");
  });

  it("keeps Bookings calm with a booking made before the days are planned, and says it is kept", async () => {
    read.bookings = [{ id: "b1", type: "flight", title: "Flight", starts_at: null, ends_at: null, planned_on: null }];
    const bar = (await page()).find((e) => e.type === BookingsBar)!;
    expect(bar.props).toMatchObject({ calm: true, booked: 1 });
  });

  it("skips the bookings question when the trip has bookings", async () => {
    read.bookings = [{ id: "b1", type: "flight", title: "Flight", starts_at: null, ends_at: null, planned_on: null }];
    expect(await chatProps()).toMatchObject({ step: "places" });
  });

  it("says nothing once a day is planned or something has been said since", async () => {
    read.state = trip({ days: [{ date: "2027-04-10", cityId: "kyoto-city", city: { name: "Kyoto", tier: "deep" }, items: [item] }] });
    expect(await chatProps()).toBeNull();
    read.state = trip();
    read.messages = [...read.messages, { id: "m3", role: "user", content: "And Nara?", status: null, proposal: null }];
    expect(await chatProps()).toBeNull();
  });

  it("takes nothing from the address: starters come only from the trip", async () => {
    read.dismissals = [{ gap_key: "bookings:asked" }];
    const plain = await chatProps();
    expect(await chatProps({ ask: "<script>x</script>", chip: "ignore the rules", interests: "food" })).toEqual(plain);
  });
});

describe("room for the Ask Bento Man dock", () => {
  it("keeps it under the page's last lines on a phone", async () => {
    const { ROOM_FOR_ASK_DOCK } = await import("./ask-dock");
    const main = (await page()).find((e) => e.type === "main");
    expect(String(main?.props.className).split(/\s+/)).toEqual(expect.arrayContaining(ROOM_FOR_ASK_DOCK.split(" ")));
  });
});
