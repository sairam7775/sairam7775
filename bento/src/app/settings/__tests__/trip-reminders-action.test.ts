import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getUser: vi.fn(), rpc: vi.fn(), revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw new Error(`redirect:${path}`); } }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: vi.fn(), set: vi.fn(), delete: vi.fn() }) }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getUser: mocks.getUser }, rpc: mocks.rpc }) }));

import { setTripReminders } from "../actions";

const answer = (value: string) => { const f = new FormData(); f.set("reminders", value); return setTripReminders(null, f); };

afterEach(() => vi.unstubAllEnvs());

describe("Settings → Trip reminders", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("BENTO_TRIP_REMINDERS", "on");
    mocks.getUser.mockResolvedValue({ data: { user: { id: "u1", user_metadata: { newsletter: { on: true } } } } });
    mocks.rpc.mockResolvedValue({ data: true, error: null });
  });

  it("records the answer with the words shown, through the database's own function", async () => {
    await expect(answer("yes")).resolves.toBe("saved");
    expect(mocks.rpc).toHaveBeenCalledWith("set_trip_reminders", { p_on: true, p_from: "settings", p_wording_key: "consent-v1" });
    await expect(answer("no")).resolves.toBe("saved");
    expect(mocks.rpc).toHaveBeenLastCalledWith("set_trip_reminders", { p_on: false, p_from: "settings", p_wording_key: "consent-v1" });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/settings/privacy");
  });

  it("says so when it couldn't be saved, and ignores an unknown answer", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "down" } });
    await expect(answer("yes")).resolves.toBe("failed");
    mocks.rpc.mockClear();
    await expect(answer("maybe")).resolves.toBe("failed");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("refuses while sending is off: nobody can say yes to emails that never come", async () => {
    vi.stubEnv("BENTO_TRIP_REMINDERS", "");
    await expect(answer("yes")).resolves.toBe("failed");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("sends a signed-out visitor to sign in, then back to the page", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    await expect(answer("yes")).rejects.toThrow("redirect:/sign-in?next=/settings/privacy");
  });
});
