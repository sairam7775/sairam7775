// Part closures (0055) on a real Postgres with every migration (harness.ts):
// the check refuses what the exporter refuses, places_public shows the column
// to a signed-in traveller and stays read-only (and closed to anon), the loaded rows hold the seed's
// values, and shared_trip() sends them to an anonymous visitor in the shape
// the shared sheet reads, which says the part is shut on that date. Not a
// race: it is here because this bench is the one place every migration runs
// on a real database.
import type { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { copy } from "@/copy";
import { allPlaces } from "@/lib/places/seed";
import { sharedPlanFromJson } from "@/lib/trips/shared-plan";
import { sharedStopWarnings } from "@/lib/trips/stop-warnings";
import { MIGRATIONS_DIR, startBench, type Bench } from "./harness";

let bench: Bench;
let admin: Client;
const USER = "00000000-0000-4000-8000-000000000055";
const seed = (id: string) => allPlaces.find((p) => p.id === id)!;

/** A verified place row with what the shared sheet needs to check it. */
async function place(id: string, name: string, city: string) {
  await admin.query(
    `insert into places (id, city_id, name, category, duration_taste_min, duration_typical_min, duration_full_min, opens_at, closes_at,
       verification_status, verified_by, last_verified)
     values ($1, $2, $3, 'castle', 45, 90, 120, '08:45', '17:00', 'verified', 'bench', '2026-12-30')`,
    [id, city, name],
  );
}

beforeAll(async () => {
  bench = await startBench();
  admin = await bench.admin();
  await admin.query(`
    insert into regions (id, name) values ('kansai', 'Kansai'), ('kanto', 'Kanto');
    insert into prefectures (id, region_id, name) values ('kyoto', 'kansai', 'Kyoto'), ('tokyo', 'kanto', 'Tokyo');
    insert into cities (id, prefecture_id, name, coverage_tier) values ('kyoto-city', 'kyoto', 'Kyoto', 'deep'), ('tokyo-city', 'tokyo', 'Tokyo', 'deep');
  `);
  await admin.query("insert into auth.users (id) values ($1)", [USER]);
  await place("kyt-nijo-castle", "Nijo Castle", "kyoto-city");
  await place("tky-western-art-museum", "National Museum of Western Art", "tokyo-city");
  await place("kyt-plain", "Plain", "kyoto-city");
  // 0055's updates by id, run again now the rows are there (twice: it
  // changes nothing the second time).
  const sql = readFileSync(path.join(MIGRATIONS_DIR, "0055_part_closures.sql"), "utf8");
  const updates = sql.slice(sql.indexOf("update places set part_closures"));
  await admin.query(updates);
  await admin.query(updates);
}, 120_000);

afterAll(async () => {
  await bench?.stop();
});

describe("0055 on a real database", () => {
  it("holds the seed's values on the loaded rows, and none on the others", async () => {
    const { rows } = await admin.query("select id, part_closures from places order by id");
    expect(Object.fromEntries(rows.map((r) => [r.id, r.part_closures]))).toEqual({
      "kyt-nijo-castle": seed("kyt-nijo-castle").partClosures,
      "kyt-plain": [],
      "tky-western-art-museum": seed("tky-western-art-museum").partClosures,
    });
  });

  it.each([
    ["not an array", `{"part": "Keep", "dates": ["2027-01-05"]}`],
    ["an entry that isn't an object", `["Keep"]`],
    ["no part's name", `[{"dates": ["2027-01-05"]}]`],
    ["an empty part's name", `[{"part": " ", "dates": ["2027-01-05"]}]`],
    ["a part's name that isn't text", `[{"part": 5, "dates": ["2027-01-05"]}]`],
    ["no dates", `[{"part": "Keep"}]`],
    ["dates that aren't a list", `[{"part": "Keep", "dates": "2027-01-05"}]`],
    ["an empty list of dates", `[{"part": "Keep", "dates": []}]`],
    ["a date that isn't real", `[{"part": "Keep", "dates": ["2027-02-30"]}]`],
    ["a date not written YYYY-MM-DD", `[{"part": "Keep", "dates": ["2027-1-5"]}]`],
    ["a date that isn't text", `[{"part": "Keep", "dates": [20270105]}]`],
    ["a date twice", `[{"part": "Keep", "dates": ["2027-01-05", "2027-01-05"]}]`],
    ["a part twice", `[{"part": "Keep", "dates": ["2027-01-05"]}, {"part": "Keep", "dates": ["2027-01-06"]}]`],
  ])("refuses %s", async (_, value) => {
    await expect(admin.query("update places set part_closures = $1::jsonb where id = 'kyt-plain'", [value])).rejects.toThrow(/places_part_closures_ok/);
  });

  it("accepts an empty list and well-formed entries", async () => {
    await admin.query(`update places set part_closures = '[{"part": "Keep", "dates": ["2027-01-05", "2028-02-29"]}]' where id = 'kyt-plain'`);
    await admin.query(`update places set part_closures = '[]' where id = 'kyt-plain'`);
  });

  it("shows the column through places_public to a signed-in traveller, read-only, and nothing to anon", async () => {
    const c = await bench.traveller(USER);
    const { rows } = await c.query("select part_closures from places_public where id = 'kyt-nijo-castle'");
    expect(rows[0].part_closures).toEqual(seed("kyt-nijo-castle").partClosures);
    await expect(c.query("update places_public set part_closures = '[]' where id = 'kyt-nijo-castle'")).rejects.toThrow(/permission denied/);
    // The app's own column list from before 0055 still reads.
    await c.query("select id, dated_hours, closed_yearly from places_public");
    const anon = await bench.admin();
    await anon.query("set role anon");
    await expect(anon.query("select part_closures from places_public")).rejects.toThrow(/permission denied/);
    await expect(anon.query("update places_public set part_closures = '[]'")).rejects.toThrow(/permission denied/);
  });

  it("sends them on the shared sheet to a visitor with no account, which says the part is shut on that date", async () => {
    const { rows: [trip] } = await admin.query("insert into trips (user_id, start_date, end_date) values ($1, '2027-01-04', '2027-01-07') returning id", [USER]);
    await admin.query("insert into trip_cities (trip_id, city_id, nights, sort_order, arrive_date, depart_date) values ($1, 'kyoto-city', 3, 0, '2027-01-04', '2027-01-07')", [trip.id]);
    // Tuesday 5 January (the Ninomaru Palace) and Wednesday 6 January (nothing).
    for (const date of ["2027-01-05", "2027-01-06"]) {
      const { rows: [day] } = await admin.query("insert into itinerary_days (trip_id, city_id, date) values ($1, 'kyoto-city', $2) returning id", [trip.id, date]);
      await admin.query("insert into itinerary_items (day_id, place_id, sort_order, start_time, duration_min) values ($1, 'kyt-nijo-castle', 0, '10:00', 90)", [day.id]);
    }
    const { rows: [share] } = await admin.query("insert into trip_shares (trip_id) values ($1) returning token", [trip.id]);

    const anon = await bench.admin();
    await anon.query("set role anon");
    const { rows: [{ shared }] } = await anon.query("select shared_trip($1) as shared", [share.token]);
    expect(shared.places[0].part_closures).toEqual(seed("kyt-nijo-castle").partClosures);

    const plan = sharedPlanFromJson(shared);
    expect(plan).not.toBeNull();
    const lines = sharedStopWarnings(plan!);
    expect(lines.get("2027-01-05")?.get("kyt-nijo-castle")).toEqual([copy.plan.fit.partsShut(["Ninomaru Palace"])]);
    expect(lines.has("2027-01-06")).toBe(false);
  });
});
