/** 0056: the Sagano scenic train's hours and its 2027 winter break, set by
 *  id on a row the draft-only seed upsert can't reach once verified. Read as
 *  text: no database runs here. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { hardFilter } from "@/lib/engine/filter";
import { allPlaces } from "@/lib/places/seed";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";

const ID = "kyt-sagano-train";
const place = allPlaces.find((x) => x.id === ID)!;
const closedOn = (date: string) => hardFilter(seedToPlaceInput(place, { tier: "deep", status: "verified" }),
  { pace: "standard", excludes: [], mobility: [], interests: [] } as unknown as Parameters<typeof hardFilter>[1],
  { date, weekday: new Date(`${date}T00:00:00Z`).getUTCDay(), bookedPlaceIds: new Set(), usedPlaceIds: new Set() } as unknown as Parameters<typeof hardFilter>[2])?.term === "closed";
const days = (from: string, to: string) => Array.from({ length: (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1 },
  (_, i) => new Date(Date.parse(from) + i * 86_400_000).toISOString().slice(0, 10));

it("is left out through its winter break and planned again from 1 March 2027", () => {
  expect(days("2026-12-30", "2027-02-28").filter((d) => !closedOn(d))).toEqual([]);
  // Monday 1 and Tuesday 2 March run; Wednesday 3 March is its weekly closing day.
  expect(["2027-03-01", "2027-03-02", "2027-03-03"].map(closedOn)).toEqual([false, false, true]);
});

it("0056 sets the seed's values on that row and nothing else", () => {
  let code = readFileSync(join(process.cwd(), "supabase/migrations/0056_sagano_train_hours.sql"), "utf8").replace(/\r\n/g, "\n").replace(/--[^\n]*/g, "");
  const take = (re: RegExp) => { const all = [...code.matchAll(re)]; code = code.replace(re, ""); return all; };
  const hours = take(/update places set opens_at = '([\d:]+)', closes_at = '([\d:]+)', hours_vary = (true|false) where id = '([^']+)';/g)
    .map(([, opens, closes, vary, id]) => [id, opens, closes, vary === "true"]);
  const spans = take(/update places set closed_dates = array\(select distinct d from unnest\(closed_dates \|\| array\(select generate_series\('([\d-]+)'::date, '([\d-]+)'::date, '1 day'\)::date\)\) as d order by d\)\s+where id = '([^']+)';/g)
    .map(([, from, to, id]) => [id, from, to] as const);
  expect(code.trim()).toBe("");
  expect(hours).toEqual([[ID, place.opens, place.closes, place.hoursVary === true]]);
  expect(spans.map(([id]) => id)).toEqual([ID]);
  const [, from, to] = spans[0];
  expect(days(from, to)).toEqual([...place.closedDates!].sort());
});
