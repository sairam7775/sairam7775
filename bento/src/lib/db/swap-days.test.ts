/** 0037: swapping two days' plans in one call. Read as SQL text, like the
 *  other migration tests here: no Postgres runs in this suite (it was run
 *  on PGlite with the workspace harness, `tools/pg/swap-days.mjs`). */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(join(process.cwd(), "supabase/migrations/0037_swap_days.sql"), "utf8").replace(/\r\n/g, "\n");
const squash = (s: string) => s.replace(/--[^\n]*/g, "").replace(/\s+/g, " ").trim();
const body = squash(sql);

describe("0037 swap_day_plans", () => {
  it("runs with the traveller's own rights, a fixed search path, for travellers only", () => {
    expect(body).toContain("create or replace function swap_day_plans(p_trip uuid, p_days jsonb, p_route jsonb) returns text language plpgsql security invoker set search_path = public");
    expect(body).toContain("revoke all on function swap_day_plans(uuid, jsonb, jsonb) from public, anon;");
    expect(body).toContain("grant execute on function swap_day_plans(uuid, jsonb, jsonb) to authenticated, service_role;");
    expect(body).not.toMatch(/security definer/);
  });

  it("takes the trip lock, then checks both days, then writes both", () => {
    const lock = body.indexOf("from trips where id = p_trip for update");
    const check = body.indexOf("day_base(p_trip, v_date) is distinct from");
    const stale = body.lastIndexOf("return 'stale_day'");
    const write = body.indexOf("perform replace_day_items(");
    expect(lock).toBeGreaterThan(0);
    expect(check).toBeGreaterThan(lock);
    expect(stale).toBeGreaterThan(check);
    expect(write).toBeGreaterThan(stale);
    // The route is checked under the lock, before the days.
    const route = body.indexOf("is distinct from p_route then");
    expect(route).toBeGreaterThan(lock);
    expect(route).toBeLessThan(check);
    // The saved city is checked too, not only the stops.
    expect(body).toContain("is distinct from nullif(v_day->>'was_city', '')");
  });

  it("is two different days of the trip, or nothing", () => {
    expect(body).toContain("jsonb_array_length(p_days) <> 2");
    expect(body).toContain("raise exception 'a swap writes two different days'");
    expect(body).toContain("raise exception 'not a day of this trip'");
  });

  it("touches no booking", () => {
    expect(body).not.toMatch(/bookings/);
  });
});
