/** Someone signed out comes back to the page they opened; someone signed in
 *  is never sent off this site by an address made to look like ours. */
import { describe, expect, it, vi } from "vitest";

const at = vi.hoisted(() => ({ user: null as { id: string } | null }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined, getAll: () => [] }), headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => { throw new Error(`redirect:${to}`); },
  notFound: () => { throw new Error("404"); },
  useRouter: () => ({}), usePathname: () => "/", useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getUser: async () => ({ data: { user: at.user } }) } }) }));

import SignIn from "../(auth)/sign-in/page";
import SignUp from "../(auth)/sign-up/page";
import TripPage from "../trips/[id]/page";
import VaultPage from "../trips/[id]/vault/page";

const props = (search: Record<string, string> = {}) => ({ params: Promise.resolve({ id: "abc" }), searchParams: Promise.resolve(search) }) as never;

describe("signed out", () => {
  it("comes back to the trip, or to its bookings", async () => {
    at.user = null;
    await expect(TripPage(props())).rejects.toThrow(/^redirect:\/sign-in\?next=%2Ftrips%2Fabc$/);
    await expect(VaultPage(props())).rejects.toThrow(/^redirect:\/sign-in\?next=%2Ftrips%2Fabc%2Fvault$/);
  });
});

describe.each([["sign-in", SignIn], ["sign-up", SignUp]])("signed in already, on %s", (_, page) => {
  it("goes on to the page asked for, and only to one of ours", async () => {
    at.user = { id: "u1" };
    await expect(page(props({ next: "/trips/abc?day=2027-04-02" }))).rejects.toThrow(/^redirect:\/trips\/abc\?day=2027-04-02$/);
    await expect(page(props({ next: "/.//evil.example" }))).rejects.toThrow(/^redirect:\/trips$/);
  });
});
