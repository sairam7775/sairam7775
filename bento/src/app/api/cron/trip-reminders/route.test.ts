import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendTripReminders } from "@/lib/email/send-reminders";
import { GET } from "./route";

vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn(() => ({ admin: true })) }));
vi.mock("@/lib/email/send-reminders", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/email/send-reminders")>()),
  sendTripReminders: vi.fn(async () => ({ due: 1, sent: 1, skipped: 0, failed: 0, left: 0 })),
}));

const request = (authorization?: string) =>
  new Request("http://localhost/api/cron/trip-reminders", { headers: authorization ? { authorization } : undefined });

beforeEach(() => {
  vi.stubEnv("CRON_SECRET", "cron-secret");
  vi.stubEnv("BENTO_TRIP_REMINDERS", "on");
  vi.stubEnv("BENTO_RESEND_API_KEY", "resend-key");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://bentoman.app/");
  vi.mocked(createAdminClient).mockClear();
  vi.mocked(sendTripReminders).mockClear();
});
afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); vi.restoreAllMocks(); });

describe("GET /api/cron/trip-reminders", () => {
  it("refuses a missing or wrong secret, and answers 503 where none is set", async () => {
    expect((await GET(request())).status).toBe(401);
    expect((await GET(request("Bearer wrong"))).status).toBe(401);
    vi.stubEnv("CRON_SECRET", "");
    expect((await GET(request("Bearer cron-secret"))).status).toBe(503);
    expect(createAdminClient).not.toHaveBeenCalled();
    expect(sendTripReminders).not.toHaveBeenCalled();
  });

  it("sends nothing and reads nothing while BENTO_TRIP_REMINDERS isn't on, the default", async () => {
    vi.stubEnv("BENTO_TRIP_REMINDERS", "");
    const res = await GET(request("Bearer cron-secret"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ off: true });
    expect(createAdminClient).not.toHaveBeenCalled();
    expect(sendTripReminders).not.toHaveBeenCalled();
  });

  it("sends nothing without a Resend key, and says which is missing in the log only", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("BENTO_RESEND_API_KEY", "");
    const res = await GET(request("Bearer cron-secret"));
    expect(res.status).toBe(503);
    expect(sendTripReminders).not.toHaveBeenCalled();
    expect(JSON.stringify(errors.mock.calls)).toContain("BENTO_RESEND_API_KEY");
  });

  it("when on, sends today's reminders by Japan's date, and answers with the counts", async () => {
    // 23:30 UTC on 28 Feb is 08:30 on 1 March in Japan.
    vi.useFakeTimers({ now: new Date("2027-02-28T23:30:00Z"), toFake: ["Date"] });
    const res = await GET(request("Bearer cron-secret"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ due: 1, sent: 1, skipped: 0, failed: 0, left: 0 });
    expect(sendTripReminders).toHaveBeenCalledWith(expect.objectContaining({ db: { admin: true }, today: "2027-03-01", site: "https://bentoman.app", apiKey: "resend-key" }));
  });

  it("answers 500, with nothing personal in the log, when the run fails", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(sendTripReminders).mockRejectedValueOnce(new Error("due_trip_reminders: down"));
    const res = await GET(request("Bearer cron-secret"));
    expect(res.status).toBe(500);
    expect(errors).toHaveBeenCalled();
  });
});
