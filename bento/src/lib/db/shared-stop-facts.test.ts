/** 0039: what's off about a stop, on the companions' sheet (Q17). Read as
 *  SQL text, like the other migration tests here. shared_trip must be
 *  0036's plus only the place facts and a booking's place. */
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
const sql = read("0039_shared_stop_facts.sql");

describe("0039 shared stop facts", () => {
  it("is 0036's shared_trip plus the place facts and a booking's place, and nothing else", () => {
    const before = squash(fn(read("0036_custom_stops.sql")));
    const expected = before
      .replace("'local_tip', p.local_tip))", "'local_tip', p.local_tip, "
        + "'category', p.category, 'coords', case when p.category = 'hike' then p.coords::text end, "
        + "'booking_req', p.booking_req, 'booking_lead_days', p.booking_lead_days, "
        + "'closed_weekdays', p.closed_weekdays, 'closed_dates', p.closed_dates, 'closed_yearly', p.closed_yearly, "
        + "'many_closed_weekdays', p.many_closed_weekdays, 'conflicts_with', p.conflicts_with, "
        + "'evening_only', p.evening_only, 'best_window', p.best_window, 'verification_status', p.verification_status, "
        + "'duration_taste_min', p.duration_taste_min, 'duration_typical_min', p.duration_typical_min, 'duration_full_min', p.duration_full_min))")
      .replace("'planned_on', b.planned_on))", "'planned_on', b.planned_on, 'place_id', case when b.place_id is null then null when exists (select 1 from itinerary_items i join itinerary_days d on d.id = i.day_id where d.trip_id = t.id and i.place_id = b.place_id) then b.place_id else '-' end))");
    expect(expected).not.toBe(before);
    expect(squash(fn(sql))).toBe(expected);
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
