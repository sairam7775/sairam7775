import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/copy";
import type { ReminderFacts } from "./trip-reminder";
import { MAX_PER_RUN, remindersOn, sendTripReminders, type DueReminder } from "./send-reminders";

const SITE = "https://bentoman.app";
const TODAY = "2027-03-01";
const due = (n: number, kind: "week" | "eve" = "week"): DueReminder => ({
  trip_id: `00000000-0000-4000-8000-00000000000${n}`,
  user_id: `10000000-0000-4000-8000-00000000000${n}`,
  email: `traveller${n}@example.test`,
  kind,
  start_date: kind === "week" ? "2027-03-08" : "2027-03-02",
});
const facts = (d: DueReminder): ReminderFacts => ({
  tripId: d.trip_id, title: "Spring in Kansai", start: d.start_date, daysToGo: 7, day: null,
  toBook: [], passes: [], closed: [], beforeYouFly: [], whenYouLand: [],
});

/** The service-role client as the sender uses it: two functions and the
 *  sends table's status. */
function fakeDb(rows: DueReminder[], claims: (d: { p_trip: string; p_kind: string }) => boolean | "error" = () => true) {
  const calls: { fn: string; args: Record<string, unknown> }[] = [];
  const updates: { values: Record<string, unknown>; where: Record<string, unknown> }[] = [];
  const db = {
    rpc: async (fn: string, args: Record<string, unknown>) => {
      calls.push({ fn, args });
      if (fn === "due_trip_reminders") return { data: rows, error: null };
      if (fn === "claim_trip_reminder") {
        const ok = claims(args as { p_trip: string; p_kind: string });
        return ok === "error" ? { data: null, error: { message: "down" } } : { data: ok, error: null };
      }
      throw new Error(`unexpected ${fn}`);
    },
    from: (table: string) => ({
      update: (values: Record<string, unknown>) => {
        const where: Record<string, unknown> = { table };
        const chain = {
          eq: (col: string, val: unknown) => {
            where[col] = val;
            if ("kind" in where && "trip_id" in where) {
              updates.push({ values, where });
              return Promise.resolve({ error: null });
            }
            return chain;
          },
        };
        return chain;
      },
    }),
  };
  return { db: db as never, calls, updates };
}

const fetchMock = vi.fn();
const run = (db: never, extra: Partial<Parameters<typeof sendTripReminders>[0]> = {}) =>
  sendTripReminders({ db, today: TODAY, site: SITE, apiKey: "test-key", loadFacts: async (_db, d) => facts(d), fetch: fetchMock as never, pauseMs: 0, ...extra });

beforeEach(() => {
  vi.stubEnv("BENTO_AUTH_SECRET", "a-test-secret");
  fetchMock.mockReset().mockResolvedValue(new Response("{}", { status: 200 }));
});
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("the switch for sending", () => {
  it("is off unless BENTO_TRIP_REMINDERS is exactly on", () => {
    vi.stubEnv("BENTO_TRIP_REMINDERS", "");
    expect(remindersOn()).toBe(false);
    for (const v of ["1", "true", "yes", "ON ", "preview"]) {
      vi.stubEnv("BENTO_TRIP_REMINDERS", v);
      expect(remindersOn()).toBe(false);
    }
    vi.stubEnv("BENTO_TRIP_REMINDERS", "on");
    expect(remindersOn()).toBe(true);
  });
});

describe("sendTripReminders", () => {
  it("asks for today's reminders (a Japan date), at most a day's share of the email allowance", async () => {
    const { db, calls } = fakeDb([]);
    await run(db);
    expect(calls[0]).toEqual({ fn: "due_trip_reminders", args: { p_today: TODAY, p_limit: MAX_PER_RUN } });
    expect(MAX_PER_RUN).toBeLessThanOrEqual(40);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("claims each one just before sending it, then sends it through Resend and records it sent", async () => {
    const d = due(1);
    const { db, calls, updates } = fakeDb([d]);
    const counts = await run(db);
    expect(counts).toEqual({ due: 1, sent: 1, skipped: 0, failed: 0, left: 0 });
    expect(calls[1]).toEqual({ fn: "claim_trip_reminder", args: { p_trip: d.trip_id, p_kind: "week", p_start: d.start_date, p_today: TODAY } });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.headers.Authorization).toBe("Bearer test-key");
    // Resend drops a repeat with the same key for a day: a second safety net.
    expect(init.headers["Idempotency-Key"]).toBe(`trip-reminder/${d.trip_id}/week`);
    expect(init.signal).toBeInstanceOf(AbortSignal);
    const body = JSON.parse(init.body);
    expect(body).toMatchObject({ from: `${copy.emails.brand} <${copy.legal.contact}>`, to: [d.email], subject: copy.emails.reminders.week.subject("Spring in Kansai", 7) });
    expect(body.html).toContain("/reminders/stop?t=");
    expect(body.text).toContain("/reminders/stop?t=");
    // One-click unsubscribe for mail apps (RFC 8058), turning off reminders only.
    expect(body.headers["List-Unsubscribe"]).toMatch(/^<https:\/\/bentoman\.app\/api\/reminders\/stop\?t=[^>]+>$/);
    expect(body.headers["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
    expect(updates).toEqual([{ values: { status: "sent", finished_at: expect.any(String) }, where: { table: "trip_reminder_sends", trip_id: d.trip_id, kind: "week" } }]);
  });

  it("sends nothing for a reminder another run claimed, or that stopped being due", async () => {
    const { db, updates } = fakeDb([due(1), due(2)], () => false);
    const counts = await run(db);
    expect(counts).toMatchObject({ due: 2, sent: 0, skipped: 2 });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(updates).toEqual([]);
  });

  it("claims nothing for a trip whose plan couldn't be read, so a later run can try again", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { db, calls } = fakeDb([due(1)]);
    const counts = await run(db, { loadFacts: async () => { throw new Error("read failed for traveller1@example.test"); } });
    expect(counts).toMatchObject({ sent: 0, failed: 1 });
    expect(calls.some((c) => c.fn === "claim_trip_reminder")).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("claims nothing when the trip's dates changed since the list was read", async () => {
    const d = due(1);
    const { db, calls } = fakeDb([d]);
    const counts = await run(db, { loadFacts: async () => ({ ...facts(d), start: "2027-03-20" }) });
    expect(counts).toMatchObject({ sent: 0, skipped: 1 });
    expect(calls.some((c) => c.fn === "claim_trip_reminder")).toBe(false);
  });

  it("a refused or failed send is recorded as failed, never retried, and logged without personal data", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const d = due(1);
    const { db, updates } = fakeDb([d, due(2, "eve")]);
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ message: `bad address ${d.email}` }), { status: 422 })).mockRejectedValueOnce(new TypeError(`fetch failed for ${d.email}`));
    const counts = await run(db);
    expect(counts).toMatchObject({ sent: 0, failed: 2 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(updates.map((u) => u.values.status)).toEqual(["failed", "failed"]);
    const logged = JSON.stringify(errors.mock.calls);
    for (const secret of [d.email, d.trip_id, d.user_id, "traveller2", "Spring in Kansai"]) expect(logged).not.toContain(secret);
    expect(logged).toContain("422");
  });

  it("stops when a claim can't be made: the database may be down", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { db } = fakeDb([due(1), due(2)], () => "error");
    const counts = await run(db);
    expect(counts).toMatchObject({ sent: 0, failed: 1, left: 1 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("stops in time, leaving the rest for the next run", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    let clock = 0;
    const { db } = fakeDb([due(1), due(2), due(3)]);
    const counts = await run(db, { now: () => clock, budgetMs: 1000, loadFacts: async (_db, d) => { clock += 600; return facts(d); } });
    expect(counts).toMatchObject({ sent: 2, left: 1 });
  });

  it("sends nothing without a key to sign the stop link: every reminder must have one", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("BENTO_AUTH_SECRET", "");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    const { db, calls } = fakeDb([due(1)]);
    const counts = await run(db);
    expect(counts.sent).toBe(0);
    expect(calls.some((c) => c.fn === "claim_trip_reminder")).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
