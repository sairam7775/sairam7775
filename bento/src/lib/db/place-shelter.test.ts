/** 0059: how much of a place is under cover, for a day planned under cover
 *  when the traveller says it will rain. The column holds only the places
 *  whose category's default is wrong (null: the default, engine/shelter.ts);
 *  the migration sets them by id, verified rows included, since the
 *  draft-only seed upsert can't reach those. Read as text: no database
 *  runs here. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { allPlaces } from "@/lib/places/seed";
import { SHELTER_LEVELS } from "@/lib/engine/shelter";

const dir = join(process.cwd(), "supabase/migrations");
const read = (f: string) => readFileSync(join(dir, f), "utf8").replace(/\r\n/g, "\n");
const code = read("0059_place_shelter.sql").replace(/--[^\n]*/g, "");
const flat = code.replace(/\s+/g, " ");

it("adds shelter as text that is null or one of the three levels", () => {
  expect(flat).toContain("alter table places add column shelter text constraint places_shelter_level check (shelter in ('indoor', 'partly', 'outdoor'))");
  expect(flat).not.toMatch(/shelter text[^;]*not null/);
});

it("alters only a table an earlier migration creates", () => {
  expect(read("0001_reference_data.sql")).toMatch(/create table places \(/);
  expect([...flat.matchAll(/alter table (\w+)/g)].map(([, t]) => t)).toEqual(["places"]);
});

it("adds shelter to places_public after every column 0055 had, and locks the view again", () => {
  const view = (s: string) => s.slice(s.indexOf("create or replace view places_public"), s.indexOf("from places p;"));
  const before = view(read("0055_part_closures.sql").replace(/--[^\n]*/g, "")).replace(/\s+/g, " ").trim();
  const after = view(code).replace(/\s+/g, " ").trim();
  expect(after).toBe(`${before}, p.shelter`);
  expect(flat).toContain("revoke insert, update, delete, truncate, references, trigger on public.places_public from anon, authenticated;");
});

it("leaves the shared plan alone: no page reads shelter", () => {
  expect(flat).not.toMatch(/shared_trip/);
});

it("sets each level by id on exactly the seed places that carry their own", () => {
  for (const level of SHELTER_LEVELS) {
    const set = code.match(new RegExp(`update places set shelter = '${level}' where id in \\(([^)]*)\\);`));
    const ids = set ? [...set[1].matchAll(/'([^']+)'/g)].map(([, id]) => id).sort() : [];
    expect(ids, level).toEqual(allPlaces.filter((p) => p.shelter === level).map((p) => p.id).sort());
  }
  expect(code).not.toMatch(/update places set shelter[^;]*verification_status/);
});
