/** Deleting a trip and answering a proposal say so when they didn't work. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/copy";

const mocks = vi.hoisted(() => ({ revalidatePath: vi.fn(), applyProposal: vi.fn(), from: "", answers: {} as Record<string, { data?: unknown; error?: { message: string; name?: string } | null }> }));
vi.mock("next/headers", () => ({ headers: async () => new Headers(mocks.from ? { referer: mocks.from } : {}) }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw new Error(`redirect:${decodeURIComponent(path)}`); } }));
vi.mock("@/lib/bento-man/store.supabase", () => ({ SupabaseStore: class { applyProposal = mocks.applyProposal; setAutoApplyDates = async () => {}; } }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: "u1" } } }) },
    from: () => {
      let op = "read";
      const q: Record<string, unknown> = { then: (ok: (v: unknown) => unknown) => Promise.resolve({ data: null, error: null, ...mocks.answers[op] }).then(ok) };
      for (const k of ["select", "eq", "maybeSingle"]) q[k] = () => q;
      for (const k of ["update", "delete"]) q[k] = () => { op = k; return q; };
      return q;
    },
  }),
}));

import { acceptProposal, rejectProposal, setDatePermission } from "../trips/[id]/actions";
import { deleteTrip } from "../trips/actions";

const TRIP = "11111111-1111-4111-8111-111111111111";
const form = () => {
  const f = new FormData();
  for (const [k, v] of Object.entries({ id: TRIP, tripId: TRIP, messageId: "22222222-2222-4222-8222-222222222222" })) f.set(k, v);
  return f;
};
const p = copy.trip.proposals;
const failed = { data: null, error: { message: "no" } };

beforeEach(() => { vi.clearAllMocks(); mocks.answers = {}; mocks.from = ""; });

describe("deleting a trip", () => {
  it("shows the list again when it worked, or the trip was gone already", async () => {
    await expect(deleteTrip(form())).resolves.toBeUndefined();
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/trips");
  });
  it("says so when it failed", async () => {
    mocks.answers.delete = failed;
    await expect(deleteTrip(form())).rejects.toThrow(`redirect:/trips?error=${copy.db.failed(copy.trips.errors.remove)}`);
  });
  it("takes away the last failure's words once it works", async () => {
    mocks.from = "https://bento.example/trips?error=No";
    await expect(deleteTrip(form())).rejects.toThrow(/^redirect:\/trips$/);
    mocks.from = "https://bento.example/trips";
    await expect(deleteTrip(form())).resolves.toBeUndefined();
  });
  it("doesn't claim either way when the answer never came", async () => {
    mocks.answers.delete = { error: { message: "AbortError: Supabase request timed out after 15000 ms" } };
    await expect(deleteTrip(form())).rejects.toThrow(`redirect:/trips?error=${copy.trips.errors.removeUnknown}`);
  });
});

describe("answering a proposal", () => {
  it("accept: a failed read is never called answered, and applies nothing", async () => {
    mocks.answers.read = failed;
    await expect(acceptProposal(form())).rejects.toThrow(p.readFailed);
    expect(mocks.applyProposal).not.toHaveBeenCalled();
    mocks.answers.read = { data: null };
    await expect(acceptProposal(form())).rejects.toThrow(p.answered);
  });
  it("reject: says when it wasn't saved, and when it was answered already", async () => {
    mocks.answers.update = { data: [{ id: "m" }] };
    await expect(rejectProposal(form())).resolves.toBeUndefined();
    mocks.answers.update = failed;
    await expect(rejectProposal(form())).rejects.toThrow(p.rejectFailed);
    mocks.answers.update = { data: [] };
    await expect(rejectProposal(form())).rejects.toThrow(p.answered);
  });
  it("accept, and the date permission: take away the last failure's words once they work", async () => {
    mocks.from = `https://bento.example/trips/${TRIP}?day=2027-04-02&error=No`;
    const clean = new RegExp(`^redirect:/trips/${TRIP}\\?day=2027-04-02$`);
    mocks.answers.read = { data: { proposed_diff: { summary: "s", days: [] } } };
    await expect(acceptProposal(form())).rejects.toThrow(clean);
    expect(mocks.applyProposal).toHaveBeenCalledOnce();
    const allow = form();
    allow.set("allow", "on");
    await expect(setDatePermission(allow)).rejects.toThrow(clean);
    mocks.from = "";
    await expect(acceptProposal(form())).resolves.toBeUndefined();
  });
  it("reject: takes away the last failure's words once it works, and stays on the day", async () => {
    mocks.answers.update = { data: [{ id: "m" }] };
    mocks.from = `https://bento.example/trips/${TRIP}?day=2027-04-02&error=No`;
    await expect(rejectProposal(form())).rejects.toThrow(new RegExp(`^redirect:/trips/${TRIP}\\?day=2027-04-02$`));
    // The same chat is on the bookings page.
    mocks.from = `https://bento.example/trips/${TRIP}/vault?error=No`;
    await expect(rejectProposal(form())).rejects.toThrow(new RegExp(`^redirect:/trips/${TRIP}/vault$`));
    for (const other of ["https://bento.example/trips/other?error=No", "not an address"]) {
      mocks.from = other;
      await expect(rejectProposal(form())).resolves.toBeUndefined();
    }
  });
});
