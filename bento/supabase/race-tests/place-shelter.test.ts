// Shelter (0059) on a real Postgres with every migration (harness.ts): the
// check takes the three levels or null and nothing else, places_public shows
// the column to a signed-in traveller and stays read-only (and closed to
// anon), and 0059's updates set the seed's levels on rows already there,
// verified ones included. Not a race: this bench is the one place every
// migration runs on a real database.
import type { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { MIGRATIONS_DIR, startBench, type Bench } from "./harness";

let bench: Bench;
let admin: Client;
const USER = "00000000-0000-4000-8000-000000000059";

beforeAll(async () => {
  bench = await startBench();
  admin = await bench.admin();
  await admin.query(`
    insert into regions (id, name) values ('kansai', 'Kansai');
    insert into prefectures (id, region_id, name) values ('kyoto', 'kansai', 'Kyoto');
    insert into cities (id, prefecture_id, name, coverage_tier) values ('kyoto-city', 'kyoto', 'Kyoto', 'deep');
  `);
  await admin.query("insert into auth.users (id) values ($1)", [USER]);
  for (const [id, category] of [["kyt-sanjusangendo", "temple"], ["kyt-kinkakuji", "temple"], ["kyt-plain", "temple"]]) {
    await admin.query(
      `insert into places (id, city_id, name, category, duration_taste_min, duration_typical_min, duration_full_min, verification_status, verified_by, last_verified)
       values ($1, 'kyoto-city', $1, $2, 30, 60, 90, 'verified', 'bench', '2026-12-31')`,
      [id, category],
    );
  }
  // 0059's updates by id, run again now the rows are there (twice: it
  // changes nothing the second time).
  const sql = readFileSync(path.join(MIGRATIONS_DIR, "0059_place_shelter.sql"), "utf8");
  const updates = sql.slice(sql.indexOf("update places set shelter"));
  await admin.query(updates);
  await admin.query(updates);
}, 120_000);

afterAll(async () => {
  await bench?.stop();
});

describe("0059 on a real database", () => {
  it("sets the seed's own levels on verified rows, and leaves the others null", async () => {
    const { rows } = await admin.query("select id, shelter from places order by id");
    expect(Object.fromEntries(rows.map((r) => [r.id, r.shelter]))).toEqual({
      "kyt-kinkakuji": "outdoor",
      "kyt-plain": null,
      "kyt-sanjusangendo": "indoor",
    });
  });

  it.each(["covered", "Indoor", ""])("refuses %j", async (value) => {
    await expect(admin.query("update places set shelter = $1 where id = 'kyt-plain'", [value])).rejects.toThrow(/places_shelter_level/);
  });

  it("takes each level, and null", async () => {
    for (const v of ["indoor", "partly", "outdoor", null]) await admin.query("update places set shelter = $1 where id = 'kyt-plain'", [v]);
  });

  it("shows the column through places_public to a signed-in traveller, read-only, and nothing to anon", async () => {
    const c = await bench.traveller(USER);
    const { rows } = await c.query("select shelter from places_public where id = 'kyt-sanjusangendo'");
    expect(rows[0].shelter).toBe("indoor");
    await expect(c.query("update places_public set shelter = 'outdoor' where id = 'kyt-sanjusangendo'")).rejects.toThrow(/permission denied/);
    // The app's own column list from before 0059 still reads.
    await c.query("select id, dated_hours, part_closures from places_public");
    const anon = await bench.admin();
    await anon.query("set role anon");
    await expect(anon.query("select shelter from places_public")).rejects.toThrow(/permission denied/);
  });
});
