import { beforeEach, describe, expect, it, vi } from "vitest";

const TRIP = "11111111-1111-4111-8111-111111111111";
const MSG = "22222222-2222-4222-8222-222222222222";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(), revalidatePath: vi.fn(), applyProposal: vi.fn(), parseProposal: vi.fn(), setAutoApplyDates: vi.fn(),
  citiesBefore: 0,
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw new Error(`redirect:${path}`); } }));
vi.mock("@/lib/bento-man/diff", () => ({ parseProposal: mocks.parseProposal }));
vi.mock("@/lib/bento-man/store.supabase", () => ({
  SupabaseStore: class { applyProposal = mocks.applyProposal; setAutoApplyDates = mocks.setAutoApplyDates; },
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: mocks.getUser },
    from: (table: string) => {
      // A chain that ignores filters: each table answers one way.
      const chain = {
        select: () => chain,
        eq: () => chain,
        maybeSingle: async () => ({ data: { proposed_diff: {} } }),
        then: (ok: (v: unknown) => unknown) => ok(table === "trip_cities" ? { count: mocks.citiesBefore, error: null } : { data: null, error: null }),
      };
      return chain;
    },
  }),
}));

import { acceptProposal } from "../trips/[id]/actions";
import { copy } from "@/copy";

const form = (extra: Record<string, string> = {}) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(extra)) f.set(k, v);
  f.set("tripId", TRIP);
  f.set("messageId", MSG);
  return f;
};
const route = { kind: "route", before: [], after: [], summary: "", verdict: "fine", arithmetic: "" };

beforeEach(() => {
  vi.resetAllMocks();
  mocks.getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
  mocks.applyProposal.mockResolvedValue(undefined);
  mocks.citiesBefore = 0;
});

describe("acceptProposal: where the traveller lands", () => {
  it("opens Bookings after the trip's first route", async () => {
    mocks.parseProposal.mockReturnValue({ summary: "", route, days: [] });
    await expect(acceptProposal(form())).rejects.toThrow(`redirect:/trips/${TRIP}/vault?welcome=1&accepted=${MSG}`);
    expect(mocks.applyProposal).toHaveBeenCalled();
    expect(mocks.revalidatePath).toHaveBeenCalledWith(`/trips/${TRIP}/vault`);
  });

  it("stays on the plan when the trip already had a route", async () => {
    mocks.citiesBefore = 2;
    mocks.parseProposal.mockReturnValue({ summary: "", route, days: [] });
    await expect(acceptProposal(form())).resolves.toBeUndefined();
  });

  it("stays on the plan for a proposal with no route (days only)", async () => {
    mocks.parseProposal.mockReturnValue({ summary: "", days: [] });
    await expect(acceptProposal(form())).resolves.toBeUndefined();
  });

  it("still opens Bookings, refreshed, when only saving the date preference failed", async () => {
    const dates = { kind: "dates", before: {}, after: {}, summary: "" };
    mocks.parseProposal.mockReturnValue({ summary: "", route, dates, days: [] });
    mocks.setAutoApplyDates.mockRejectedValue(new Error("down"));
    await expect(acceptProposal(form({ remember: "on" }))).rejects.toThrow(`redirect:/trips/${TRIP}/vault?welcome=1&accepted=${MSG}&error=`);
    expect(mocks.revalidatePath).toHaveBeenCalledWith(`/trips/${TRIP}`);
    expect(mocks.revalidatePath).toHaveBeenCalledWith(`/trips/${TRIP}/vault`);
  });

  it("does not open Bookings when applying failed", async () => {
    mocks.parseProposal.mockReturnValue({ summary: "", route, days: [] });
    mocks.applyProposal.mockRejectedValue(new Error("moved"));
    await expect(acceptProposal(form())).rejects.toThrow(`redirect:/trips/${TRIP}?error=`);
  });

  for (const [name, sentence] of [["stale", () => copy.trip.proposals.staleDay], ["unknown-outcome", () => copy.trip.proposals.outcomeUnknown]] as const) {
    it(`shows the ${name} sentence on its own and refreshes both pages that show the card`, async () => {
      mocks.parseProposal.mockReturnValue({ summary: "", days: [] });
      expect(sentence()).toEqual(expect.any(String));
      mocks.applyProposal.mockRejectedValue(new Error(sentence()));
      const thrown = await acceptProposal(form()).then(() => null, (e: Error) => e.message);
      expect(thrown).toBe(`redirect:/trips/${TRIP}?error=${encodeURIComponent(sentence())}`);
      expect(mocks.revalidatePath).toHaveBeenCalledWith(`/trips/${TRIP}`);
      expect(mocks.revalidatePath).toHaveBeenCalledWith(`/trips/${TRIP}/vault`);
    });
  }
});

describe("accepting when the database didn't answer in time", () => {
  it("never shows the raw timeout text", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: "user-id" } } });
    mocks.parseProposal.mockReturnValue({ summary: "", days: [] });
    // A read inside applyProposal timed out: PostgREST's error object.
    mocks.applyProposal.mockRejectedValue(Object.assign(new Error("AbortError: Supabase request timed out after 10000 ms"), { code: "" }));
    const thrown = await acceptProposal(form()).then(() => null, (e: Error) => e.message);
    expect(thrown).toBe(`redirect:/trips/${TRIP}?error=${encodeURIComponent(copy.trip.proposals.notApplied(copy.trip.proposals.notAppliedUnknown))}`);
    expect(decodeURIComponent(thrown!)).not.toContain("AbortError");
  });
});
