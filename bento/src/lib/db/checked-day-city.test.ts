/** 0038: a checked hand edit also checks the day's saved city. Read as SQL
 *  text, like the other migration tests here: no Postgres runs in this
 *  suite (it was run on PGlite with the workspace harness,
 *  `tools/pg/checked-day-city.mjs`). */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(join(process.cwd(), "supabase/migrations/0038_checked_day_city.sql"), "utf8").replace(/\r\n/g, "\n");
const squash = (s: string) => s.replace(/--[^\n]*/g, "").replace(/\s+/g, " ").trim();
const body = squash(sql);
const SIG = "replace_day_items_checked(uuid, date, text, jsonb, jsonb, text)";

describe("0038 replace_day_items_checked with the saved city", () => {
  it("is a new six-argument function with the traveller's own rights, for travellers only", () => {
    expect(body).toContain("create or replace function replace_day_items_checked(p_trip uuid, p_date date, p_city text, p_items jsonb, p_base jsonb, p_was_city text) returns text language plpgsql security invoker set search_path = public");
    // No default: a default would make a call with five named arguments
    // match both functions.
    expect(body).not.toMatch(/p_was_city text default/);
    expect(body).toContain(`revoke all on function ${SIG} from public, anon;`);
    expect(body).toContain(`grant execute on function ${SIG} to authenticated, service_role;`);
    expect(body).not.toMatch(/security definer/);
  });

  it("leaves the five-argument function alone, so code from before keeps working", () => {
    expect(body).not.toMatch(/drop function/);
    expect(body).not.toContain("replace_day_items_checked(p_trip uuid, p_date date, p_city text, p_items jsonb, p_base jsonb)");
  });

  it("takes the trip lock, then checks the stops and the city, then writes", () => {
    const lock = body.indexOf("from trips where id = p_trip for update");
    const stops = body.indexOf("day_base(p_trip, p_date) is distinct from coalesce(p_base, '[]'::jsonb)");
    const city = body.indexOf("is distinct from nullif(p_was_city, '')");
    const stale = body.lastIndexOf("return 'stale_day'");
    const write = body.indexOf("perform replace_day_items(p_trip, p_date, p_city, p_items)");
    expect(lock).toBeGreaterThan(0);
    expect(stops).toBeGreaterThan(lock);
    expect(city).toBeGreaterThan(lock);
    expect(stale).toBeGreaterThan(Math.max(stops, city));
    expect(write).toBeGreaterThan(stale);
  });
});
