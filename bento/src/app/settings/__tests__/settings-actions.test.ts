import { beforeEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/copy";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(), updateUser: vi.fn(), signInWithPassword: vi.fn(), maybeSingle: vi.fn(),
  requireAdmin: vi.fn(), cookieGet: vi.fn(), cookieDelete: vi.fn(), cookieSet: vi.fn(), deleteAccountData: vi.fn(), signOut: vi.fn(),
  challengeAndVerify: vi.fn(), authGate: vi.fn(), inPasswordReset: vi.fn(),
}));
vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw new Error(`redirect:${path}`); } }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: mocks.cookieGet, delete: mocks.cookieDelete, set: mocks.cookieSet }),
  headers: async () => new Headers(),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: mocks.getUser, updateUser: mocks.updateUser, signInWithPassword: mocks.signInWithPassword, signOut: mocks.signOut, mfa: { challengeAndVerify: mocks.challengeAndVerify } },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.maybeSingle }) }) }),
  }),
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/account/delete", () => ({ deleteAccountData: mocks.deleteAccountData, postHogDeleter: vi.fn() }));
vi.mock("@/lib/guards/auth-limit", async (original) => ({ ...(await original<object>()), authGate: mocks.authGate }));
vi.mock("@/lib/auth-config", async (original) => ({ ...(await original<object>()), inPasswordReset: mocks.inPasswordReset }));
vi.mock("@/lib/admin", () => ({ requireAdmin: mocks.requireAdmin }));

import { setBackground, setDisplayName } from "../actions";
import { addAdmin } from "../admin-actions";
import { deleteAccount, updatePassword } from "../../(auth)/actions";

const USER = { id: "u1", email: "sai@example.com", app_metadata: { providers: ["email"] }, identities: [{ provider: "email" }] };
const form = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
};

beforeEach(() => {
  vi.resetAllMocks();
  mocks.getUser.mockResolvedValue({ data: { user: USER } });
  mocks.updateUser.mockResolvedValue({ error: null });
  mocks.authGate.mockResolvedValue("ok");
  mocks.inPasswordReset.mockReturnValue(false);
  mocks.maybeSingle.mockResolvedValue({ data: null });
});

describe("Settings → Personal information → name", () => {
  it("says saved once the name is stored", async () => {
    await expect(setDisplayName(null, form({ name: "Sai" }))).resolves.toBe("saved");
  });

  it("says it failed when storing it fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.updateUser.mockResolvedValue({ error: { message: "down" } });
    await expect(setDisplayName(null, form({ name: "Sai" }))).resolves.toBe("failed");
  });

  it("sends a signed-out visitor to sign in, then back to the page", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    await expect(setDisplayName(null, form({ name: "Sai" }))).rejects.toThrow("redirect:/sign-in?next=/settings/personal");
  });
});

describe("Settings → Appearance → Background", () => {
  it("keeps a chosen scene in the cookie", async () => {
    await setBackground(form({ background: "fuji" }));
    expect(mocks.cookieSet).toHaveBeenCalledWith("bento_season", "fuji", expect.objectContaining({ httpOnly: expect.any(Boolean) }));
  });

  it("keeps a chosen season too", async () => {
    await setBackground(form({ background: "winter" }));
    expect(mocks.cookieSet).toHaveBeenCalledWith("bento_season", "winter", expect.anything());
  });

  it("clears the cookie for Automatic", async () => {
    await setBackground(form({ background: "auto" }));
    expect(mocks.cookieDelete).toHaveBeenCalledWith("bento_season");
    expect(mocks.cookieSet).not.toHaveBeenCalled();
  });

  it("changes nothing for a value it doesn't know", async () => {
    await setBackground(form({ background: "night-city" }));
    expect(mocks.cookieSet).not.toHaveBeenCalled();
    expect(mocks.cookieDelete).not.toHaveBeenCalled();
  });
});

describe("where Settings actions return to", () => {
  it("a changed password lands on Personal information", async () => {
    mocks.signInWithPassword.mockResolvedValue({ error: null });
    await expect(updatePassword(form({ current: "old-password", password: "new-password", confirm: "new-password" })))
      .rejects.toThrow("redirect:/settings/personal?updated=password");
  });

  it("a refused account deletion goes back to the delete page", async () => {
    mocks.signInWithPassword.mockResolvedValue({ error: { status: 400 } });
    const expected = `redirect:/settings/delete?${new URLSearchParams({ error: copy.auth.errors.wrongCurrent })}`;
    await expect(deleteAccount(form({ password: "wrong-password" }))).rejects.toThrow(expected);
  });

  it("a deletion whose analytics will be retried says so on the way out", async () => {
    mocks.signInWithPassword.mockResolvedValue({ error: null });
    mocks.signOut.mockResolvedValue({});
    mocks.deleteAccountData.mockResolvedValue({ analyticsDeleted: false, analyticsPending: "retrying" });
    await expect(deleteAccount(form({ password: "right-password" }))).rejects.toThrow("redirect:/?deleted=1&analytics=retrying");
  });

  it("a deletion whose analytics are left for a person says so on the way out", async () => {
    mocks.signInWithPassword.mockResolvedValue({ error: null });
    mocks.signOut.mockResolvedValue({});
    mocks.deleteAccountData.mockResolvedValue({ analyticsDeleted: false, analyticsPending: "by-hand" });
    await expect(deleteAccount(form({ password: "right-password" }))).rejects.toThrow("redirect:/?deleted=1&analytics=by-hand");
  });

  it("a finished deletion just says it is done", async () => {
    mocks.signInWithPassword.mockResolvedValue({ error: null });
    mocks.signOut.mockResolvedValue({});
    mocks.deleteAccountData.mockResolvedValue({ analyticsDeleted: true, analyticsPending: null });
    await expect(deleteAccount(form({ password: "right-password" }))).rejects.toThrow(/^redirect:\/\?deleted=1$/);
  });

  it("an admin change goes back to the Admin page", async () => {
    mocks.requireAdmin.mockResolvedValue({ user: { id: "u1" }, db: {} });
    await expect(addAdmin(form({ email: "not-an-email" }))).rejects.toThrow("redirect:/settings/admin?adminError=badEmail");
  });
});

// Supabase refuses a new password from a session without the second factor
// when the account has one ("insufficient_aal"), so the form asks for a code.
describe("a new password on an account with two-factor sign-in", () => {
  const t = copy.settings.twoFactor;
  const failed = (message: string) => `redirect:/settings/password?${new URLSearchParams({ error: message })}`;
  const fields = { password: "new-password", confirm: "new-password" };
  beforeEach(() => {
    const factor = (id: string, status: string) => ({ id, factor_type: "totp", status });
    mocks.getUser.mockResolvedValue({ data: { user: { ...USER, factors: [factor("old", "unverified"), factor("f1", "verified")] } } });
    mocks.signInWithPassword.mockResolvedValue({ error: null });
    mocks.challengeAndVerify.mockResolvedValue({ error: null });
  });

  it("checks the code from a reset link, then saves", async () => {
    mocks.inPasswordReset.mockReturnValue(true);
    await expect(updatePassword(form({ ...fields, code: "123 456" }))).rejects.toThrow("redirect:/settings/personal?updated=password");
    expect(mocks.challengeAndVerify).toHaveBeenCalledWith({ factorId: "f1", code: "123456" });
    expect(mocks.challengeAndVerify.mock.invocationCallOrder[0]).toBeLessThan(mocks.updateUser.mock.invocationCallOrder[0]);
    expect(mocks.signInWithPassword).not.toHaveBeenCalled();
  });

  it("checks the code after the current password from Settings, whose sign-in drops the second factor", async () => {
    await expect(updatePassword(form({ ...fields, current: "old-password", code: "123456" }))).rejects.toThrow("updated=password");
    expect(mocks.signInWithPassword.mock.invocationCallOrder[0]).toBeLessThan(mocks.challengeAndVerify.mock.invocationCallOrder[0]);
  });

  it("asks again for a code that isn't six digits, before anything is checked", async () => {
    for (const code of ["", "12345", "abcdef"])
      await expect(updatePassword(form({ ...fields, current: "old-password", code }))).rejects.toThrow(failed(t.badCode));
    expect(mocks.signInWithPassword).not.toHaveBeenCalled();
    expect(mocks.challengeAndVerify).not.toHaveBeenCalled();
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });

  it("saves nothing on a wrong code, and keeps the reset going", async () => {
    mocks.inPasswordReset.mockReturnValue(true);
    mocks.challengeAndVerify.mockResolvedValue({ error: { code: "mfa_verification_failed" } });
    await expect(updatePassword(form({ ...fields, code: "123456" }))).rejects.toThrow(failed(t.wrongCode));
    expect(mocks.updateUser).not.toHaveBeenCalled();
    expect(mocks.cookieDelete).not.toHaveBeenCalled();
  });

  it("says it couldn't check the code when Supabase fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.inPasswordReset.mockReturnValue(true);
    mocks.challengeAndVerify.mockResolvedValue({ error: { code: "unexpected_failure" } });
    await expect(updatePassword(form({ ...fields, code: "123456" }))).rejects.toThrow(failed(t.verifyFailed));
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });

  it("counts the tries per account, and asks Supabase nothing over the limit or when it can't count", async () => {
    mocks.inPasswordReset.mockReturnValue(true);
    mocks.authGate.mockResolvedValue("limited");
    await expect(updatePassword(form({ ...fields, code: "123456" }))).rejects.toThrow(failed(copy.auth.supabase.over_request_rate_limit));
    mocks.authGate.mockResolvedValue("error");
    await expect(updatePassword(form({ ...fields, code: "123456" }))).rejects.toThrow("redirect:/settings/password?error=");
    expect(mocks.authGate).toHaveBeenCalledWith([["mfa_user", "u1"]]);
    expect(mocks.challengeAndVerify).not.toHaveBeenCalled();
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });

  it("asks for no code without a finished two-factor setup", async () => {
    mocks.inPasswordReset.mockReturnValue(true);
    mocks.getUser.mockResolvedValue({ data: { user: { ...USER, factors: [{ id: "old", factor_type: "totp", status: "unverified" }] } } });
    await expect(updatePassword(form(fields))).rejects.toThrow("updated=password");
    expect(mocks.challengeAndVerify).not.toHaveBeenCalled();
  });
});
