/** What each page does with a read that failed: never "nothing there". */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { isValidElement, type ReactNode } from "react";
import { copy } from "@/copy";
import { bookingsBarLine } from "@/lib/vault/bookings-bar";

type Answer = { data?: unknown; error?: { message: string } | null; count?: number };
const at = vi.hoisted(() => ({ answers: {} as Record<string, unknown> }));
vi.mock("react", async (real) => ({ ...(await real<typeof import("react")>()), useEffect: () => {} }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined, getAll: () => [] }), headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => { throw new Error(`redirect:${to}`); },
  notFound: () => { throw new Error("404"); },
  useRouter: () => ({}), usePathname: () => "/", useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: "u1", email: "a@example.com", user_metadata: {} } } }) },
    rpc: async () => ({ data: null, error: null }),
    from: (table: string) => {
      const q: Record<string, unknown> = {};
      let one = false;
      for (const k of ["select", "eq", "in", "is", "not", "gte", "lte", "order", "limit", "range"]) q[k] = () => q;
      for (const k of ["single", "maybeSingle"]) q[k] = () => { one = true; return q; };
      q.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data: one ? null : [], error: null, count: 0, ...(at.answers[table] as Answer) }).then(ok);
      return q;
    },
  }),
}));

vi.mock("@/lib/vault/store", async (real) => {
  const was = await real<typeof import("@/lib/vault/store")>();
  return { ...was, gapsFrom: (async (...a: Parameters<typeof was.gapsFrom>) => ({ ...(await was.gapsFrom(...a)), ...(at.answers.report as object) })) as typeof was.gapsFrom };
});

import ErrorPage from "../error";
import GlobalError from "../global-error";
import { ErrorNote } from "../(auth)/ui";
import Trips from "../trips/page";
import TripPage from "../trips/[id]/page";
import { TripReviewCard } from "../trips/[id]/trip-review";
import PrintPlan from "../trips/[id]/print/page";
import VaultPage from "../trips/[id]/vault/page";
import { GapList } from "../trips/[id]/vault/gap-cards";
import { BookingsBar } from "../trips/[id]/bookings-bar";

const ID = "11111111-1111-4111-8111-111111111111";
const down: Answer = { data: null, error: { message: "database down" } };
const trip: Answer = { data: { id: ID, title: "T", start_date: "2027-04-01", end_date: "2027-04-03", party_size: 1, status: "planning" } };
const props = (search: Record<string, string> = {}) => ({ params: Promise.resolve({ id: ID }), searchParams: Promise.resolve(search) }) as never;
const set = (answers: Record<string, Answer>) => { at.answers = answers; };

/** Every element of a page's own tree (components aren't opened). */
function* all(node: ReactNode): Generator<{ type: unknown; props: Record<string, unknown> }> {
  if (Array.isArray(node)) for (const n of node) yield* all(n);
  else if (isValidElement<Record<string, unknown>>(node)) {
    yield node as never;
    yield* all(node.props.children as ReactNode);
  }
}
const find = (tree: ReactNode, type: unknown) => [...all(tree)].find((e) => e.type === type);

beforeEach(() => set({}));

describe("the trips list", () => {
  it("fails, rather than looking empty, when it can't be read", async () => {
    set({ trips: down });
    await expect(Trips(props())).rejects.toMatchObject({ message: "database down" });
  });
  it("asks how an ended trip went, unless it can't tell whether that was answered", async () => {
    const ended = { trips: { data: [{ ...(trip.data as object), start_date: "2026-04-01", end_date: "2026-04-03" }] }, trip_cities: { data: [{ trip_id: ID }], count: 1 } };
    const asks = async () => [...all(await Trips(props()))].some((e) => e.props.href === `/trips/${ID}#review`);
    set(ended);
    expect(await asks()).toBe(true);
    set({ ...ended, trip_reviews: down });
    expect(await asks()).toBe(false);
  });
  it("shows what went wrong with the last delete", async () => {
    expect(find(await Trips(props({ error: "Not deleted" })), ErrorNote)?.props.message).toBe("Not deleted");
  });
});

describe("the bookings page", () => {
  it("is a 404 only for a trip that isn't there", async () => {
    await expect(VaultPage(props())).rejects.toThrow("404");
    set({ trips: down });
    await expect(VaultPage(props())).rejects.toMatchObject({ message: "database down" });
  });
  it("says it couldn't check when the planned days can't be read", async () => {
    // A planned day, so the page isn't calm (nothing to book yet) to begin with.
    set({ trips: trip, itinerary_days: { data: [{ date: "2027-04-01", itinerary_items: [{ place_id: "kyt-kiyomizu" }] }] } });
    expect(find(await VaultPage(props()), GapList)?.props.incomplete).toBe(false);
    set({ trips: trip, itinerary_days: down });
    expect(find(await VaultPage(props()), GapList)?.props.incomplete).toBe(true);
  });
  it("never shows an empty conversation for one it couldn't read", async () => {
    set({ trips: trip, chat_messages: down });
    await expect(VaultPage(props())).rejects.toMatchObject({ message: "database down" });
  });
});

describe("the plan", () => {
  const route = [{ city_id: "kyoto-city", nights: 2, sort_order: 0, arrive_date: "2027-04-01", depart_date: "2027-04-03", cities: { name: "Kyoto", coverage_tier: "deep" } }];
  it("never says every booking is made when it couldn't check", async () => {
    const report = { gaps: [], blocking: 0, incomplete: true };
    set({ trips: trip, trip_cities: { data: route }, report: report as Answer });
    // The bookings bar is its own component: opened here to read its words.
    const opened = (e: { type: unknown; props: Record<string, unknown> }) => (e.type === BookingsBar ? [e, ...all(BookingsBar(e.props as never))] : [e]);
    const words = [...all(await TripPage(props()))].flatMap(opened).flatMap((e) => [e.props.children].flat()).filter((c) => typeof c === "string");
    expect(words).toContain(bookingsBarLine({ ...report, coveredNights: 0, totalNights: 2 } as never));
  });
  it("fails, rather than looking unshared, when its link can't be read", async () => {
    set({ trips: trip, trip_cities: { data: route }, trip_shares: down });
    await expect(TripPage(props())).rejects.toMatchObject({ message: "database down" });
  });
  it("asks how it went, unless it can't tell whether that was answered", async () => {
    const ended = { trips: { data: { ...(trip.data as object), start_date: "2026-04-01", end_date: "2026-04-03" } }, trip_cities: { data: route } };
    set(ended);
    expect(find(await TripPage(props()), TripReviewCard)).toBeDefined();
    set({ ...ended, trip_reviews: down });
    expect(find(await TripPage(props()), TripReviewCard)).toBeUndefined();
  });
});

describe("the download", () => {
  it("is a 404 only for a trip that isn't there", async () => {
    await expect(PrintPlan(props())).rejects.toThrow("404");
    set({ trips: down });
    await expect(PrintPlan(props())).rejects.toMatchObject({ message: "database down" });
  });
  it("never prints the private address because the shared one couldn't be read", async () => {
    set({ trips: trip, trip_shares: down });
    await expect(PrintPlan(props())).rejects.toMatchObject({ message: "database down" });
  });
});

describe("Try again", () => {
  it.each([["a page", ErrorPage], ["the whole app", GlobalError]])("reads again, for %s", (_, Page) => {
    const retry = vi.fn();
    const tree = (Page as (p: unknown) => ReactNode)({ error: new Error("x"), retry, reset: () => {} });
    (find(tree, "button")!.props.onClick as () => void)();
    expect(retry).toHaveBeenCalledOnce();
    expect(find(tree, "button")!.props.children).toBe(copy.common.tryAgain);
  });
  // It also follows a save that worked, when the page after it can't be read.
  it("never says nothing was changed", () => {
    for (const { body } of [copy.status.error, copy.status.globalError]) expect(body).not.toMatch(/nothing|not changed|wasn.t changed/i);
  });
});
