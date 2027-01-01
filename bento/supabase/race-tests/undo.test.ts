// Every migration's undo, run on the bench: the migration, then its undo,
// must leave the schema as it was before the migration (tables, columns,
// constraints, indexes, functions, triggers, policies, views, grants), and
// the migration must apply again after it. The convention
// (docs/bento/50-operations/deploying.md, "Undoing a migration"): each new
// migration `supabase/migrations/NNNN_name.sql` ships with
// `supabase/undo/NNNN_name.sql`. Migrations older than the convention are
// listed below and keep what they have (0057's and 0062's undo are in
// deploying.md, tested in their own bench files and here too).
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MIGRATIONS_DIR, migrationFiles, undoRoundTrip } from "./harness";

const UNDO_DIR = path.resolve(MIGRATIONS_DIR, "../undo");
const DEPLOYING = path.resolve(MIGRATIONS_DIR, "../../../docs/bento/50-operations/deploying.md");

/** Migrations made before every migration shipped with an undo file. */
const BEFORE_THE_CONVENTION = new Set(migrationFiles().filter((f) => f <= "0062_trip_reminders.sql"));

/** The undo scripts: files in supabase/undo/, and the runbook's blocks
 *  ("-- Undo NNNN") for migrations from before the convention. */
function undoScripts(): { migration: string; undo: string; from: string }[] {
  const out: { migration: string; undo: string; from: string }[] = [];
  const files = existsSync(UNDO_DIR) ? readdirSync(UNDO_DIR).filter((f) => f.endsWith(".sql")) : [];
  for (const f of files) out.push({ migration: f, undo: readFileSync(path.join(UNDO_DIR, f), "utf8"), from: `supabase/undo/${f}` });
  const doc = readFileSync(DEPLOYING, "utf8");
  for (const m of doc.matchAll(/```sql\n(-- Undo (\d{4})\n[\s\S]*?)```/g)) {
    const migration = migrationFiles().find((f) => f.startsWith(`${m[2]}_`));
    if (migration) out.push({ migration, undo: m[1], from: `deploying.md (${m[2]})` });
  }
  return out;
}

describe("the undo convention", () => {
  it("every migration since the convention has an undo file of the same name", () => {
    const missing = migrationFiles().filter((f) => !BEFORE_THE_CONVENTION.has(f) && !existsSync(path.join(UNDO_DIR, f)));
    expect(missing, "add supabase/undo/<the migration's file name> (deploying.md, Undoing a migration)").toEqual([]);
  });

  it("every undo file names a migration that exists", () => {
    const files = existsSync(UNDO_DIR) ? readdirSync(UNDO_DIR).filter((f) => f.endsWith(".sql")) : [];
    for (const f of files) expect(migrationFiles(), f).toContain(f);
  });

  for (const s of undoScripts()) {
    it(`${s.from} undoes ${s.migration}, and the migration applies again after`, async () => {
      // The bench stops before the migration: the database as it was. Then
      // the migration, its undo, a comparison, and the migration again.
      const diff = await undoRoundTrip({ before: s.migration, migration: readFileSync(path.join(MIGRATIONS_DIR, s.migration), "utf8"), undo: s.undo });
      expect(diff).toEqual({ missing: [], extra: [], reapply: null });
    });
  }
});

describe("the round trip itself", () => {
  // A migration made up for this test, after every real one.
  const migration = `
    create table public.undo_probe (id int primary key, note text);
    alter table public.undo_probe enable row level security;
    create function public.undo_probe_count() returns int language sql stable set search_path = public, pg_temp as $$ select count(*)::int from public.undo_probe $$;
    grant select on public.undo_probe to authenticated;`;

  it("passes a complete undo", async () => {
    const diff = await undoRoundTrip({ migration, undo: "drop function public.undo_probe_count(); drop table public.undo_probe;" });
    expect(diff).toEqual({ missing: [], extra: [], reapply: null });
  });

  it("catches an undo that leaves a function behind", async () => {
    const diff = await undoRoundTrip({ migration, undo: "drop table public.undo_probe; create or replace function public.undo_probe_count() returns int language sql as $$ select 0 $$;" });
    expect(diff.extra.some((r) => r.includes("undo_probe_count"))).toBe(true);
    expect(diff.reapply).toMatch(/already exists/);
  });

  it("catches an undo that drops something the migration didn't make", async () => {
    const diff = await undoRoundTrip({ migration, undo: "drop function public.undo_probe_count(); drop table public.undo_probe; revoke select on public.trips from authenticated;" });
    expect(diff.missing.some((r) => r.includes("trips") && r.includes("SELECT"))).toBe(true);
  });
});
