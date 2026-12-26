import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getUser: vi.fn(), updateUser: vi.fn(), revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw new Error(`redirect:${path}`); } }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: vi.fn(), set: vi.fn(), delete: vi.fn() }) }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getUser: mocks.getUser, updateUser: mocks.updateUser } }) }));

import { setNewsletter } from "../actions";

const answer = (value: string) => { const f = new FormData(); f.set("newsletter", value); return setNewsletter(null, f); };
const signedIn = (newsletter?: unknown) => mocks.getUser.mockResolvedValue({ data: { user: { id: "u1", user_metadata: { newsletter } } } });
const YES = { on: true, at: "2027-01-10T03:00:00.000Z", from: "sign-up", yes: { at: "2027-01-10T03:00:00.000Z", from: "sign-up" } };

describe("Settings → Newsletter", () => {
  beforeEach(() => { vi.resetAllMocks(); mocks.updateUser.mockResolvedValue({ error: null }); });

  it("records a yes given here", async () => {
    signedIn();
    await expect(answer("yes")).resolves.toBe("saved");
    expect(mocks.updateUser).toHaveBeenCalledWith({ data: { newsletter: expect.objectContaining({ on: true, from: "settings" }) } });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/settings/privacy");
  });

  it("stops it, keeping when the yes was given", async () => {
    signedIn(YES);
    await expect(answer("no")).resolves.toBe("saved");
    expect(mocks.updateUser).toHaveBeenCalledWith({ data: { newsletter: expect.objectContaining({ on: false, yes: YES.yes }) } });
  });

  it("leaves the record alone when the answer is already that", async () => {
    signedIn(YES);
    await expect(answer("yes")).resolves.toBe("saved");
    expect(mocks.updateUser).not.toHaveBeenCalled();
    // This page may still show the old answer: it was changed in another tab.
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/settings/privacy");
  });

  it("says so when it couldn't be saved, and ignores an unknown answer", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    signedIn();
    mocks.updateUser.mockResolvedValue({ error: { message: "down" } });
    await expect(answer("yes")).resolves.toBe("failed");
    mocks.updateUser.mockClear();
    await expect(answer("maybe")).resolves.toBe("failed");
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });

  it("sends a signed-out visitor to sign in, then back to the page", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    await expect(answer("yes")).rejects.toThrow("redirect:/sign-in?next=/settings/privacy");
  });
});
