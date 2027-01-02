/** 0059: how much of a place is under cover, for a day planned under cover
 *  when the traveller says it will rain. The column holds only the places
 *  whose category's default is wrong (null: the default, engine/shelter.ts);
 *  the migration sets them by id, verified rows included, since the
 *  draft-only seed upsert can't reach those. Read as text: no database
 *  runs here. */
import { readdirSync, readFileSync } from "node:fs";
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

it("alters only tables an earlier migration creates", () => {
  expect(read("0001_reference_data.sql")).toMatch(/create table places \(/);
  expect(read("0002_user_data.sql")).toMatch(/create table itinerary_days \(/);
  expect([...flat.matchAll(/alter table (\w+)/g)].map(([, t]) => t)).toEqual(["places", "itinerary_days"]);
});

// A day planned for rain is remembered with the day, so later re-plans stay
// under cover until the traveller says the rain is off.
it("adds the day's rain mark, off unless set", () => {
  expect(flat).toContain("alter table itinerary_days add column under_cover boolean not null default false");
});

it("apply_proposal is 0036's, plus setting the mark only when a day says", () => {
  const fn = (s: string) => {
    const from = s.indexOf("create or replace function apply_proposal(");
    return s.slice(from, s.indexOf("$$;", s.indexOf("as $$", from)) + 3).replace(/--[^\n]*/g, "").replace(/\s+/g, " ").trim();
  };
  const before = fn(read("0036_custom_stops.sql"));
  const after = fn(read("0059_place_shelter.sql"));
  const call = "perform replace_day_items(p_trip, (v_day->>'date')::date, nullif(v_day->>'city_id', ''), v_day->'items');";
  const baseCheck = "if v_day ? 'base' then";
  expect(before).toContain(call);
  expect(before).toContain(baseCheck);
  // A day made against a mark the traveller has since changed is stale,
  // checked with the bases, before anything is written.
  const markCheck = "if v_day ? 'under_cover_was' then if coalesce((select d.under_cover from itinerary_days d where d.trip_id = p_trip and d.date = (v_day->>'date')::date), false) is distinct from (v_day->>'under_cover_was')::boolean then update chat_messages set diff_status = 'rejected', resolved_at = now() where id = p_message and trip_id = p_trip; return 'stale_day'; end if; end if;";
  expect(after).toBe(before
    .replace(baseCheck, `${markCheck} ${baseCheck}`)
    .replace(call, `${call} if v_day ? 'under_cover' then update itinerary_days set under_cover = coalesce((v_day->>'under_cover')::boolean, false) where trip_id = p_trip and date = (v_day->>'date')::date; end if;`));
  // No later migration redefines it.
  for (const f of readdirSync(dir).filter((f) => f >= "0037" && f < "0059")) expect(read(f), f).not.toMatch(/function apply_proposal\(/);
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

it("apply_proposal_with_dates is 0041's, plus the mark's stale check on the day's old date, before the dates move", () => {
  const fn = (s: string) => {
    const from = s.indexOf("function apply_proposal_with_dates(");
    return s.slice(from, s.indexOf("$$;", s.indexOf("as $$", from)) + 3).replace(/--[^\n]*/g, "").replace(/\s+/g, " ").trim();
  };
  const before = fn(read("0041_stale_date_proposals.sql"));
  const after = fn(read("0059_place_shelter.sql"));
  const baseCheck = "if v_day ? 'base' then";
  expect(before).toContain(baseCheck);
  const markCheck = "if v_day ? 'under_cover_was' then if coalesce((select d.under_cover from itinerary_days d where d.trip_id = p_trip and d.date = (v_day->>'date')::date - coalesce(p_shift, 0)), false) is distinct from (v_day->>'under_cover_was')::boolean then update chat_messages set diff_status = 'rejected', resolved_at = now() where id = p_message and trip_id = p_trip and diff_status = 'proposed'; return 'stale_day'; end if; end if;";
  expect(after).toBe(before.replace(baseCheck, `${markCheck} ${baseCheck}`));
  // Same signature, so 0041's grants stay: replaced, never dropped.
  expect(code).toMatch(/create or replace function apply_proposal_with_dates\(/);
  expect(code).not.toMatch(/drop function[^;]*apply_proposal_with_dates/);
  for (const f of readdirSync(dir).filter((f) => f >= "0042" && f < "0059")) expect(read(f), f).not.toMatch(/function apply_proposal_with_dates\(/);
});

it("Clear takes the trip lock first, as Accept does, through the traveller's own rights", () => {
  const from = code.indexOf("create or replace function clear_under_cover(p_trip uuid, p_date date)");
  expect(from).toBeGreaterThan(-1);
  const fn = code.slice(from, code.indexOf("$$;", code.indexOf("as $$", from))).replace(/\s+/g, " ");
  expect(fn).toContain("security invoker");
  expect(fn).toContain("set search_path = public, pg_temp");
  const lock = fn.indexOf("perform 1 from trips where id = p_trip for update;");
  expect(lock).toBeGreaterThan(-1);
  expect(fn.indexOf("update itinerary_days set under_cover = false where trip_id = p_trip and date = p_date;")).toBeGreaterThan(lock);
  expect(flat).toContain("revoke all on function clear_under_cover(uuid, date) from public, anon;");
  expect(flat).toContain("grant execute on function clear_under_cover(uuid, date) to authenticated;");
});
