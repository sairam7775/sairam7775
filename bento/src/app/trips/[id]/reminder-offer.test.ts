import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/copy";

const mocks = vi.hoisted(() => ({ getUser: vi.fn(), rpc: vi.fn(), revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw new Error(`redirect:${path}`); } }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getUser: mocks.getUser }, rpc: mocks.rpc }) }));

import { turnOnTripReminders } from "./reminder-actions";
import { reminderOffer } from "@/lib/account/trip-reminders";

const TRIP = "11111111-1111-4111-8111-111111111111";
const form = (fields: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(fields)) f.set(k, v); return f; };

afterEach(() => vi.unstubAllEnvs());

describe("the offer on a trip page", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("BENTO_TRIP_REMINDERS", "on");
    mocks.getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
    mocks.rpc.mockResolvedValue({ data: true, error: null });
  });

  it("turns reminders on only when pressed, recording the trip page and the words shown, and stays on the day", async () => {
    await expect(turnOnTripReminders(form({ tripId: TRIP, day: "2027-03-09" }))).rejects.toThrow(`redirect:/trips/${TRIP}?day=2027-03-09&note=reminders-on`);
    expect(mocks.rpc).toHaveBeenCalledWith("set_trip_reminders", { p_on: true, p_from: "trip", p_wording_key: "consent-v1" });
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

  it("refuses while sending is off", async () => {
    vi.stubEnv("BENTO_TRIP_REMINDERS", "");
    await expect(turnOnTripReminders(form({ tripId: TRIP }))).rejects.toThrow(`redirect:/trips/${TRIP}?${new URLSearchParams({ error: copy.tripReminders.failed })}`);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("is offered only where it is natural: reminders off, the trip dated and more than a day away, not waved away", () => {
    const base = { reminders: { on: false }, start: "2027-03-10", today: "2027-03-01", dismissed: new Set<string>(), justTurnedOn: false };
    expect(reminderOffer(base)).toEqual({ show: "offer" });
    expect(reminderOffer({ ...base, reminders: { on: true } })).toBeNull();
    expect(reminderOffer({ ...base, reminders: null })).toBeNull();
    expect(reminderOffer({ ...base, start: null })).toBeNull();
    expect(reminderOffer({ ...base, start: "2027-03-02" })).toBeNull();
    expect(reminderOffer({ ...base, dismissed: new Set(["reminders:offer"]) })).toBeNull();
  });

  it("after turning them on, says what will really come, and only if they really are on", () => {
    const on = { reminders: { on: true }, today: "2027-03-01", dismissed: new Set<string>(), justTurnedOn: true };
    expect(reminderOffer({ ...on, start: "2027-03-10" })).toEqual({ show: "done", coming: "both" });
    expect(reminderOffer({ ...on, start: "2027-03-05" })).toEqual({ show: "done", coming: "both" });
    // Three days away or less: the next daily run may already be past the week reminder's window.
    expect(reminderOffer({ ...on, start: "2027-03-04" })).toEqual({ show: "done", coming: "eve" });
    expect(reminderOffer({ ...on, start: "2027-03-03" })).toEqual({ show: "done", coming: "eve" });
    // The address says it was turned on, but it isn't (another tab, a failed save): the offer again.
    expect(reminderOffer({ ...on, reminders: { on: false }, start: "2027-03-10" })).toEqual({ show: "offer" });
    expect(copy.tripReminders.offer.done("both")).toMatch(/week before/);
    expect(copy.tripReminders.offer.done("eve")).not.toMatch(/week/);
  });
});
