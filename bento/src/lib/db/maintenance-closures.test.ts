/** 0049: four places' published closures the seeds were missing, set by id
 *  on the loaded rows. Read as text: no database runs here. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { hardFilter } from "@/lib/engine/filter";
import { allPlaces } from "@/lib/places/seed";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";

const p = (id: string) => allPlaces.find((x) => x.id === id)!;
const closedOn = (id: string, date: string) => hardFilter(seedToPlaceInput(p(id), { tier: "deep", status: "verified" }),
  { pace: "standard", excludes: [], mobility: [], interests: [] } as unknown as Parameters<typeof hardFilter>[1],
  { date, weekday: new Date(`${date}T00:00:00Z`).getUTCDay(), bookedPlaceIds: new Set(p(id).booking === "required" ? [id] : []), usedPlaceIds: new Set() } as unknown as Parameters<typeof hardFilter>[2])?.term === "closed";

it("keeps the planner away on the published days, and not the day either side", () => {
  // [place, open before, first closed, last closed, open after]
  const spans: [string, string, string, string, string][] = [
    ["ykh-hara-railway", "2027-02-06", "2027-02-07", "2027-02-11", "2027-02-12"],
    ["ykh-hara-railway", "2026-12-28", "2026-12-31", "2027-01-03", "2027-01-04"],
    ["krs-mingeikan", "2027-01-24", "2027-01-25", "2027-01-29", "2027-01-30"],
    ["inu-urakuen", "2027-02-07", "2027-02-08", "2027-02-12", "2027-02-13"],
    ["hmj-literature-museum", "2026-12-24", "2026-12-25", "2027-01-05", "2027-01-06"],
    ["hmj-literature-museum", "2027-12-24", "2027-12-25", "2028-01-05", "2028-01-06"],
  ];
  for (const [id, ...days] of spans) expect(days.map((d) => closedOn(id, d)), `${id} ${days[1]}`).toEqual([false, true, true, false]);
});

it("the migration sets the seeds' values on those rows and nothing else", () => {
  const code = readFileSync(join(process.cwd(), "supabase/migrations/0049_maintenance_closures.sql"), "utf8").replace(/\r\n/g, "\n").replace(/--[^\n]*/g, "");
  const ADD = /update places set closed_dates = array\(select distinct d from unnest\(closed_dates \|\| array\[([^\]]*)\]::date\[\]\) as d order by d\)\s+where id = '([^']+)';/g;
  const YEARLY = /update places set closed_yearly = array\['([^']+)'\]::text\[\] where id = 'hmj-literature-museum';/g;
  const adds = [...code.matchAll(ADD)].map(([, d, id]) => [id, d.split(",").map((x) => x.trim().replace(/^'|'$/g, ""))] as const);
  expect(adds.map(([id]) => id)).toEqual(["ykh-hara-railway", "krs-mingeikan", "inu-urakuen"]);
  // With 0048's dates, exactly what the seed holds.
  const shifts = readFileSync(join(process.cwd(), "supabase/migrations/0048_holiday_shifts.sql"), "utf8").split(";");
  for (const [id, dates] of adds) {
    const earlier = shifts.find((x) => x.includes(`'${id}'`))!.match(/\d{4}-\d\d-\d\d/g)!;
    expect([...new Set([...earlier, ...dates])].sort(), id).toEqual([...p(id).closedDates!].sort());
  }
  expect([...code.matchAll(YEARLY)].map((m) => m[1])).toEqual(p("hmj-literature-museum").closedYearly);
  expect(code.replace(ADD, "").replace(YEARLY, "").trim()).toBe("");
});
