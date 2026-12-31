// The "I'm 18 or older" record (0057) on a real Postgres with every
// migration (harness.ts): a traveller may set their own, only from empty to
// the database's now(), and never clear, change, backdate or delete it, nor
// touch anyone else's; email sign-up's metadata sets it when the account is
// made; and the app's reads from before 0057 still work after it, as the
// new read is told apart on a database without it. Not a race: it is here
// because this bench is the one place every migration runs for real.
import type { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { MIGRATIONS_DIR, startBench, type Bench } from "./harness";

const ME = "00000000-0000-4000-8000-000000000a18";
const OTHER = "00000000-0000-4000-8000-000000000b18";
const SIGNED_UP = "00000000-0000-4000-8000-000000000c18";
const GOOGLE = "00000000-0000-4000-8000-000000000d18";

let bench: Bench;
let admin: Client;
let me: Client;

const confirmedAt = async (id: string) =>
  (await admin.query("select adult_confirmed_at from user_preferences where user_id = $1", [id])).rows[0]?.adult_confirmed_at as Date | null | undefined;

beforeAll(async () => {
  bench = await startBench();
  admin = await bench.admin();
  // handle_new_user makes each account's row.
  await admin.query("insert into auth.users (id) values ($1), ($2)", [ME, OTHER]);
  me = await bench.traveller(ME);
}, 120_000);

afterAll(async () => {
  await bench?.stop();
});

describe("0057 on a real database", () => {
  it("starts empty for an account made without the tick", async () => {
    expect(await confirmedAt(ME)).toBeNull();
    await admin.query("insert into auth.users (id, raw_user_meta_data) values ($1, $2)", [GOOGLE, { full_name: "G" }]);
    expect(await confirmedAt(GOOGLE)).toBeNull();
  });

  it("is set when email sign-up's metadata carries the tick", async () => {
    const before = new Date();
    await admin.query("insert into auth.users (id, raw_user_meta_data) values ($1, $2)", [SIGNED_UP, { adult_confirmed: true }]);
    const at = await confirmedAt(SIGNED_UP);
    expect(at).toBeInstanceOf(Date);
    expect((at as Date).getTime()).toBeGreaterThanOrEqual(before.getTime() - 5000);
  });

  it("confirm_adult() sets the traveller's own, at the database's time, once", async () => {
    const { rows } = await me.query("select confirm_adult() as at");
    const first = await confirmedAt(ME);
    expect(first).toBeInstanceOf(Date);
    expect(rows[0].at).toEqual(first);
    // Again: the first time stands.
    const again = await me.query("select confirm_adult() as at");
    expect(again.rows[0].at).toEqual(first);
    expect(await confirmedAt(ME)).toEqual(first);
    expect(await confirmedAt(OTHER)).toBeNull();
  });

  it("a time the traveller sends is replaced by the database's", async () => {
    expect(await confirmedAt(OTHER)).toBeNull();
    const other = await bench.traveller(OTHER);
    await other.query("update user_preferences set adult_confirmed_at = '2001-01-01T00:00:00Z' where user_id = $1", [OTHER]);
    const at = await confirmedAt(OTHER);
    expect((at as Date).getUTCFullYear()).toBeGreaterThan(2001);
  });

  it("can't be cleared, changed or backdated once set", async () => {
    const first = await confirmedAt(ME);
    for (const value of ["null", "'2001-01-01T00:00:00Z'", "now() + interval '1 day'"]) {
      await expect(me.query(`update user_preferences set adult_confirmed_at = ${value} where user_id = $1`, [ME])).rejects.toThrow(/set once/);
    }
    // Not by an upsert either.
    await expect(
      me.query("insert into user_preferences (user_id, adult_confirmed_at) values ($1, null) on conflict (user_id) do update set adult_confirmed_at = excluded.adult_confirmed_at", [ME]),
    ).rejects.toThrow(/set once/);
    expect(await confirmedAt(ME)).toEqual(first);
  });

  it("other columns still save on a confirmed row", async () => {
    await me.query("update user_preferences set pace = 'relaxed' where user_id = $1", [ME]);
    const { rows } = await admin.query("select pace from user_preferences where user_id = $1", [ME]);
    expect(rows[0].pace).toBe("relaxed");
  });

  it("the row can't be deleted to start again", async () => {
    await expect(me.query("delete from user_preferences where user_id = $1", [ME])).rejects.toThrow(/permission denied/);
    expect(await confirmedAt(ME)).toBeInstanceOf(Date);
  });

  it("nobody sets another account's", async () => {
    const other = await bench.traveller(OTHER);
    const { rowCount } = await other.query("update user_preferences set adult_confirmed_at = now() where user_id = $1", [GOOGLE]);
    expect(rowCount).toBe(0);
    expect(await confirmedAt(GOOGLE)).toBeNull();
  });

  it("confirm_adult() is closed to visitors who aren't signed in", async () => {
    const anon = await bench.admin();
    await anon.query("set role anon");
    await expect(anon.query("select confirm_adult()")).rejects.toThrow(/permission denied/);
  });

  it("still makes a row for an account that somehow has none", async () => {
    await admin.query("delete from user_preferences where user_id = $1", [GOOGLE]);
    const google = await bench.traveller(GOOGLE);
    await google.query("select confirm_adult()");
    expect(await confirmedAt(GOOGLE)).toBeInstanceOf(Date);
  });
});

describe("either deploy order", () => {
  it("before 0057, the new read fails with 42703 naming the column, and the old reads work", async () => {
    const old = await startBench({ before: "0057" });
    try {
      const c = await old.admin();
      await c.query("insert into auth.users (id, raw_user_meta_data) values ($1, $2)", [ME, { adult_confirmed: true }]);
      const t = await old.traveller(ME);
      const err = await t.query("select adult_confirmed_at from user_preferences where user_id = $1", [ME]).catch((e) => e);
      expect(err.code).toBe("42703");
      expect(err.message).toMatch(/adult_confirmed_at/);
      const { rows } = await t.query("select pace, onboarded from user_preferences where user_id = $1", [ME]);
      expect(rows).toHaveLength(1);
    } finally {
      await old.stop();
    }
  });

  it("after 0057, the app's existing preference writes work unchanged", async () => {
    const t = await bench.traveller(OTHER);
    await t.query(
      "insert into user_preferences (user_id, pace, apply_dates_without_asking) values ($1, 'packed', true) on conflict (user_id) do update set pace = excluded.pace, apply_dates_without_asking = excluded.apply_dates_without_asking",
      [OTHER],
    );
    const { rows } = await admin.query("select pace, apply_dates_without_asking, adult_confirmed_at from user_preferences where user_id = $1", [OTHER]);
    expect(rows[0]).toMatchObject({ pace: "packed", apply_dates_without_asking: true });
    expect(rows[0].adult_confirmed_at).toBeInstanceOf(Date);
  });
});

// Email sign-ups made after the app's deploy but before 0057 is applied
// ticked the box, and the tick sits in their sign-up metadata: 0057 records
// it, at the time the account was made (the tick came with the sign-up),
// so they aren't asked again. Only a JSON true counts.
describe("0057 applied after sign-ups that ticked the box", () => {
  it("records their tick at the account's created time, and nothing for anyone else", async () => {
    const old = await startBench({ before: "0057" });
    try {
      const c = await old.admin();
      const at = "2026-12-31T01:02:03Z";
      const accounts: [string, unknown][] = [
        ["00000000-0000-4000-8000-0000000000f1", { adult_confirmed: true }],
        ["00000000-0000-4000-8000-0000000000f2", { adult_confirmed: "true" }],
        ["00000000-0000-4000-8000-0000000000f3", { adult_confirmed: false }],
        ["00000000-0000-4000-8000-0000000000f4", { full_name: "G" }],
        ["00000000-0000-4000-8000-0000000000f5", {}],
      ];
      for (const [id, meta] of accounts) await c.query("insert into auth.users (id, raw_user_meta_data, created_at) values ($1, $2, $3)", [id, meta, at]);
      const sql = readFileSync(path.join(MIGRATIONS_DIR, "0057_adult_confirmation.sql"), "utf8");
      await c.query(sql);
      // Safe to run again, and a second run changes nothing.
      await c.query(sql);
      const { rows } = await c.query("select user_id, adult_confirmed_at from user_preferences order by user_id");
      expect(Object.fromEntries(rows.map((r) => [r.user_id, r.adult_confirmed_at?.toISOString() ?? null]))).toEqual({
        "00000000-0000-4000-8000-0000000000f1": "2026-12-31T01:02:03.000Z",
        "00000000-0000-4000-8000-0000000000f2": null,
        "00000000-0000-4000-8000-0000000000f3": null,
        "00000000-0000-4000-8000-0000000000f4": null,
        "00000000-0000-4000-8000-0000000000f5": null,
      });
      // And the guard is in place after the backfill.
      const t = await old.traveller("00000000-0000-4000-8000-0000000000f1");
      await expect(t.query("update user_preferences set adult_confirmed_at = null where user_id = $1", ["00000000-0000-4000-8000-0000000000f1"])).rejects.toThrow(/set once/);
    } finally {
      await old.stop();
    }
  });
});

// The runbook's undo (docs/bento/50-operations/deploying.md), run as written:
// sign-up still makes a preferences row, and the table is as before 0057.
describe("undoing 0057 as the runbook says", () => {
  it("leaves sign-up working and the column, trigger and functions gone", async () => {
    const doc = readFileSync(path.resolve(MIGRATIONS_DIR, "../../../docs/bento/50-operations/deploying.md"), "utf8");
    const undo = doc.match(/```sql\n(-- Undo 0057\n[\s\S]*?)```/)?.[1];
    expect(undo).toBeTruthy();
    const b = await startBench();
    try {
      const c = await b.admin();
      await c.query(undo!);
      await c.query("insert into auth.users (id, raw_user_meta_data) values ($1, $2)", [ME, { adult_confirmed: true }]);
      const { rows } = await c.query("select count(*)::int as n from user_preferences where user_id = $1", [ME]);
      expect(rows[0].n).toBe(1);
      const left = await c.query(`select
        (select count(*)::int from information_schema.columns where table_name = 'user_preferences' and column_name = 'adult_confirmed_at') as col,
        (select count(*)::int from pg_proc where proname in ('confirm_adult', 'guard_adult_confirmed')) as fns,
        (select count(*)::int from pg_trigger where tgname = 'user_preferences_adult_guard') as trg,
        has_table_privilege('authenticated', 'public.user_preferences', 'delete') as can_delete`);
      expect(left.rows[0]).toEqual({ col: 0, fns: 0, trg: 0, can_delete: true });
    } finally {
      await b.stop();
    }
  });
});
