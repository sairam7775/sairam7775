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
const WORDS = "Email me a week before each trip and the day before.";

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

async function claim(c: Client, t: string, kind: string, start: string, today = TODAY): Promise<boolean> {
  const { rows } = await c.query("select claim_trip_reminder($1, $2, $3::date, $4::date) as ok", [t, kind, start, today]);
  return rows[0].ok as boolean;
}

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
  for (const user of [ON, UNCONFIRMED, STOPPED, NO_EMAIL]) {
    const t = await bench.traveller(user);
    await t.query("select set_trip_reminders(true, 'settings', $1)", [WORDS]);
  }
  const stopped = await bench.traveller(STOPPED);
  await stopped.query("select set_trip_reminders(false, 'settings', $1)", [WORDS]);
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
    await me.query("select set_trip_reminders(true, 'trip', $1)", [WORDS]);
    const { rows } = await me.query("select enabled, changed_from, wording, yes_at, yes_from, yes_wording, changed_at from trip_reminder_choices");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ enabled: true, changed_from: "trip", wording: WORDS, yes_from: "trip", yes_wording: WORDS });
    expect((rows[0].yes_at as Date).getTime()).toBeGreaterThanOrEqual(before - 5000);
  });

  it("the same answer again changes nothing, so the first yes stands", async () => {
    const me = await bench.traveller(FRESH);
    const first = (await admin.query("select yes_at, changed_at from trip_reminder_choices where user_id = $1", [FRESH])).rows[0];
    await new Promise((r) => setTimeout(r, 10));
    await me.query("select set_trip_reminders(true, 'settings', 'Other words')");
    const again = (await admin.query("select yes_at, changed_at, changed_from from trip_reminder_choices where user_id = $1", [FRESH])).rows[0];
    expect(again).toEqual({ ...first, changed_from: "trip" });
  });

  it("off keeps the last yes on record", async () => {
    const me = await bench.traveller(FRESH);
    await me.query("select set_trip_reminders(false, 'settings', 'Off words')");
    const { rows } = await admin.query("select enabled, changed_from, wording, yes_from, yes_wording from trip_reminder_choices where user_id = $1", [FRESH]);
    expect(rows[0]).toEqual({ enabled: false, changed_from: "settings", wording: "Off words", yes_from: "trip", yes_wording: WORDS });
  });

  it("can't be written past the function, nor read for someone else", async () => {
    const me = await bench.traveller(FRESH);
    await expect(me.query("update trip_reminder_choices set enabled = true, yes_at = '2001-01-01' where user_id = $1", [FRESH])).rejects.toThrow(/permission denied/);
    await expect(me.query("insert into trip_reminder_choices (user_id, enabled, changed_from, wording) values ($1, true, 'settings', 'x')", [OFF])).rejects.toThrow(/permission denied/);
    await expect(me.query("delete from trip_reminder_choices where user_id = $1", [FRESH])).rejects.toThrow(/permission denied/);
    const others = await me.query("select user_id from trip_reminder_choices where user_id <> $1", [FRESH]);
    expect(others.rows).toHaveLength(0);
  });

  it("refuses a place it doesn't know, a missing wording, and visitors", async () => {
    const me = await bench.traveller(FRESH);
    await expect(me.query("select set_trip_reminders(true, 'email', $1)", [WORDS])).rejects.toThrow();
    await expect(me.query("select set_trip_reminders(true, 'settings', '')")).rejects.toThrow();
    const anon = await bench.admin();
    await anon.query("set role anon");
    await expect(anon.query("select set_trip_reminders(true, 'settings', $1)", [WORDS])).rejects.toThrow(/permission denied/);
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
    await me.query("select set_trip_reminders(true, 'settings', $1)", [WORDS]);
    const c = await serviceRole();
    const { rows } = await c.query("select stop_trip_reminders($1, 'Stop words') as changed", [LINKED]);
    expect(rows[0].changed).toBe(true);
    const row = (await admin.query("select enabled, changed_from, wording, yes_wording from trip_reminder_choices where user_id = $1", [LINKED])).rows[0];
    expect(row).toEqual({ enabled: false, changed_from: "email", wording: "Stop words", yes_wording: WORDS });
    // Nothing else of the account's changes: the newsletter answer stays.
    const meta = (await admin.query("select raw_user_meta_data from auth.users where id = $1", [LINKED])).rows[0].raw_user_meta_data;
    expect(meta).toEqual({ newsletter: { on: true } });
    // ON's reminders are untouched.
    expect((await admin.query("select enabled from trip_reminder_choices where user_id = $1", [ON])).rows[0].enabled).toBe(true);
  });

  it("a second tap, or an account that never said yes, changes nothing", async () => {
    const c = await serviceRole();
    expect((await c.query("select stop_trip_reminders($1, 'Stop words') as changed", [LINKED])).rows[0].changed).toBe(false);
    expect((await c.query("select stop_trip_reminders($1, 'Stop words') as changed", [OFF])).rows[0].changed).toBe(false);
    expect((await admin.query("select count(*)::int as n from trip_reminder_choices where user_id = $1", [OFF])).rows[0].n).toBe(0);
  });

  it("is closed to travellers and visitors", async () => {
    const me = await bench.traveller(ON);
    await expect(me.query("select stop_trip_reminders($1, 'x')", [ON])).rejects.toThrow(/permission denied/);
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
        (select count(*)::int from pg_proc where proname in ('set_trip_reminders', 'stop_trip_reminders', 'trip_reminder_window', 'due_trip_reminders', 'claim_trip_reminder')) as fns`);
      expect(left.rows[0]).toEqual({ tables: 0, fns: 0 });
      await c.query(readFileSync(path.join(MIGRATIONS_DIR, "0062_trip_reminders.sql"), "utf8"));
      // And running it a second time changes nothing.
      await c.query(readFileSync(path.join(MIGRATIONS_DIR, "0062_trip_reminders.sql"), "utf8"));
    } finally {
      await b.stop();
    }
  });
});
