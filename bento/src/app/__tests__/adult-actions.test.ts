/** The age question's server actions: sign-up needs the tick and passes it
 *  to the database as the account is made; Google needs no age cookie (its
 *  new accounts are asked after signing in); /auth/age records a yes once,
 *  through the database, and "under 18" only signs out. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/copy";

const mocks = vi.hoisted(() => ({
  signUp: vi.fn(),
  signInWithOAuth: vi.fn(),
  signOut: vi.fn(),
  rpc: vi.fn(),
  getUser: vi.fn(),
  authGate: vi.fn(),
  set: vi.fn(),
  deleteAccountData: vi.fn(),
  signInWithPassword: vi.fn(),
  refreshSession: vi.fn(),
  answer: { data: null as unknown, error: null as unknown },
  pending: null as null | { refreshToken: string; userId: string; email: string; next: string },
}));
vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw new Error(`redirect:${path}`); } }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined, set: mocks.set, delete: vi.fn() }),
  headers: async () => new Headers({ host: "bento.example" }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      signUp: mocks.signUp, signInWithOAuth: mocks.signInWithOAuth, signOut: mocks.signOut, getUser: mocks.getUser,
      signInWithPassword: mocks.signInWithPassword, refreshSession: mocks.refreshSession,
    },
    rpc: mocks.rpc,
    from: () => {
      const q = { select: () => q, eq: () => q, maybeSingle: async () => mocks.answer };
      return q;
    },
  }),
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/account/delete", async (original) => ({ ...(await original<object>()), deleteAccountData: mocks.deleteAccountData }));
vi.mock("@/lib/guards/auth-limit", async (original) => ({ ...(await original<object>()), authGate: mocks.authGate }));
vi.mock("@/lib/pending-sign-in", async (original) => ({ ...(await original<object>()), openPendingSignIn: () => mocks.pending }));
vi.mock("@/lib/email/welcome", () => ({ sendWelcome: vi.fn() }));
vi.mock("next/server", async (original) => ({ ...(await original<object>()), after: vi.fn() }));
vi.mock("@/lib/auth-config", async (original) => ({ ...(await original<object>()), googleSignInEnabled: () => true }));

import { confirmAdult, confirmSignIn, leaveUnderAge, signInWithGoogle, signInWithPassword, signUpWithPassword } from "../(auth)/actions";

const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
const ME = { id: "00000000-0000-4000-8000-0000000000aa" };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.authGate.mockResolvedValue("ok");
  mocks.signUp.mockResolvedValue({ error: null });
  mocks.getUser.mockResolvedValue({ data: { user: ME } });
  mocks.rpc.mockResolvedValue({ data: "2026-12-31T00:00:00Z", error: null });
  mocks.signOut.mockResolvedValue({ error: null });
});

describe("email sign-up", () => {
  const details = { email: "new@example.com", password: "long-enough" };

  it("creates nothing without the tick", async () => {
    for (const adult of [undefined, "", "no", "on"]) {
      const f = form({ ...details, ...(adult === undefined ? {} : { adult }) });
      await expect(signUpWithPassword(f)).rejects.toThrow(`redirect:/sign-up?${new URLSearchParams({ error: copy.auth.errors.adultFirst })}`);
    }
    expect(mocks.signUp).not.toHaveBeenCalled();
    expect(mocks.authGate).not.toHaveBeenCalled();
  });

  it("passes the tick to the database with the new account, and no date of birth", async () => {
    await expect(signUpWithPassword(form({ ...details, adult: "yes" }))).rejects.toThrow("redirect:/sign-up?sent=1");
    const data = mocks.signUp.mock.calls[0][0].options.data;
    expect(data).toEqual({ adult_confirmed: true });
  });
});

describe("Continue with Google", () => {
  it("needs no age answer first: a new account is asked after signing in", async () => {
    mocks.signInWithOAuth.mockResolvedValue({ data: { url: "https://accounts.example/o" }, error: null });
    await expect(signInWithGoogle(form({ next: "/trips" }))).rejects.toThrow("redirect:https://accounts.example/o");
  });
});

describe("the question at /auth/age", () => {
  it("records a yes through the database (its time, not ours) and goes on to the page asked for", async () => {
    await expect(confirmAdult(form({ next: "/trips/abc?x=1" }))).rejects.toThrow("redirect:/trips/abc?x=1");
    expect(mocks.rpc).toHaveBeenCalledWith("confirm_adult");
    expect(mocks.set).toHaveBeenCalledWith("bento_adult", ME.id, expect.objectContaining({ httpOnly: true }));
  });

  it("never sends anyone off the site", async () => {
    await expect(confirmAdult(form({ next: "//evil.example" }))).rejects.toThrow("redirect:/trips");
  });

  it("says so when it couldn't be saved, and remembers nothing", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.rpc.mockResolvedValue({ data: null, error: { code: "57014", message: "timeout" } });
    await expect(confirmAdult(form({ next: "/trips" }))).rejects.toThrow(
      `redirect:/auth/age?${new URLSearchParams({ next: "/trips", error: copy.auth.adult.saveFailed })}`,
    );
    expect(mocks.set).not.toHaveBeenCalled();
  });

  it("asks a signed-out visitor to sign in first", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    await expect(confirmAdult(form({ next: "/trips" }))).rejects.toThrow(/^redirect:\/sign-in\?/);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("under 18: signs out and says how to delete the account, deleting nothing", async () => {
    await expect(leaveUnderAge()).rejects.toThrow("redirect:/?under18=1");
    expect(mocks.signOut).toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.deleteAccountData).not.toHaveBeenCalled();
  });
});

// A server action's redirect draws the next page in the same response, past
// the proxy, so the sign-ins that land on a page send an unanswered account
// to the question themselves.
describe("signing in lands on the question first when it's unanswered", () => {
  const gate = (next: string) => `redirect:/auth/age?${new URLSearchParams({ next })}`;
  beforeEach(() => {
    mocks.signInWithPassword.mockResolvedValue({ data: { user: ME }, error: null });
    mocks.refreshSession.mockResolvedValue({ data: { user: ME }, error: null });
    mocks.pending = { refreshToken: "rt", userId: ME.id, email: "a@example.com", next: "/trips/abc" };
  });
  const password = () => signInWithPassword(form({ email: "a@example.com", password: "long-enough", next: "/trips/abc" }));
  const link = () => confirmSignIn(form({ account: ME.id }));

  it.each([["password", password], ["email link", link]])("%s: unanswered goes to the question, then the page", async (_n, signIn) => {
    mocks.answer = { data: { adult_confirmed_at: null }, error: null };
    await expect(signIn()).rejects.toThrow(gate("/trips/abc"));
  });

  it.each([["password", password], ["email link", link]])("%s: answered goes straight to the page", async (_n, signIn) => {
    mocks.answer = { data: { adult_confirmed_at: "2026-12-31T00:00:00Z" }, error: null };
    await expect(signIn()).rejects.toThrow("redirect:/trips/abc");
  });

  it("a public page needs no answer", async () => {
    mocks.answer = { data: { adult_confirmed_at: null }, error: null };
    await expect(signInWithPassword(form({ email: "a@example.com", password: "long-enough", next: "/guides" }))).rejects.toThrow("redirect:/guides");
  });
});
