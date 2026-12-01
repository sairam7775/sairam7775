/** 0040: each day's own city, on the companions' sheet (Q16). Read as SQL
 *  text, like the other migration tests here. shared_trip must be 0039's
 *  plus only each day's city name and coverage. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const dir = join(process.cwd(), "supabase/migrations");
const read = (f: string) => readFileSync(join(dir, f), "utf8").replace(/\r\n/g, "\n");
function fn(text: string): string {
  const start = text.indexOf("create or replace function shared_trip(");
  return text.slice(start, text.indexOf("$$;", text.indexOf("as $$", start) + 5) + 3);
}
const squash = (s: string) => s.replace(/--[^\n]*/g, "").replace(/\s+/g, " ").trim();
const sql = read("0040_shared_day_city.sql");

describe("0040 shared day city", () => {
  it("is 0039's shared_trip plus each day's city name and coverage, and nothing else", () => {
    const before = squash(fn(read("0039_shared_stop_facts.sql")));
    const named = before.replace("'city_id', d.city_id, 'items'", "'city_id', d.city_id, 'city_name', dc.name, 'city_tier', dc.coverage_tier, 'items'");
    expect(named).not.toBe(before);
    const joined = named.replace("from itinerary_days d where d.trip_id = t.id), '[]'::jsonb), 'places'", "from itinerary_days d left join cities dc on dc.id = d.city_id where d.trip_id = t.id), '[]'::jsonb), 'places'");
    expect(joined).not.toBe(named);
    expect(squash(fn(sql))).toBe(joined);
  });

  it("never returns the traveller's own limits, nor a booking's private parts", () => {
    const body = squash(fn(sql));
    for (const hidden of ["excludes", "mobility", "skip_if", "dietary", "reference", "notes", "cost", "provider"]) expect(body).not.toMatch(new RegExp(String.raw`\b${hidden}\b`));
  });

  it("changes one function and no grants", () => {
    const code = squash(sql);
    expect(code.match(/create or replace function/g)).toHaveLength(1);
    expect(code).not.toMatch(/\b(grant|revoke|drop|alter|insert|update|delete)\b/i);
    expect(code).toContain("security definer set search_path = public, pg_temp");
  });
});
