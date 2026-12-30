/** 0053: the National Museum of Western Art's published closed days: its New Year
 *  break every year, and the weeks in 2027 when the whole museum shuts for
 *  building work. While only its collection galleries are shut, the museum
 *  stays open for its special exhibition, so those days stay open here. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { hardFilter } from "@/lib/engine/filter";
import { allPlaces } from "@/lib/places/seed";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";

const ID = "tky-western-art-museum";
const place = allPlaces.find((x) => x.id === ID)!;
const closedOn = (date: string) => hardFilter(seedToPlaceInput(place, { tier: "deep", status: "verified" }),
  { pace: "standard", excludes: [], mobility: [], interests: [] } as unknown as Parameters<typeof hardFilter>[1],
  { date, weekday: new Date(`${date}T00:00:00Z`).getUTCDay(), bookedPlaceIds: new Set(), usedPlaceIds: new Set() } as unknown as Parameters<typeof hardFilter>[2])?.term === "closed";
const days = (from: string, to: string) => Array.from({ length: (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1 },
  (_, i) => new Date(Date.parse(from) + i * 86_400_000).toISOString().slice(0, 10));

it.each([
  // [open before, first closed, last closed, open after]
  ["2026-12-27", "2026-12-28", "2027-01-01", "2027-01-02"],
  ["2028-12-27", "2028-12-28", "2029-01-01", "2029-01-02"],
  ["2027-02-21", "2027-02-22", "2027-03-19", "2027-03-20"],
])("is left out from the first closed day to the last (%s, %s, %s, %s)", (before, first, last, after) => {
  expect([before, after].map(closedOn)).toEqual([false, false]);
  expect(days(first, last).filter((d) => !closedOn(d))).toEqual([]);
});

it("stays open while only its collection galleries are shut, apart from its weekly closing day", () => {
  // Mondays, and Tuesday 12 January after the holiday.
  expect(days("2027-01-12", "2027-02-21").filter(closedOn)).toEqual(["2027-01-12", "2027-01-18", "2027-01-25", "2027-02-01", "2027-02-08", "2027-02-15"]);
});

it("0053 sets the seed's values on that row and nothing else", () => {
  let code = readFileSync(join(process.cwd(), "supabase/migrations/0053_western_art_closures.sql"), "utf8").replace(/\r\n/g, "\n").replace(/--[^\n]*/g, "");
  const take = (re: RegExp) => { const all = [...code.matchAll(re)]; code = code.replace(re, ""); return all; };
  const yearly = take(/update places set closed_yearly = array\[([^\]]*)\]::text\[\] where id = '([^']+)';/g)
    .map(([, v, id]) => [id, v.split(",").map((x) => x.trim().replace(/^'|'$/g, ""))]);
  const spans = take(/update places set closed_dates = array\(select distinct d from unnest\(closed_dates \|\| array\(select generate_series\('([\d-]+)'::date, '([\d-]+)'::date, '1 day'\)::date\)\) as d order by d\)\s+where id = '([^']+)';/g)
    .map(([, from, to, id]) => [id, from, to] as const);
  expect(code.trim()).toBe("");
  expect(yearly).toEqual([[ID, place.closedYearly]]);
  expect(spans.map(([id]) => id)).toEqual([ID]);
  // With 0048's dates after holidays, exactly what the seed holds.
  const earlier = readFileSync(join(process.cwd(), "supabase/migrations/0048_holiday_shifts.sql"), "utf8").split(";").find((x) => x.includes(`'${ID}'`))!.match(/\d{4}-\d\d-\d\d/g)!;
  const [, from, to] = spans[0];
  expect([...new Set([...earlier, ...days(from, to)])].sort()).toEqual([...place.closedDates!].sort());
});
