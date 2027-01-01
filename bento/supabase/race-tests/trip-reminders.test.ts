// Trip reminders (0062) on a real Postgres with every migration
// (harness.ts): who is due on a given Japan date, the claim that makes each
// reminder go at most once (two runs at once included), the traveller's own
// switch and its record, and the stop link's way of turning it off. The
// sending itself is app code (lib/email/send-reminders.ts), tested apart.
import type { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { MIGRATIONS_DIR, startBench, type Bench } from "./harness";

const ON = "00000000-0000-4000-8000-0000000000a1";
const OFF = "00000000-0000-4000-8000-0000000000a2";
const UNCONFIRMED = "00000000-0000-4000-8000-0000000000a3";
const STOPPED = "00000000-0000-4000-8000-0000000000a4";
const NO_EMAIL = "00000000-0000-4000-8000-0000000000a5";

const TODAY = "2027-03-01";
const KEY = "consent-v1";
// The words 0062 records for that key: the app's copy.tripReminders.consent
// (src/lib/db/trip-reminders-wording.test.ts keeps the two equal).
let WORDS = "";

let bench: Bench;
let admin: Client;

const plusDays = (n: number) => {
  const d = new Date(`${TODAY}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** A trip starting `inDays` after TODAY, with one city unless `cities` is 0. */
async function trip(user: string, inDays: number | null, cities = 1): Promise<string> {
  const start = inDays == null ? null : plusDays(inDays);
  const end = inDays == null ? null : plusDays(inDays + 3);
  const { rows } = await admin.query("insert into trips (user_id, start_date, end_date) values ($1, $2, $3) returning id", [user, start, end]);
  const id = rows[0].id as string;
  if (cities > 0) {
    await admin.query(
      "insert into trip_cities (trip_id, city_id, nights, sort_order, arrive_date, depart_date) values ($1, 'kyoto-city', 3, 0, $2, $3)",
      [id, start, end],
    );
  }
  return id;
}

type Due = { trip_id: string; user_id: string; email: string; kind: string; start_date: string };

async function due(today = TODAY, limit = 100): Promise<Due[]> {
  const c = await bench.admin();
  await c.query("set role service_role");
  const { rows } = await c.query("select trip_id, user_id, email, kind, start_date::text from due_trip_reminders($1::date, $2)", [today, limit]);
  return rows as Due[];
}

/** The claim's token (its claimed_at), or null when nothing was claimed. */
async function claimToken(c: Client, t: string, kind: string, start: string, today = TODAY): Promise<string | null> {
  const { rows } = await c.query("select claim_trip_reminder($1, $2, $3::date, $4::date)::text as at", [t, kind, start, today]);
  return rows[0].at as string | null;
}

async function claim(c: Client, t: string, kind: string, start: string, today = TODAY): Promise<boolean> {
  return (await claimToken(c, t, kind, start, today)) != null;
}

async function mark(c: Client, t: string, kind: string, token: string | null, status: string): Promise<boolean> {
  const { rows } = await c.query("select mark_trip_reminder($1, $2, $3::timestamptz, $4) as ok", [t, kind, token, status]);
  return rows[0].ok as boolean;
}

const sendRow = async (t: string, kind: string) =>
  (await admin.query("select status, attempts from trip_reminder_sends where trip_id = $1 and kind = $2", [t, kind])).rows[0] as { status: string; attempts: number } | undefined;

async function serviceRole(): Promise<Client> {
  const c = await bench.admin();
  await c.query("set role service_role");
  return c;
}

beforeAll(async () => {
  bench = await startBench();
  admin = await bench.admin();
  await admin.query(`
    insert into regions (id, name) values ('kansai', 'Kansai');
    insert into prefectures (id, region_id, name) values ('kyoto', 'kansai', 'Kyoto');
    insert into cities (id, prefecture_id, name) values ('kyoto-city', 'kyoto', 'Kyoto');
  `);
  await admin.query(
    `insert into auth.users (id, email, email_confirmed_at) values
      ($1, 'on@example.test', now()), ($2, 'off@example.test', now()), ($3, 'unconfirmed@example.test', null),
      ($4, 'stopped@example.test', now()), ($5, null, now())`,
    [ON, OFF, UNCONFIRMED, STOPPED, NO_EMAIL],
  );
  WORDS = (await admin.query("select public.trip_reminder_wording($1) as w", [KEY])).rows[0].w;
  expect(WORDS.length).toBeGreaterThan(20);
  for (const user of [ON, UNCONFIRMED, STOPPED, NO_EMAIL]) {
    const t = await bench.traveller(user);
    await t.query("select set_trip_reminders(true, 'settings', $1)", [KEY]);
  }
  const stopped = await bench.traveller(STOPPED);
  await stopped.query("select set_trip_reminders(false, 'settings', $1)", [KEY]);
}, 120_000);

afterAll(async () => {
  await bench?.stop();
});

describe("who is due", () => {
  it("a week before (from seven days down to three) and the day before, Japan dates, nothing else", async () => {
    const week = await trip(ON, 7);
    const weekLate = await trip(ON, 3);
    const eve = await trip(ON, 1);
    const ids = {
      tooEarly: await trip(ON, 8),
      between: await trip(ON, 2),
      startsToday: await trip(ON, 0),
      started: await trip(ON, -2),
      noDates: await trip(ON, null),
      noCities: await trip(ON, 7, 0),
    };
    const rows = await due();
    const mine = new Map(rows.map((r) => [`${r.trip_id}/${r.kind}`, r]));
    expect(mine.get(`${week}/week`)).toMatchObject({ user_id: ON, email: "on@example.test", start_date: plusDays(7) });
    expect(mine.has(`${weekLate}/week`)).toBe(true);
    expect(mine.get(`${eve}/eve`)).toMatchObject({ start_date: plusDays(1) });
    // The day before gets only its own; a week reminder never goes that late.
    expect(mine.has(`${eve}/week`)).toBe(false);
    for (const id of Object.values(ids)) expect(rows.some((r) => r.trip_id === id)).toBe(false);
  });

  it("only for owners who switched reminders on and have a confirmed address", async () => {
    const off = await trip(OFF, 7);
    const unconfirmed = await trip(UNCONFIRMED, 7);
    const stopped = await trip(STOPPED, 7);
    const noEmail = await trip(NO_EMAIL, 7);
    const rows = await due();
    for (const id of [off, unconfirmed, stopped, noEmail]) expect(rows.some((r) => r.trip_id === id)).toBe(false);
  });

  it("a trip whose dates moved is judged by its dates now", async () => {
    const t = await trip(ON, 7);
    await admin.query("update trips set start_date = $2, end_date = $3 where id = $1", [t, plusDays(20), plusDays(23)]);
    expect((await due()).some((r) => r.trip_id === t)).toBe(false);
  });

  it("is closed to travellers and visitors", async () => {
    const me = await bench.traveller(ON);
    await expect(me.query("select * from due_trip_reminders($1::date, 10)", [TODAY])).rejects.toThrow(/permission denied/);
    const anon = await bench.admin();
    await anon.query("set role anon");
    await expect(anon.query("select * from due_trip_reminders($1::date, 10)", [TODAY])).rejects.toThrow(/permission denied/);
  });
});

describe("claiming a reminder", () => {
  it("succeeds once; a second claim, and the due list, then leave it out", async () => {
    const t = await trip(ON, 6);
    const c = await serviceRole();
    expect(await claim(c, t, "week", plusDays(6))).toBe(true);
    expect(await claim(c, t, "week", plusDays(6))).toBe(false);
    expect((await due()).some((r) => r.trip_id === t && r.kind === "week")).toBe(false);
    // The day-before reminder is its own.
    expect(await claim(c, t, "eve", plusDays(6), plusDays(5))).toBe(true);
  });

  it("two runs at once: exactly one claim wins, every time", async () => {
    for (let n = 0; n < 20; n++) {
      const t = await trip(ON, 5);
      const [a, b] = [await serviceRole(), await serviceRole()];
      // The first holds its insert open; the second waits on it, then finds the row.
      await a.query("begin");
      expect(await claim(a, t, "week", plusDays(5))).toBe(true);
      const second = claim(b, t, "week", plusDays(5));
      await new Promise((r) => setTimeout(r, 20));
      await a.query("commit");
      expect(await second).toBe(false);
      const { rows } = await admin.query("select count(*)::int as n from trip_reminder_sends where trip_id = $1", [t]);
      expect(rows[0].n).toBe(1);
      await a.end();
      await b.end();
    }
  });

  it("refuses a trip that changed since the list was read", async () => {
    const c = await serviceRole();
    const moved = await trip(ON, 7);
    await admin.query("update trips set start_date = $2, end_date = $3 where id = $1", [moved, plusDays(30), plusDays(33)]);
    expect(await claim(c, moved, "week", plusDays(7))).toBe(false);
    // Moved, but still inside the window: the content was built for the old dates.
    const shifted = await trip(ON, 7);
    await admin.query("update trips set start_date = $2, end_date = $3 where id = $1", [shifted, plusDays(5), plusDays(8)]);
    expect(await claim(c, shifted, "week", plusDays(7))).toBe(false);

    const unconfirmed = await trip(UNCONFIRMED, 7);
    expect(await claim(c, unconfirmed, "week", plusDays(7))).toBe(false);

    const turnedOff = await trip(OFF, 7);
    expect(await claim(c, turnedOff, "week", plusDays(7))).toBe(false);

    const gone = await trip(ON, 7);
    await admin.query("delete from trips where id = $1", [gone]);
    expect(await claim(c, gone, "week", plusDays(7))).toBe(false);

    const outside = await trip(ON, 2);
    expect(await claim(c, outside, "week", plusDays(2))).toBe(false);
    expect(await claim(c, outside, "eve", plusDays(2))).toBe(false);
    await expect(claim(c, outside, "later", plusDays(2))).rejects.toThrow();
  });

  it("goes with the trip when it is deleted", async () => {
    const t = await trip(ON, 7);
    const c = await serviceRole();
    expect(await claim(c, t, "week", plusDays(7))).toBe(true);
    await admin.query("delete from trips where id = $1", [t]);
    const { rows } = await admin.query("select count(*)::int as n from trip_reminder_sends where trip_id = $1", [t]);
    expect(rows[0].n).toBe(0);
  });

  it("is closed to travellers, who can't read or write the sends either", async () => {
    const t = await trip(ON, 7);
    const me = await bench.traveller(ON);
    await expect(claim(me, t, "week", plusDays(7))).rejects.toThrow(/permission denied/);
    await expect(me.query("select * from trip_reminder_sends")).rejects.toThrow(/permission denied/);
    await expect(me.query("insert into trip_reminder_sends (trip_id, kind, start_date) values ($1, 'week', $2)", [t, plusDays(7)])).rejects.toThrow(/permission denied/);
  });
});

describe("after a claim: posting, retries and stale claims", () => {
  it("moves sending → posting → sent only with the claim's own token, and a sent reminder never comes back", async () => {
    const t = await trip(ON, 6);
    const c = await serviceRole();
    const token = await claimToken(c, t, "week", plusDays(6));
    expect(token).not.toBeNull();
    expect(await mark(c, t, "week", "2001-01-01T00:00:00Z", "posting")).toBe(false);
    expect(await mark(c, t, "week", token, "sent")).toBe(false); // not posted yet
    expect(await mark(c, t, "week", token, "posting")).toBe(true);
    expect(await mark(c, t, "week", token, "sent")).toBe(true);
    expect(await sendRow(t, "week")).toEqual({ status: "sent", attempts: 1 });
    expect((await due()).some((r) => r.trip_id === t)).toBe(false);
    expect(await claim(c, t, "week", plusDays(6))).toBe(false);
  });

  it("a send Resend refused for now ('retry') is due again, up to three tries; a failed one never", async () => {
    const t = await trip(ON, 6);
    const c = await serviceRole();
    for (let n = 1; n <= 3; n++) {
      expect((await due()).some((r) => r.trip_id === t && r.kind === "week")).toBe(true);
      const token = await claimToken(c, t, "week", plusDays(6));
      expect(token).not.toBeNull();
      expect(await mark(c, t, "week", token, "posting")).toBe(true);
      expect(await mark(c, t, "week", token, "retry")).toBe(true);
      expect((await sendRow(t, "week"))?.attempts).toBe(n);
    }
    expect((await due()).some((r) => r.trip_id === t)).toBe(false);
    expect(await claim(c, t, "week", plusDays(6))).toBe(false);

    const failed = await trip(ON, 6);
    const token = await claimToken(c, failed, "week", plusDays(6));
    await mark(c, failed, "week", token, "posting");
    expect(await mark(c, failed, "week", token, "failed")).toBe(true);
    expect((await due()).some((r) => r.trip_id === failed)).toBe(false);
    expect(await claim(c, failed, "week", plusDays(6))).toBe(false);
  });

  it("a claim left in 'sending' for over 30 minutes (a run cut off before posting) can be claimed again; one left in 'posting' never", async () => {
    const c = await serviceRole();
    const stuck = await trip(ON, 6);
    await claimToken(c, stuck, "week", plusDays(6));
    expect(await claim(c, stuck, "week", plusDays(6))).toBe(false);
    // Younger than 30 minutes: the first run may still be working on it.
    await admin.query("update trip_reminder_sends set claimed_at = now() - interval '29 minutes' where trip_id = $1", [stuck]);
    expect((await due()).some((r) => r.trip_id === stuck)).toBe(false);
    expect(await claim(c, stuck, "week", plusDays(6))).toBe(false);
    await admin.query("update trip_reminder_sends set claimed_at = now() - interval '31 minutes' where trip_id = $1", [stuck]);
    expect((await due()).some((r) => r.trip_id === stuck)).toBe(true);
    expect(await claim(c, stuck, "week", plusDays(6))).toBe(true);
    expect((await sendRow(stuck, "week"))?.attempts).toBe(2);

    const posted = await trip(ON, 6);
    const token = await claimToken(c, posted, "week", plusDays(6));
    await mark(c, posted, "week", token, "posting");
    await admin.query("update trip_reminder_sends set claimed_at = now() - interval '2 days' where trip_id = $1", [posted]);
    expect((await due()).some((r) => r.trip_id === posted)).toBe(false);
    expect(await claim(c, posted, "week", plusDays(6))).toBe(false);
  });

  it("a slow first sender and a reclaim: only one of them ever posts (at most once, every time)", async () => {
    for (let n = 0; n < 20; n++) {
      const t = await trip(ON, 5);
      const [slow, other] = [await serviceRole(), await serviceRole()];
      const first = await claimToken(slow, t, "week", plusDays(5));
      // The first run stalls past the 30 minutes before it posts.
      const { rows } = await admin.query("update trip_reminder_sends set claimed_at = claimed_at - interval '31 minutes' where trip_id = $1 returning claimed_at::text as at", [t]);
      const stale = rows[0].at as string;
      expect(stale).not.toBe(first);
      // Both race: the stalled sender's posting mark and another run's reclaim.
      const [posted, reclaimed] = await Promise.all([mark(slow, t, "week", stale, "posting"), claimToken(other, t, "week", plusDays(5))]);
      const secondPosted = reclaimed ? await mark(other, t, "week", reclaimed, "posting") : false;
      const stalePostedAfter = reclaimed && !posted ? await mark(slow, t, "week", stale, "posting") : false;
      expect([posted, secondPosted, stalePostedAfter].filter(Boolean)).toHaveLength(1);
      await slow.end();
      await other.end();
    }
  });

  it("two runs reclaiming one retry at once: exactly one wins", async () => {
    for (let n = 0; n < 20; n++) {
      const t = await trip(ON, 5);
      const c = await serviceRole();
      const token = await claimToken(c, t, "week", plusDays(5));
      await mark(c, t, "week", token, "posting");
      await mark(c, t, "week", token, "retry");
      await c.end();
      const [a, b] = [await serviceRole(), await serviceRole()];
      const got = await Promise.all([claim(a, t, "week", plusDays(5)), claim(b, t, "week", plusDays(5))]);
      expect(got.filter(Boolean)).toHaveLength(1);
      expect((await sendRow(t, "week"))?.attempts).toBe(2);
      await a.end();
      await b.end();
    }
  });

  it("marking is closed to travellers", async () => {
    const me = await bench.traveller(ON);
    const t = await trip(ON, 6);
    await expect(mark(me, t, "week", null, "sent")).rejects.toThrow(/permission denied/);
  });
});

describe("the traveller's switch", () => {
  const FRESH = "00000000-0000-4000-8000-0000000000b1";

  it("starts off: no row until the traveller chooses", async () => {
    await admin.query("insert into auth.users (id, email, email_confirmed_at) values ($1, 'fresh@example.test', now())", [FRESH]);
    const { rows } = await admin.query("select * from trip_reminder_choices where user_id = $1", [FRESH]);
    expect(rows).toHaveLength(0);
  });

  it("a yes records when (the database's time), where and the words shown", async () => {
    const me = await bench.traveller(FRESH);
    const before = Date.now();
    await me.query("select set_trip_reminders(true, 'trip', $1)", [KEY]);
    const { rows } = await me.query("select enabled, changed_from, wording, yes_at, yes_from, yes_wording, changed_at from trip_reminder_choices");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ enabled: true, changed_from: "trip", wording: WORDS, yes_from: "trip", yes_wording: WORDS });
    expect((rows[0].yes_at as Date).getTime()).toBeGreaterThanOrEqual(before - 5000);
  });

  it("the same answer again changes nothing, so the first yes stands", async () => {
    const me = await bench.traveller(FRESH);
    const first = (await admin.query("select yes_at, changed_at from trip_reminder_choices where user_id = $1", [FRESH])).rows[0];
    await new Promise((r) => setTimeout(r, 10));
    await me.query("select set_trip_reminders(true, 'settings', $1)", [KEY]);
    const again = (await admin.query("select yes_at, changed_at, changed_from from trip_reminder_choices where user_id = $1", [FRESH])).rows[0];
    expect(again).toEqual({ ...first, changed_from: "trip" });
  });

  it("off keeps the last yes on record", async () => {
    const me = await bench.traveller(FRESH);
    await me.query("select set_trip_reminders(false, 'settings', $1)", [KEY]);
    const { rows } = await admin.query("select enabled, changed_from, wording, yes_from, yes_wording from trip_reminder_choices where user_id = $1", [FRESH]);
    expect(rows[0]).toEqual({ enabled: false, changed_from: "settings", wording: WORDS, yes_from: "trip", yes_wording: WORDS });
  });

  it("can't be written past the function, nor read for someone else", async () => {
    const me = await bench.traveller(FRESH);
    await expect(me.query("update trip_reminder_choices set enabled = true, yes_at = '2001-01-01' where user_id = $1", [FRESH])).rejects.toThrow(/permission denied/);
    await expect(me.query("insert into trip_reminder_choices (user_id, enabled, changed_from, wording) values ($1, true, 'settings', 'x')", [OFF])).rejects.toThrow(/permission denied/);
    await expect(me.query("delete from trip_reminder_choices where user_id = $1", [FRESH])).rejects.toThrow(/permission denied/);
    const others = await me.query("select user_id from trip_reminder_choices where user_id <> $1", [FRESH]);
    expect(others.rows).toHaveLength(0);
  });

  it("records only words Bento showed: an unknown wording key, a place it doesn't know, and visitors are refused", async () => {
    const me = await bench.traveller(FRESH);
    await expect(me.query("select set_trip_reminders(true, 'email', $1)", [KEY])).rejects.toThrow();
    await expect(me.query("select set_trip_reminders(true, 'settings', '')")).rejects.toThrow();
    await expect(me.query("select set_trip_reminders(true, 'settings', $1)", ["I agreed to nothing of the sort."])).rejects.toThrow(/unknown wording/);
    // A key Bento has, but not consent: the stop link's words.
    await expect(me.query("select set_trip_reminders(true, 'settings', 'stop-link-v1')")).rejects.toThrow(/unknown wording/);
    const anon = await bench.admin();
    await anon.query("set role anon");
    await expect(anon.query("select set_trip_reminders(true, 'settings', $1)", [KEY])).rejects.toThrow(/permission denied/);
  });

  it("turning off works even when the account's daily write allowance is used up", async () => {
    const me = await bench.traveller(FRESH);
    await me.query("select set_trip_reminders(true, 'settings', $1)", [KEY]);
    await admin.query("insert into write_usage (user_id, at, bytes) values ($1, now(), 20 * 1024 * 1024)", [FRESH]);
    await me.query("select set_trip_reminders(false, 'settings', $1)", [KEY]);
    expect((await admin.query("select enabled from trip_reminder_choices where user_id = $1", [FRESH])).rows[0].enabled).toBe(false);
  });

  it("goes with the account", async () => {
    await admin.query("delete from auth.users where id = $1", [FRESH]);
    const { rows } = await admin.query("select count(*)::int as n from trip_reminder_choices where user_id = $1", [FRESH]);
    expect(rows[0].n).toBe(0);
  });
});

describe("the stop link", () => {
  const LINKED = "00000000-0000-4000-8000-0000000000c1";

  it("turns reminders off for that account only, from 'email', keeping the yes", async () => {
    await admin.query("insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values ($1, 'linked@example.test', now(), $2)", [LINKED, { newsletter: { on: true } }]);
    const me = await bench.traveller(LINKED);
    await me.query("select set_trip_reminders(true, 'settings', $1)", [KEY]);
    const c = await serviceRole();
    const { rows } = await c.query("select stop_trip_reminders($1) as changed", [LINKED]);
    expect(rows[0].changed).toBe(true);
    const row = (await admin.query("select enabled, changed_from, wording, yes_wording from trip_reminder_choices where user_id = $1", [LINKED])).rows[0];
    expect(row).toEqual({ enabled: false, changed_from: "email", wording: (await admin.query("select public.trip_reminder_wording('stop-link-v1') as w")).rows[0].w, yes_wording: WORDS });
    // Nothing else of the account's changes: the newsletter answer stays.
    const meta = (await admin.query("select raw_user_meta_data from auth.users where id = $1", [LINKED])).rows[0].raw_user_meta_data;
    expect(meta).toEqual({ newsletter: { on: true } });
    // ON's reminders are untouched.
    expect((await admin.query("select enabled from trip_reminder_choices where user_id = $1", [ON])).rows[0].enabled).toBe(true);
  });

  it("a second tap, or an account that never said yes, changes nothing", async () => {
    const c = await serviceRole();
    expect((await c.query("select stop_trip_reminders($1) as changed", [LINKED])).rows[0].changed).toBe(false);
    expect((await c.query("select stop_trip_reminders($1) as changed", [OFF])).rows[0].changed).toBe(false);
    expect((await admin.query("select count(*)::int as n from trip_reminder_choices where user_id = $1", [OFF])).rows[0].n).toBe(0);
  });

  it("is closed to travellers and visitors", async () => {
    const me = await bench.traveller(ON);
    await expect(me.query("select stop_trip_reminders($1)", [ON])).rejects.toThrow(/permission denied/);
  });
});

describe("either deploy order", () => {
  it("before 0062, the reads fail as 'no such table' (42P01), which the app reads as not ready", async () => {
    const old = await startBench({ before: "0062" });
    try {
      const c = await old.admin();
      await c.query("insert into auth.users (id) values ($1)", [ON]);
      const t = await old.traveller(ON);
      const err = await t.query("select enabled from trip_reminder_choices").catch((e) => e);
      expect(err.code).toBe("42P01");
    } finally {
      await old.stop();
    }
  });
});

// The runbook's undo (docs/bento/50-operations/deploying.md), run as written,
// then 0062 again: nothing of it is left, and it applies cleanly once more.
describe("undoing 0062 as the runbook says", () => {
  it("removes both tables and every function, and 0062 applies again after", async () => {
    const doc = readFileSync(path.resolve(MIGRATIONS_DIR, "../../../docs/bento/50-operations/deploying.md"), "utf8");
    const undo = doc.match(/```sql\n(-- Undo 0062\n[\s\S]*?)```/)?.[1];
    expect(undo).toBeTruthy();
    const b = await startBench();
    try {
      const c = await b.admin();
      await c.query(undo!);
      const left = await c.query(`select
        (select count(*)::int from information_schema.tables where table_name like 'trip_reminder%') as tables,
        (select count(*)::int from pg_proc where proname in ('set_trip_reminders', 'stop_trip_reminders', 'trip_reminder_window', 'due_trip_reminders', 'claim_trip_reminder', 'mark_trip_reminder', 'trip_reminder_wording', 'trip_reminder_reclaimable')) as fns`);
      expect(left.rows[0]).toEqual({ tables: 0, fns: 0 });
      await c.query(readFileSync(path.join(MIGRATIONS_DIR, "0062_trip_reminders.sql"), "utf8"));
      // And running it a second time changes nothing.
      await c.query(readFileSync(path.join(MIGRATIONS_DIR, "0062_trip_reminders.sql"), "utf8"));
    } finally {
      await b.stop();
    }
  });
});
