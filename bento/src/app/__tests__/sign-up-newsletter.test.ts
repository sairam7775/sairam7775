import { beforeEach, describe, expect, it, vi } from "vitest";
import { AGE_OK_VALUE } from "@/lib/age-gate";

const mocks = vi.hoisted(() => ({ signUp: vi.fn(), authGate: vi.fn(), ageOk: "" }));
vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw new Error(`redirect:${path}`); } }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (name: string) => (name.includes("age_ok") ? { value: mocks.ageOk } : undefined), set: vi.fn(), delete: vi.fn() }),
  headers: async () => new Headers(),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { signUp: mocks.signUp } }) }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/guards/auth-limit", async (original) => ({ ...(await original<object>()), authGate: mocks.authGate }));

import { signUpWithPassword } from "../(auth)/actions";

const signUp = async (extra: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries({ email: "new@example.com", password: "long-enough", ...extra })) f.set(k, v);
  await expect(signUpWithPassword(f)).rejects.toThrow("redirect:/sign-up?sent=1");
  return mocks.signUp.mock.calls[0][0].options.data;
};

describe("the newsletter box at sign-up", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.ageOk = AGE_OK_VALUE;
    mocks.authGate.mockResolvedValue("ok");
    mocks.signUp.mockResolvedValue({ error: null });
  });

  it("records a yes when it's ticked, with the name if there is one", async () => {
    const data = await signUp({ newsletter: "yes", name: "Sai" });
    expect(data).toMatchObject({ display_name: "Sai", newsletter: { on: true, from: "sign-up" } });
  });

  it("records nothing when it's left empty", async () => {
    expect(await signUp({ name: "Sai" })).toEqual({ display_name: "Sai" });
  });

  it("takes only the box's own value for a yes", async () => {
    expect(await signUp({ newsletter: "no" })).toBeUndefined();
  });
});
