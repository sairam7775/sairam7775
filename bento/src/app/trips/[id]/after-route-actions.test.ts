/** The chat's one bookings question after a first route: either answer is
 *  kept once for the trip, then "Add a booking" opens the form on Bookings
 *  and "Not yet" stays on the plan, where the chat goes on to the places. */
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  getUser: vi.fn(),
  tripMaybeSingle: vi.fn(),
  upsert: vi.fn(),
  revalidatePath: vi.fn(),
  clearError: vi.fn(),
}));

vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw new Error(`redirect:${path}`); } }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidatePath }));
vi.mock("@/lib/clear-error", () => ({ clearError: m.clearError }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: m.getUser },
    from: (table: string) => table === "trips"
      ? { select: () => ({ eq: () => ({ maybeSingle: m.tripMaybeSingle }) }) }
      : table === "gap_dismissals"
        ? { upsert: m.upsert }
        : (() => { throw new Error(`unexpected table ${table}`); })(),
  }),
}));

const { answerBookingsAsk } = await import("./after-route-actions");
const { BOOKINGS_ASKED_KEY } = await import("@/lib/trips/after-route");

const TRIP = "11111111-1111-4111-8111-111111111111";
const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [k, v] of Object.entries(fields)) data.set(k, v);
  return data;
};

beforeEach(() => {
  vi.resetAllMocks();
  m.getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
  m.tripMaybeSingle.mockResolvedValue({ data: { id: TRIP }, error: null });
  m.upsert.mockResolvedValue({ error: null });
});

describe("answerBookingsAsk", () => {
  it("'Not yet' keeps the answer under its own key and stays on the plan", async () => {
    await answerBookingsAsk(form({ tripId: TRIP, answer: "skip" }));
    expect(m.upsert).toHaveBeenCalledWith({ trip_id: TRIP, gap_key: BOOKINGS_ASKED_KEY, note: null }, { onConflict: "trip_id,gap_key" });
    expect(m.revalidatePath).toHaveBeenCalledWith(`/trips/${TRIP}`);
    expect(m.clearError).toHaveBeenCalledWith(`/trips/${TRIP}`);
  });

  it("'Add a booking' keeps the answer too, then opens the form on Bookings, already open", async () => {
    await expect(answerBookingsAsk(form({ tripId: TRIP, answer: "add" }))).rejects.toThrow(`redirect:/trips/${TRIP}/vault?add=flight#add-booking`);
    expect(m.upsert).toHaveBeenCalledWith({ trip_id: TRIP, gap_key: BOOKINGS_ASKED_KEY, note: null }, { onConflict: "trip_id,gap_key" });
  });

  it("refuses anything but the two answers, and any key sent from the page", async () => {
    await expect(answerBookingsAsk(form({ tripId: TRIP, answer: "maybe" }))).rejects.toThrow(/redirect:\/trips\//);
    await answerBookingsAsk(form({ tripId: TRIP, answer: "skip", gapKey: "arrival:visa" }));
    expect(m.upsert).toHaveBeenCalledTimes(1);
    expect(m.upsert.mock.calls[0][0].gap_key).toBe(BOOKINGS_ASKED_KEY);
  });

  it("sends the signed-out to sign in and someone else's trip to their trips, writing nothing", async () => {
    m.getUser.mockResolvedValueOnce({ data: { user: null } });
    await expect(answerBookingsAsk(form({ tripId: TRIP, answer: "skip" }))).rejects.toThrow(/redirect:\/sign-in/);
    m.tripMaybeSingle.mockResolvedValueOnce({ data: null, error: null });
    await expect(answerBookingsAsk(form({ tripId: TRIP, answer: "skip" }))).rejects.toThrow("redirect:/trips");
    expect(m.upsert).not.toHaveBeenCalled();
  });

  it("stays on the plan with a sentence when the trip couldn't be read, instead of leaving for the trips list", async () => {
    m.tripMaybeSingle.mockResolvedValueOnce({ data: null, error: { code: "57014", message: "timeout" } });
    await expect(answerBookingsAsk(form({ tripId: TRIP, answer: "skip" }))).rejects.toThrow(new RegExp(`redirect:/trips/${TRIP}\\?error=`));
    expect(m.upsert).not.toHaveBeenCalled();
  });

  it("says so when the answer couldn't be kept, on the plan", async () => {
    m.upsert.mockResolvedValueOnce({ error: { code: "42501", message: "rls" } });
    await expect(answerBookingsAsk(form({ tripId: TRIP, answer: "add" }))).rejects.toThrow(new RegExp(`redirect:/trips/${TRIP}\\?error=`));
    expect(m.revalidatePath).not.toHaveBeenCalled();
  });
});
