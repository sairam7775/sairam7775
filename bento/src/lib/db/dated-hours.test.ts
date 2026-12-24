/** 0046: a place's hours on one-off dates. Read as SQL text, like the other
 *  migration tests here: the column and its check, the view as 0035's plus
 *  the column, its lock, and shared_trip as 0040's plus the key. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const dir = join(process.cwd(), "supabase/migrations");
const read = (f: string) => readFileSync(join(dir, f), "utf8").replace(/\r\n/g, "\n");
const squash = (s: string) => s.replace(/--[^\n]*/g, "").replace(/\s+/g, " ").trim();
function fn(text: string): string {
  const start = text.indexOf("create or replace function shared_trip(");
  return text.slice(start, text.indexOf("$$;", text.indexOf("as $$", start) + 5) + 3);
}
function view(text: string): string {
  const start = text.indexOf("create or replace view places_public");
  return text.slice(start, text.indexOf("from places p;", start) + "from places p;".length);
}
const sql = read("0046_dated_hours.sql");

describe("0046 dated hours", () => {
  it("adds the column, empty by default, held to its shape by a check", () => {
    expect(squash(sql)).toContain("alter table places add column dated_hours jsonb not null default '[]'::jsonb constraint places_dated_hours_ok check (dated_hours_ok(dated_hours));");
    const check = squash(sql.slice(sql.indexOf("create or replace function dated_hours_ok"), sql.indexOf("$$;") + 3));
    expect(check).toContain("immutable set search_path = ''");
    expect(check).not.toContain("security definer");
    for (const key of ["'date'", "'opens'", "'closes'"]) expect(check).toContain(key);
    expect(check).toContain("(e->>'closes') <= (e->>'opens')");
    // A real date, and no date twice (Codex on #217).
    expect(check).toContain("not pg_catalog.pg_input_is_valid(e->>'date', 'date')");
    expect(check).toContain("(select count(distinct e->>'date') from jsonb_array_elements(h) e) = jsonb_array_length(h)");
  });

  it("is 0035's places_public plus the column, locked again", () => {
    const before = squash(view(read("0035_place_data_1123.sql")));
    const after = before.replace("p.evening_only, p.many_closed_weekdays from places p;", "p.evening_only, p.many_closed_weekdays, p.dated_hours from places p;");
    expect(after).not.toBe(before);
    expect(squash(view(sql))).toBe(after);
    expect(squash(sql)).toContain("revoke insert, update, delete, truncate, references, trigger on public.places_public from anon, authenticated;");
  });

  it("is 0040's shared_trip plus each place's dated_hours, and nothing else", () => {
    const before = squash(fn(read("0040_shared_day_city.sql")));
    const after = before.replace("'hours_vary', p.hours_vary,", "'hours_vary', p.hours_vary, 'dated_hours', p.dated_hours,");
    expect(after).not.toBe(before);
    expect(squash(fn(sql))).toBe(after);
  });

  it("writes no rows", () => {
    expect(squash(sql)).not.toMatch(/\bupdate [a-z_.]+ set\b|\bdelete from\b|\binsert into\b/);
  });
});
