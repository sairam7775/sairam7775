/** 0055: parts of a place shut on given dates. Read as SQL text, like the
 *  other migration tests here: the column and its check, the view as 0046's
 *  plus the column, its lock, shared_trip as 0046's plus the key, and the
 *  loaded rows set to exactly the seed's values. (The SQL is also run on a
 *  real Postgres by the race bench, which applies every migration.) */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { allPlaces } from "@/lib/places/seed";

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
const sql = read("0055_part_closures.sql");

describe("0055 part closures", () => {
  it("adds the column, empty by default, held to its shape by a check", () => {
    expect(squash(sql)).toContain("alter table places add column part_closures jsonb not null default '[]'::jsonb constraint places_part_closures_ok check (part_closures_ok(part_closures));");
    const check = squash(sql.slice(sql.indexOf("create or replace function part_closures_ok"), sql.indexOf("$$;") + 3));
    expect(check).toContain("immutable set search_path = ''");
    expect(check).not.toContain("security definer");
    for (const key of ["e->'part'", "e->'dates'"]) expect(check).toContain(key);
    expect(check).toContain("btrim(e->>'part') = ''");
    expect(check).toContain("jsonb_array_length(e->'dates') = 0");
    expect(check).toContain("not pg_catalog.pg_input_is_valid(d #>> '{}', 'date')");
    expect(check).toContain("(select count(distinct d) from jsonb_array_elements_text(e->'dates') d) <> jsonb_array_length(e->'dates')");
    expect(check).toContain("(select count(distinct e->>'part') from jsonb_array_elements(c) e) = jsonb_array_length(c)");
  });

  it("is 0046's places_public plus the column, locked again", () => {
    const before = squash(view(read("0046_dated_hours.sql")));
    const after = before.replace("p.dated_hours from places p;", "p.dated_hours, p.part_closures from places p;");
    expect(after).not.toBe(before);
    expect(squash(view(sql))).toBe(after);
    expect(squash(sql)).toContain("revoke insert, update, delete, truncate, references, trigger on public.places_public from anon, authenticated;");
  });

  it("is 0046's shared_trip plus each place's part_closures, and nothing else", () => {
    const before = squash(fn(read("0046_dated_hours.sql")));
    const after = before.replace("'dated_hours', p.dated_hours,", "'dated_hours', p.dated_hours, 'part_closures', p.part_closures,");
    expect(after).not.toBe(before);
    expect(squash(fn(sql))).toBe(after);
  });

  it("sets the seed's values on the loaded rows, by id, and writes nothing else", () => {
    let code = sql.slice(sql.indexOf("$$;", sql.indexOf("create or replace function shared_trip(")) + 3).replace(/--[^\n]*/g, "");
    const set = [...code.matchAll(/update places set part_closures = '([^']*)'::jsonb\s+where id = '([^']+)';/g)];
    code = code.replace(/update places set part_closures = '([^']*)'::jsonb\s+where id = '([^']+)';/g, "");
    expect(code.trim()).toBe("");
    const ids = set.map(([, , id]) => id);
    expect(ids).toEqual(["kyt-nijo-castle", "tky-western-art-museum"]);
    for (const [, json, id] of set) expect(JSON.parse(json), id).toEqual(allPlaces.find((p) => p.id === id)!.partClosures);
    // Every seed place with part closures is set here.
    expect(allPlaces.filter((p) => p.partClosures?.length).map((p) => p.id).sort()).toEqual([...ids].sort());
  });
});
