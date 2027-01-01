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

/** The migrations on main when the convention began (2 January 2027),
 *  exactly: every other migration file needs an undo file, whatever its
 *  number (a 0059 or 0061 opened earlier on another branch too). */
const BEFORE_THE_CONVENTION = new Set([
  "0001_reference_data.sql",
  "0002_user_data.sql",
  "0003_rls.sql",
  "0004_storage.sql",
  "0005_lock_down_definer_functions.sql",
  "0006_curation.sql",
  "0007_transit_edges_operator_km.sql",
  "0008_places_seasons.sql",
  "0009_chat_diffs.sql",
  "0010_atomic_writes.sql",
  "0011_vault.sql",
  "0012_rate_limit.sql",
  "0013_lock_public_views.sql",
  "0014_spend_reservations.sql",
  "0015_atomic_trip_edits.sql",
  "0016_date_proposals.sql",
  "0017_booking_planned_on.sql",
  "0018_booking_time_known.sql",
  "0019_trip_reviews.sql",
  "0020_trip_sharing.sql",
  "0021_admin_roster.sql",
  "0022_definer_search_path.sql",
  "0023_analytics_deletions.sql",
  "0024_share_expiry.sql",
  "0025_place_review_notes.sql",
  "0026_hours_vary.sql",
  "0027_place_backgrounds.sql",
  "0028_trip_dates_guard.sql",
  "0029_security_hardening.sql",
  "0030_renew_trip_share.sql",
  "0031_stale_proposals.sql",
  "0032_yearly_closures.sql",
  "0033_evening_only.sql",
  "0034_query_indexes.sql",
  "0035_place_data_1123.sql",
  "0036_custom_stops.sql",
  "0037_swap_days.sql",
  "0038_checked_day_city.sql",
  "0039_shared_stop_facts.sql",
  "0040_shared_day_city.sql",
  "0041_stale_date_proposals.sql",
  "0042_hakone_data.sql",
  "0043_place_fixes.sql",
  "0044_ride_picks.sql",
  "0045_flight_mode.sql",
  "0046_dated_hours.sql",
  "0048_holiday_shifts.sql",
  "0049_maintenance_closures.sql",
  "0050_himeji_closures.sql",
  "0051_travel_news_fixes.sql",
  "0052_spend_holds.sql",
  "0053_western_art_closures.sql",
  "0054_trip_fingerprint.sql",
  "0055_part_closures.sql",
  "0056_sagano_train_hours.sql",
  "0057_adult_confirmation.sql",
  "0060_shrine_hours.sql",
  "0062_trip_reminders.sql",
]);

/** The migrations that need an undo file and have none. */
function missingUndos(migrations: string[], undos: string[]): string[] {
  const have = new Set(undos);
  return migrations.filter((f) => !BEFORE_THE_CONVENTION.has(f) && !have.has(f));
}

const undoFiles = () => (existsSync(UNDO_DIR) ? readdirSync(UNDO_DIR).filter((f) => f.endsWith(".sql")) : []);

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
    expect(missingUndos(migrationFiles(), undoFiles()), "add supabase/undo/<the migration's file name> (deploying.md, Undoing a migration)").toEqual([]);
  });

  it("asks for one whatever the number: a 0059 or a 0061 added now needs one too", () => {
    const now = [...BEFORE_THE_CONVENTION];
    expect(missingUndos([...now, "0059_place_shelter.sql", "0061_accept_days_on_moved_dates.sql", "0063_next.sql"], [])).toEqual(["0059_place_shelter.sql", "0061_accept_days_on_moved_dates.sql", "0063_next.sql"]);
    expect(missingUndos([...now, "0059_place_shelter.sql"], ["0059_place_shelter.sql"])).toEqual([]);
  });

  it("the list of older migrations names only files that exist", () => {
    for (const f of BEFORE_THE_CONVENTION) expect(migrationFiles(), f).toContain(f);
  });

  it("every undo file names a migration that exists", () => {
    for (const f of undoFiles()) expect(migrationFiles(), f).toContain(f);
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
