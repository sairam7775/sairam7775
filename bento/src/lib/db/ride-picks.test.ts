/** 0044: the traveller's picks between the fastest and the cheaper way, and
 *  choose_ride, which saves one with the day it re-times. Read as SQL text,
 *  like the other migration tests here: no Postgres runs in this suite (it
 *  was run on PGlite with the workspace harness, `tools/pg/ride-picks.mjs`). */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(join(process.cwd(), "supabase/migrations/0044_ride_picks.sql"), "utf8").replace(/\r\n/g, "\n");
const body = sql.replace(/--[^\n]*/g, "").replace(/\s+/g, " ").trim();

describe("0044 ride_picks and choose_ride", () => {
  it("adds the picks empty and bounded, so a trip already saved goes as Bento suggests", () => {
    expect(body).toContain("add column ride_picks text[] not null default '{}'");
    expect(body).toContain("cardinality(ride_picks) <= 60");
    expect(body).toContain("array_position(ride_picks, null) is null");
    expect(body).toContain("=(cheaper|fastest)");
  });

  it("runs with the traveller's own rights, a fixed search path, for travellers only", () => {
    expect(body).toContain("returns text language plpgsql security invoker set search_path = public");
    expect(body).toContain("revoke all on function choose_ride(uuid, text[], text[], jsonb, jsonb) from public, anon;");
    expect(body).toContain("grant execute on function choose_ride(uuid, text[], text[], jsonb, jsonb) to authenticated, service_role;");
    expect(body).not.toMatch(/security definer/);
  });

  it("takes the trip lock, checks the picks, the route and every day, then writes", () => {
    const at = [
      "from trips where id = p_trip for update",
      "v_trip.ride_picks is distinct from p_was",
      "is distinct from p_route then return 'stale_day'",
      "is distinct from coalesce(v_day->'base', '[]'::jsonb) then return 'stale_day'",
      "update trips set ride_picks = p_picks",
      "perform replace_day_items(",
    ].map((s) => body.indexOf(s));
    expect(at.every((i) => i > 0)).toBe(true);
    expect(at).toEqual([...at].sort((a, b) => a - b));
    expect(body).toContain("d.city_id is not distinct from nullif(v_day->>'was_city', '')");
  });
});
