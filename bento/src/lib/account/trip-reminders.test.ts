import { describe, expect, it, vi } from "vitest";
import { readTripReminders, REMINDER_OFFER_KEY } from "./trip-reminders";

function db(result: { data: unknown; error: unknown }) {
  const maybeSingle = vi.fn(async () => result);
  const eq = vi.fn(() => ({ maybeSingle }));
  const select = vi.fn(() => ({ eq }));
  const from = vi.fn(() => ({ select }));
  return { client: { from } as never, from, select, eq };
}

describe("readTripReminders", () => {
  it("reads the account's own answer: off until they said yes", async () => {
    const none = db({ data: null, error: null });
    await expect(readTripReminders(none.client, "u1")).resolves.toEqual({ on: false });
    expect(none.from).toHaveBeenCalledWith("trip_reminder_choices");
    expect(none.select).toHaveBeenCalledWith("enabled");
    expect(none.eq).toHaveBeenCalledWith("user_id", "u1");
    await expect(readTripReminders(db({ data: { enabled: true }, error: null }).client, "u1")).resolves.toEqual({ on: true });
    await expect(readTripReminders(db({ data: { enabled: false }, error: null }).client, "u1")).resolves.toEqual({ on: false });
  });

  it("is null, so nothing is shown or offered, before 0062 is applied or when it can't be read", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    for (const code of ["42P01", "PGRST205", "500"]) {
      await expect(readTripReminders(db({ data: null, error: { code, message: "x" } }).client, "u1")).resolves.toBeNull();
    }
    warn.mockRestore();
  });

  it("keeps the offer's 'No thanks' with the trip's other dismissals, never as a gap", () => {
    expect(REMINDER_OFFER_KEY).toBe("reminders:offer");
  });
});
