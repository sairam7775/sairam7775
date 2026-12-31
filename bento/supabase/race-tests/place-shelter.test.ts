// Shelter (0059) on a real Postgres with every migration (harness.ts): the
// check takes the three levels or null and nothing else, places_public shows
// the column to a signed-in traveller and stays read-only (and closed to
// anon), and 0059's updates set the seed's levels on rows already there,
// verified ones included; apply_proposal sets a day's rain mark only from a
// day that says under_cover, and a hand edit leaves it. Not a race: this bench is the one place every
// migration runs on a real database.
import type { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { MIGRATIONS_DIR, startBench, waitUntilQueuedOnTrip, type Bench } from "./harness";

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

  it("apply_proposal sets the day's rain mark only when the day says, and a hand edit keeps it", async () => {
    const c = await bench.traveller(USER);
    const { rows: [trip] } = await admin.query("insert into trips (user_id, start_date, end_date) values ($1, '2027-03-15', '2027-03-17') returning id", [USER]);
    await admin.query("insert into trip_cities (trip_id, city_id, nights, sort_order, arrive_date, depart_date) values ($1, 'kyoto-city', 2, 0, '2027-03-15', '2027-03-17')", [trip.id]);
    const item = { place_id: "kyt-sanjusangendo", sort_order: 0, start_time: "10:00", duration_min: 60, locked: false };
    const accept = async (day: Record<string, unknown>) => {
      const { rows: [m] } = await admin.query("insert into chat_messages (trip_id, role, content, proposed_diff, diff_status) values ($1, 'assistant', 'Rain', '{}', 'proposed') returning id", [trip.id]);
      const { rows: [r] } = await c.query("select apply_proposal($1, $2, null, $3::jsonb, null, null) as r", [trip.id, m.id, JSON.stringify([{ date: "2027-03-15", city_id: "kyoto-city", items: [item], ...day }])]);
      expect(r.r).toBe("applied");
      const { rows: [d] } = await admin.query("select under_cover from itinerary_days where trip_id = $1 and date = '2027-03-15'", [trip.id]);
      return d.under_cover;
    };
    expect(await accept({})).toBe(false);
    expect(await accept({ under_cover: true })).toBe(true);
    expect(await accept({})).toBe(true);
    await c.query("select replace_day_items($1, '2027-03-15', 'kyoto-city', $2::jsonb)", [trip.id, JSON.stringify([item])]);
    expect((await admin.query("select under_cover from itinerary_days where trip_id = $1", [trip.id])).rows[0].under_cover).toBe(true);
    expect(await accept({ under_cover: false })).toBe(false);
    // The traveller clears it themselves (the day box's Clear), through RLS.
    await accept({ under_cover: true });
    await c.query("update itinerary_days set under_cover = false where trip_id = $1 and date = '2027-03-15'", [trip.id]);
    expect((await admin.query("select under_cover from itinerary_days where trip_id = $1", [trip.id])).rows[0].under_cover).toBe(false);
  });

  it("refuses as stale a rain proposal made before the traveller cleared the mark, and changes nothing", async () => {
    const c = await bench.traveller(USER);
    const { rows: [trip] } = await admin.query("insert into trips (user_id, start_date, end_date) values ($1, '2027-03-15', '2027-03-17') returning id", [USER]);
    await admin.query("insert into trip_cities (trip_id, city_id, nights, sort_order, arrive_date, depart_date) values ($1, 'kyoto-city', 2, 0, '2027-03-15', '2027-03-17')", [trip.id]);
    const item = { place_id: "kyt-sanjusangendo", sort_order: 0, start_time: "10:00", duration_min: 60, locked: false };
    const offer = async (day: Record<string, unknown>) => {
      const { rows: [m] } = await admin.query("insert into chat_messages (trip_id, role, content, proposed_diff, diff_status) values ($1, 'assistant', 'Rain', '{}', 'proposed') returning id", [trip.id]);
      const { rows: [r] } = await c.query("select apply_proposal($1, $2, null, $3::jsonb, null, null) as r", [trip.id, m.id, JSON.stringify([{ date: "2027-03-15", city_id: "kyoto-city", items: [item], ...day }])]);
      const { rows: [msg] } = await admin.query("select diff_status from chat_messages where id = $1", [m.id]);
      const { rows: [d] } = await admin.query("select under_cover from itinerary_days where trip_id = $1 and date = '2027-03-15'", [trip.id]);
      return { outcome: r.r, status: msg.diff_status, mark: d?.under_cover };
    };
    // No day yet reads as unmarked.
    expect(await offer({ under_cover: true, under_cover_was: false })).toEqual({ outcome: "applied", status: "accepted", mark: true });
    // Cleared meanwhile: a proposal made while marked is stale.
    await c.query("update itinerary_days set under_cover = false where trip_id = $1", [trip.id]);
    expect(await offer({ under_cover: true, under_cover_was: true })).toEqual({ outcome: "stale_day", status: "rejected", mark: false });
    // One made against the mark as it is still applies.
    expect(await offer({ under_cover: true, under_cover_was: false })).toEqual({ outcome: "applied", status: "accepted", mark: true });
  });

  it("refuses as stale, cleanly, a proposal that moves the dates and re-plans a day whose mark was cleared", async () => {
    const c = await bench.traveller(USER);
    const { rows: [trip] } = await admin.query("insert into trips (user_id, start_date, end_date) values ($1, '2027-03-15', '2027-03-17') returning id", [USER]);
    await admin.query("insert into trip_cities (trip_id, city_id, nights, sort_order, arrive_date, depart_date) values ($1, 'kyoto-city', 2, 0, '2027-03-15', '2027-03-17')", [trip.id]);
    const item = { place_id: "kyt-sanjusangendo", sort_order: 0, start_time: "10:00", duration_min: 60, locked: false };
    const message = async () => (await admin.query("insert into chat_messages (trip_id, role, content, proposed_diff, diff_status) values ($1, 'assistant', 'Rain', '{}', 'proposed') returning id", [trip.id])).rows[0].id as string;
    // The 15th planned for rain, then cleared by the traveller.
    expect((await c.query("select apply_proposal($1, $2, null, $3::jsonb, null, null) as r", [trip.id, await message(), JSON.stringify([{ date: "2027-03-15", city_id: "kyoto-city", items: [item], under_cover: true, under_cover_was: false }])])).rows[0].r).toBe("applied");
    await c.query("update itinerary_days set under_cover = false where trip_id = $1", [trip.id]);
    // Made while it was marked: one day later, the day planned on its new date.
    const m = await message();
    const cities = [{ city_id: "kyoto-city", arrive_date: "2027-03-16", depart_date: "2027-03-18" }];
    const days = [{ date: "2027-03-16", city_id: "kyoto-city", items: [item], under_cover: true, under_cover_was: true }];
    const { rows: [r] } = await c.query(
      "select apply_proposal_with_dates($1, $2, '2027-03-15', '2027-03-17', $3::jsonb, 1, $4::jsonb, '{}'::uuid[], null, $5::jsonb) as r",
      [trip.id, m, JSON.stringify({ start_date: "2027-03-16", end_date: "2027-03-18" }), JSON.stringify(cities), JSON.stringify(days)],
    );
    expect(r.r).toBe("stale_day");
    // Closed as rejected, and nothing moved.
    expect((await admin.query("select diff_status from chat_messages where id = $1", [m])).rows[0].diff_status).toBe("rejected");
    expect((await admin.query("select start_date::text as s from trips where id = $1", [trip.id])).rows[0].s).toBe("2027-03-15");
    expect((await admin.query("select date::text as d, under_cover from itinerary_days where trip_id = $1", [trip.id])).rows).toEqual([{ d: "2027-03-15", under_cover: false }]);
  });

  // Clear and Accept at once, from two tabs: both take the trip lock, so one
  // waits for the other and the mark ends as the later one leaves it.
  describe("Clear and Accept at once", () => {
    const item = { place_id: "kyt-sanjusangendo", sort_order: 0, start_time: "10:00", duration_min: 60, locked: false };
    async function markedTrip() {
      const { rows: [trip] } = await admin.query("insert into trips (user_id, start_date, end_date) values ($1, '2027-03-15', '2027-03-17') returning id", [USER]);
      await admin.query("insert into trip_cities (trip_id, city_id, nights, sort_order, arrive_date, depart_date) values ($1, 'kyoto-city', 2, 0, '2027-03-15', '2027-03-17')", [trip.id]);
      const c = await bench.traveller(USER);
      const m = await message(trip.id);
      await c.query("select apply_proposal($1, $2, null, $3::jsonb, null, null)", [trip.id, m, JSON.stringify([{ date: "2027-03-15", city_id: "kyoto-city", items: [item], under_cover: true, under_cover_was: false }])]);
      return trip.id as string;
    }
    const message = async (trip: string) => (await admin.query("insert into chat_messages (trip_id, role, content, proposed_diff, diff_status) values ($1, 'assistant', 'Rain', '{}', 'proposed') returning id", [trip])).rows[0].id as string;
    const pid = async (c: Client) => (await c.query("select pg_backend_pid() as pid")).rows[0].pid as number;
    const mark = async (trip: string) => (await admin.query("select under_cover from itinerary_days where trip_id = $1", [trip])).rows[0].under_cover;
    // A rain re-plan made while the day was marked.
    const rainDay = JSON.stringify([{ date: "2027-03-15", city_id: "kyoto-city", items: [item], under_cover: true, under_cover_was: true }]);

    it("shows why: a Clear written straight to the day, without the trip lock, is undone by an Accept that read the mark first", async () => {
      const trip = await markedTrip();
      const [clear, accept] = [await bench.traveller(USER), await bench.traveller(USER)];
      const m = await message(trip);
      await clear.query("begin");
      await clear.query("update itinerary_days set under_cover = false where trip_id = $1", [trip]);
      // Accept reads the mark (still on: the Clear isn't committed), then
      // waits on the day's row, and writes the mark back after the Clear.
      const accepting = accept.query("select apply_proposal($1, $2, null, $3::jsonb, null, null) as r", [trip, m, rainDay]);
      await new Promise((r) => setTimeout(r, 300));
      await clear.query("commit");
      expect((await accepting).rows[0].r).toBe("applied");
      expect(await mark(trip)).toBe(true);
    });

    it("an Accept that starts while a Clear is still open waits for it, then is refused as stale", async () => {
      const trip = await markedTrip();
      const [clear, accept] = [await bench.traveller(USER), await bench.traveller(USER)];
      const m = await message(trip);
      await clear.query("begin");
      await clear.query("select clear_under_cover($1, '2027-03-15')", [trip]);
      // Each connection's id first: a client runs one query at a time.
      const [acceptPid, clearPid] = [await pid(accept), await pid(clear)];
      const accepting = accept.query("select apply_proposal($1, $2, null, $3::jsonb, null, null) as r", [trip, m, rainDay]);
      await waitUntilQueuedOnTrip(admin, trip, acceptPid, clearPid);
      await clear.query("commit");
      expect((await accepting).rows[0].r).toBe("stale_day");
      expect(await mark(trip)).toBe(false);
      expect((await admin.query("select diff_status from chat_messages where id = $1", [m])).rows[0].diff_status).toBe("rejected");
    });

    it("a Clear that starts while an Accept is still open waits for it, and the mark ends cleared", async () => {
      const trip = await markedTrip();
      const [clear, accept] = [await bench.traveller(USER), await bench.traveller(USER)];
      const m = await message(trip);
      await accept.query("begin");
      expect((await accept.query("select apply_proposal($1, $2, null, $3::jsonb, null, null) as r", [trip, m, rainDay])).rows[0].r).toBe("applied");
      const [acceptPid, clearPid] = [await pid(accept), await pid(clear)];
      const clearing = clear.query("select clear_under_cover($1, '2027-03-15')", [trip]);
      await waitUntilQueuedOnTrip(admin, trip, clearPid, acceptPid);
      await accept.query("commit");
      await clearing;
      expect(await mark(trip)).toBe(false);
    });

    it("clears only the traveller's own trip", async () => {
      const trip = await markedTrip();
      const other = await bench.traveller("00000000-0000-4000-8000-000000000060");
      await admin.query("insert into auth.users (id) values ('00000000-0000-4000-8000-000000000060') on conflict do nothing");
      await expect(other.query("select clear_under_cover($1, '2027-03-15')", [trip])).rejects.toThrow(/trip not found/);
      expect(await mark(trip)).toBe(true);
    });
  });
});
