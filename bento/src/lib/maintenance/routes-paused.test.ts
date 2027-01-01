/** Route handlers under the emergency switch: they answer at once and do
 *  nothing (every client here throws when made). The proxy answers these
 *  too while down; the handlers' own guard is what holds while read-only. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/copy";

vi.mock("@/lib/supabase/server", () => ({ createClient: async () => { throw new Error("touched: database"); } }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => { throw new Error("touched: database (service role)"); } }));

import { GET as reminders } from "@/app/api/cron/trip-reminders/route";
import { GET as deletions } from "@/app/api/cron/analytics-deletions/route";
import { POST as chat } from "@/app/api/chat/route";
import { POST as parse } from "@/app/api/parse-booking/route";
import { POST as stop } from "@/app/api/reminders/stop/route";
import { NextRequest } from "next/server";

const cron = (path: string) => new Request(`https://bento.example${path}`, { headers: { authorization: "Bearer s3cret" } });

beforeEach(() => {
  vi.stubEnv("CRON_SECRET", "s3cret");
  vi.stubEnv("BENTO_TRIP_REMINDERS", "on");
  vi.stubEnv("BENTO_RESEND_API_KEY", "re_test");
  vi.stubEnv("POSTHOG_PERSONAL_API_KEY", "k");
  vi.stubEnv("POSTHOG_PROJECT_ID", "1");
});
afterEach(() => vi.unstubAllEnvs());

for (const level of ["readonly", "down"]) {
  describe(`BENTO_MAINTENANCE=${level}`, () => {
    beforeEach(() => vi.stubEnv("BENTO_MAINTENANCE", level));

    it("the crons answer 503 at once and read, claim and send nothing", async () => {
      for (const [res] of [[await reminders(cron("/api/cron/trip-reminders"))], [await deletions(cron("/api/cron/analytics-deletions"))]]) {
        expect(res.status).toBe(503);
        expect(res.headers.get("retry-after")).toMatch(/^\d+$/);
        expect((await res.json()).error).toBe("maintenance");
      }
    });

    it("the crons still turn away a caller without the secret first", async () => {
      expect((await reminders(new Request("https://bento.example/api/cron/trip-reminders"))).status).toBe(401);
    });

    it("the chat and the booking reader say so as JSON, with their own line", async () => {
      const c = await chat(new NextRequest("https://bento.example/api/chat", { method: "POST", body: "{}" }));
      expect(c.status).toBe(503);
      expect(await c.json()).toEqual({ error: "maintenance", level, message: copy.maintenance.chatPaused });
      const p = await parse(new NextRequest("https://bento.example/api/parse-booking", { method: "POST", body: "{}" }));
      expect((await p.json()).message).toBe(copy.maintenance.readerPaused);
    });

    it("the reminder stop button goes back to its page, which says to come back later", async () => {
      const form = new FormData();
      form.set("t", "token");
      const res = await stop(new Request("https://bento.example/api/reminders/stop", { method: "POST", body: form }));
      expect(res.status).toBe(303);
      expect(new URL(res.headers.get("location")!).search).toBe("?state=paused");
    });

    it("a mail app's one-click unsubscribe is told to try later", async () => {
      const form = new FormData();
      form.set("List-Unsubscribe", "One-Click");
      const res = await stop(new Request("https://bento.example/api/reminders/stop?t=token", { method: "POST", body: form }));
      expect(res.status).toBe(503);
      expect(res.headers.get("retry-after")).toMatch(/^\d+$/);
    });
  });
}

describe("with no switch set", () => {
  it("the crons go on to their work (here, a client that throws: the run's own 500)", async () => {
    const res = await reminders(cron("/api/cron/trip-reminders"));
    expect(res.status).toBe(500);
    expect(res.headers.get("x-bento-maintenance")).toBeNull();
  });
});
