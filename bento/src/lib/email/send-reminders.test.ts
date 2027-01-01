import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/copy";
import type { ReminderFacts } from "./trip-reminder";
import { CALL_MAX_MS, ITEM_MAX_MS, LOAD_MAX_MS, MAX_PER_RUN, remindersOn, SEND_MAX_MS, sendTripReminders, TIME_BUDGET_MS, type DueReminder } from "./send-reminders";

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
  toBook: [], bookingsChecked: "all", setAside: 0, moved: [], passes: [], closed: [], beforeYouFly: [], whenYouLand: [],
});

/** The service-role client as the sender uses it: three functions. A
 *  claim answers with its token (a time) or null; `marks` records each step. */
function fakeDb(rows: DueReminder[], claims: (d: { p_trip: string; p_kind: string }) => boolean | "error" = () => true, opts: { posting?: boolean } = {}) {
  const calls: { fn: string; args: Record<string, unknown> }[] = [];
  const marks: { trip: unknown; kind: unknown; claim: unknown; status: unknown }[] = [];
  const db = {
    rpc: async (fn: string, args: Record<string, unknown>) => {
      calls.push({ fn, args });
      if (fn === "due_trip_reminders") return { data: rows, error: null };
      if (fn === "claim_trip_reminder") {
        const ok = claims(args as { p_trip: string; p_kind: string });
        return ok === "error" ? { data: null, error: { message: "down" } } : { data: ok ? `2027-03-01 00:00:0${calls.length}+00` : null, error: null };
      }
      if (fn === "mark_trip_reminder") {
        marks.push({ trip: args.p_trip, kind: args.p_kind, claim: args.p_claim, status: args.p_status });
        return { data: args.p_status === "posting" ? opts.posting !== false : true, error: null };
      }
      throw new Error(`unexpected ${fn}`);
    },
    from: () => { throw new Error("the sender writes only through the functions"); },
  };
  return { db: db as never, calls, marks };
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
    const { db, calls, marks } = fakeDb([d]);
    const counts = await run(db);
    expect(counts).toEqual({ due: 1, sent: 1, skipped: 0, failed: 0, retry: 0, left: 0 });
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
    // Marked as posting before it goes to Resend, with the claim's own token, then sent.
    expect(marks.map((m) => m.status)).toEqual(["posting", "sent"]);
    expect(new Set(marks.map((m) => m.claim)).size).toBe(1);
    expect(marks[0]).toMatchObject({ trip: d.trip_id, kind: "week", claim: expect.stringMatching(/^2027-03-01/) });
  });

  it("sends nothing for a reminder another run claimed, or that stopped being due", async () => {
    const { db, marks } = fakeDb([due(1), due(2)], () => false);
    const counts = await run(db);
    expect(counts).toMatchObject({ due: 2, sent: 0, skipped: 2 });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(marks).toEqual([]);
  });

  it("sends nothing when its claim was taken over before it could post (a run that stalled)", async () => {
    const { db, marks } = fakeDb([due(1)], () => true, { posting: false });
    const counts = await run(db);
    expect(counts).toMatchObject({ sent: 0, skipped: 1 });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(marks.map((m) => m.status)).toEqual(["posting"]);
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

  it("only a 429 (Resend took nothing) is retried on a later run; a 5xx, a refusal or a lost answer may have gone, so it is failed and never sent again; logs hold nothing personal", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const d = due(1);
    const { db, marks } = fakeDb([d, due(2, "eve"), due(3), due(4)]);
    fetchMock
      .mockResolvedValueOnce(new Response("{}", { status: 429 }))
      .mockResolvedValueOnce(new Response("{}", { status: 503 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: `bad address ${d.email}` }), { status: 422 }))
      .mockRejectedValueOnce(new TypeError(`fetch failed for ${d.email}`));
    const counts = await run(db);
    expect(counts).toMatchObject({ sent: 0, retry: 1, failed: 3 });
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(marks.filter((m) => m.status !== "posting").map((m) => m.status)).toEqual(["retry", "failed", "failed", "failed"]);
    const logged = JSON.stringify(errors.mock.calls);
    for (const secret of [d.email, d.trip_id, d.user_id, "traveller2", "Spring in Kansai"]) expect(logged).not.toContain(secret);
    expect(logged).toContain("429");
  });

  it("bounds every database call, so a stalled one can't carry the run past its time limit", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { db } = fakeDb([due(1), due(2)]);
    const hung = { ...(db as object), rpc: (fn: string, args: Record<string, unknown>) => (fn === "claim_trip_reminder" ? new Promise(() => {}) : (db as { rpc: (f: string, a: Record<string, unknown>) => unknown }).rpc(fn, args)) };
    const counts = await run(hung as never, { callMaxMs: 20 });
    // A claim that doesn't answer is a failure: the run stops there, nothing sent.
    expect(counts).toMatchObject({ sent: 0, failed: 1, left: 1 });
    expect(fetchMock).not.toHaveBeenCalled();
    // The most one reminder can take, and the run's cut-off, fit inside the route's 60 seconds.
    expect(ITEM_MAX_MS).toBe(LOAD_MAX_MS + 3 * CALL_MAX_MS + SEND_MAX_MS);
    expect(TIME_BUDGET_MS + CALL_MAX_MS).toBeLessThanOrEqual(57_000);
  });

  it("stops when a claim can't be made: the database may be down", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { db } = fakeDb([due(1), due(2)], () => "error");
    const counts = await run(db);
    expect(counts).toMatchObject({ sent: 0, failed: 1, left: 1 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("starts no reminder it couldn't finish inside the time limit, leaving the rest for the next run", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    let clock = 0;
    const { db } = fakeDb([due(1), due(2), due(3), due(4)]);
    // Each takes 10 s. One is started only while a whole one still fits in the budget.
    const counts = await run(db, { now: () => clock, loadFacts: async (_db, d) => { clock += 10_000; return facts(d); } });
    expect(counts.sent + counts.left).toBe(4);
    expect(counts.sent).toBe(Math.floor((TIME_BUDGET_MS - ITEM_MAX_MS) / 10_000) + 1);
    expect(counts.left).toBeGreaterThan(0);
  });

  it("reads the train network once a run, with the service-role client, for every reminder", async () => {
    const { db } = fakeDb([due(1), due(2)]);
    const sources: unknown[] = [];
    await run(db, { loadFacts: async (_db, d, _today, graphSource) => { sources.push(graphSource); return facts(d); } });
    expect(sources).toHaveLength(2);
    expect(typeof sources[0]).toBe("function");
    expect(sources[0]).toBe(sources[1]);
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
