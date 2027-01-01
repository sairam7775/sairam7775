import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAdminClient } from "@/lib/supabase/admin";
import { stopToken } from "@/lib/email/reminder-link";
import { GET, POST } from "./route";

vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));

const USER = "22222222-2222-4222-8222-222222222222";
const rpc = vi.fn();

function post(fields: Record<string, string>, query = "") {
  return new Request(`https://bentoman.app/api/reminders/stop${query}`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(fields).toString(),
  });
}

beforeEach(() => {
  vi.stubEnv("BENTO_AUTH_SECRET", "a-test-secret");
  rpc.mockReset().mockResolvedValue({ data: true, error: null });
  // The stop link may touch nothing but this one function: no table, no auth admin call.
  vi.mocked(createAdminClient).mockReturnValue({ rpc } as never);
});
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("POST /api/reminders/stop", () => {
  it("from the page's button: turns off that account's trip reminders only, then shows it's done", async () => {
    const res = await POST(post({ t: stopToken(USER)! }));
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("stop_trip_reminders", { p_user: USER });
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("https://bentoman.app/reminders/stop?state=done");
  });

  it("one-click from a mail app (RFC 8058): the token in the address, answered in place", async () => {
    const res = await POST(post({ "List-Unsubscribe": "One-Click" }, `?t=${encodeURIComponent(stopToken(USER)!)}`));
    expect(rpc).toHaveBeenCalledWith("stop_trip_reminders", { p_user: USER });
    expect(res.status).toBe(200);
  });

  it("a second tap is fine: already off is still done", async () => {
    rpc.mockResolvedValue({ data: false, error: null });
    const res = await POST(post({ t: stopToken(USER)! }));
    expect(res.headers.get("location")).toBe("https://bentoman.app/reminders/stop?state=done");
  });

  it("refuses a token it didn't sign, touching nothing", async () => {
    const forged = `${USER}.not-the-signature`;
    const page = await POST(post({ t: forged }));
    expect(page.headers.get("location")).toBe("https://bentoman.app/reminders/stop?state=bad");
    const oneClick = await POST(post({ "List-Unsubscribe": "One-Click" }, `?t=${forged}`));
    expect(oneClick.status).toBe(400);
    expect(createAdminClient).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("says so when it couldn't be saved, without logging who", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    rpc.mockResolvedValue({ data: null, error: { message: "down" } });
    const page = await POST(post({ t: stopToken(USER)! }));
    expect(page.headers.get("location")).toBe("https://bentoman.app/reminders/stop?state=failed");
    const oneClick = await POST(post({ "List-Unsubscribe": "One-Click" }, `?t=${encodeURIComponent(stopToken(USER)!)}`));
    expect(oneClick.status).toBe(500);
    expect(JSON.stringify(errors.mock.calls)).not.toContain(USER);
  });
});

describe("GET /api/reminders/stop (a mail app showing the List-Unsubscribe address)", () => {
  it("opens the signed-out page for the same token, changing nothing", async () => {
    const token = stopToken(USER)!;
    const res = await GET(new Request(`https://bentoman.app/api/reminders/stop?t=${encodeURIComponent(token)}`));
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe(`https://bentoman.app/reminders/stop?t=${encodeURIComponent(token)}`);
    expect(createAdminClient).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("opens the page without a token when there is none", async () => {
    const res = await GET(new Request("https://bentoman.app/api/reminders/stop"));
    expect(res.headers.get("location")).toBe("https://bentoman.app/reminders/stop");
  });
});
