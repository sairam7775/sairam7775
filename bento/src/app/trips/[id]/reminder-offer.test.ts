import { beforeEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/copy";

const mocks = vi.hoisted(() => ({ getUser: vi.fn(), rpc: vi.fn(), revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw new Error(`redirect:${path}`); } }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getUser: mocks.getUser }, rpc: mocks.rpc }) }));

import { turnOnTripReminders } from "./reminder-actions";
import { reminderOfferShown } from "@/lib/account/trip-reminders";

const TRIP = "11111111-1111-4111-8111-111111111111";
const form = (fields: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(fields)) f.set(k, v); return f; };

describe("the offer on a trip page", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
    mocks.rpc.mockResolvedValue({ data: true, error: null });
  });

  it("turns reminders on only when pressed, recording the trip page and the words shown, and stays on the day", async () => {
    await expect(turnOnTripReminders(form({ tripId: TRIP, day: "2027-03-09" }))).rejects.toThrow(`redirect:/trips/${TRIP}?day=2027-03-09&note=reminders-on`);
    expect(mocks.rpc).toHaveBeenCalledWith("set_trip_reminders", { p_on: true, p_from: "trip", p_wording: copy.tripReminders.consent });
    expect(mocks.revalidatePath).toHaveBeenCalledWith(`/trips/${TRIP}`);
  });

  it("says so when it couldn't be saved, and refuses a bad trip id", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "down" } });
    await expect(turnOnTripReminders(form({ tripId: TRIP }))).rejects.toThrow(`redirect:/trips/${TRIP}?${new URLSearchParams({ error: copy.tripReminders.failed })}`);
    mocks.rpc.mockClear();
    await expect(turnOnTripReminders(form({ tripId: "not-a-trip" }))).rejects.toThrow("redirect:/trips");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("is offered only where it is natural: reminders off, the trip dated and more than a day away, not waved away", () => {
    const base = { reminders: { on: false }, start: "2027-03-10", today: "2027-03-01", dismissed: new Set<string>() };
    expect(reminderOfferShown(base)).toBe(true);
    expect(reminderOfferShown({ ...base, reminders: { on: true } })).toBe(false);
    expect(reminderOfferShown({ ...base, reminders: null })).toBe(false);
    expect(reminderOfferShown({ ...base, start: null })).toBe(false);
    expect(reminderOfferShown({ ...base, start: "2027-03-02" })).toBe(false);
    expect(reminderOfferShown({ ...base, dismissed: new Set(["reminders:offer"]) })).toBe(false);
  });
});
