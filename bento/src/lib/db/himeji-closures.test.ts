/** 0050: Himeji's published closures, and who can't get into its keep, set
 *  by id on the loaded rows. Read as text: no database runs here. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { hardFilter } from "@/lib/engine/filter";
import { allPlaces } from "@/lib/places/seed";
import { seedToPlaceInput } from "@/lib/places/seed/to-input";

const p = (id: string) => allPlaces.find((x) => x.id === id)!;
const left = (id: string, date: string, mobility: string[] = []) => hardFilter(seedToPlaceInput(p(id), { tier: "deep", status: "verified" }),
  { pace: "standard", excludes: [], mobility, interests: [] } as unknown as Parameters<typeof hardFilter>[1],
  { date, weekday: new Date(`${date}T00:00:00Z`).getUTCDay(), bookedPlaceIds: new Set(), usedPlaceIds: new Set() } as unknown as Parameters<typeof hardFilter>[2])?.term;

describe("Himeji", () => {
  it.each([
    // [place, open before, first closed, last closed, open after]
    ["hmj-castle", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31"],
    ["hmj-castle", "2027-12-28", "2027-12-29", "2027-12-30", "2027-12-31"],
    ["hmj-kokoen", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31"],
    ["hmj-kokoen", "2027-12-28", "2027-12-29", "2027-12-30", "2027-12-31"],
    // Its ropeway is stopped for repairs: no way up but a mountain path.
    ["hmj-engyoji", "2027-02-04", "2027-02-05", "2027-10-28", "2027-10-29"],
    ["hmj-history-museum", "2026-12-20", "2026-12-21", "2027-01-04", "2027-01-05"],
  ])("%s is left out from the first closed day to the last (%s, %s, %s, %s)", (id, ...days) => {
    expect(days.map((d) => left(id, d))).toEqual([undefined, "closed", "closed", undefined]);
    // Every day between, too: the ends may be a weekly closing day.
    for (let d = Date.parse(days[1]); d <= Date.parse(days[2]); d += 86_400_000) {
      expect(left(id, new Date(d).toISOString().slice(0, 10))).toBe("closed");
    }
  });

  it("the art museum is shut for the whole of its building work, then opens after its New Year break", () => {
    const open: string[] = [];
    for (let d = Date.parse("2026-12-30"); d <= Date.parse("2028-01-07"); d += 86_400_000) {
      const day = new Date(d).toISOString().slice(0, 10);
      if (left("hmj-city-art-museum", day) !== "closed") open.push(day);
    }
    expect(open).toEqual(["2028-01-06", "2028-01-07"]);
  });

  it.each(["wheelchair", "step_free", "limited_mobility"])("the keep, the mountain temple and the 198 steps aren't suggested to someone with %s", (need) => {
    for (const id of ["hmj-castle", "hmj-engyoji", "hmj-otokoyama"]) expect(left(id, "2027-01-20", [need]), id).toBe("not_suitable");
    expect(left("hmj-kokoen", "2027-04-07", [need])).toBeUndefined();
  });
});

it("the migration sets the seeds' values on those rows and nothing else", () => {
  let code = readFileSync(join(process.cwd(), "supabase/migrations/0050_himeji_closures.sql"), "utf8").replace(/\r\n/g, "\n").replace(/--[^\n]*/g, "");
  const take = (re: RegExp) => { const all = [...code.matchAll(re)]; code = code.replace(re, ""); return all; };
  const list = (s: string) => s.split(",").map((x) => x.trim().replace(/^'|'$/g, ""));
  const yearly = take(/update places set closed_yearly = array\[([^\]]*)\]::text\[\] where id = '([^']+)';/g).map(([, v, id]) => [id, list(v)]);
  const skip = take(/update places set skip_if = array\[([^\]]*)\]::text\[\] where id = '([^']+)';/g).map(([, v, id]) => [id, list(v)]);
  const tips = take(/update places set local_tip = '((?:[^']|'')*)' where id = '([^']+)';/g).map(([, v, id]) => [id, v.replace(/''/g, "'")]);
  const spans = take(/update places set closed_dates = array\(select distinct d from unnest\(closed_dates \|\| array\(select generate_series\('([\d-]+)'::date, '([\d-]+)'::date, '1 day'\)::date\)\) as d order by d\)\s+where id = '([^']+)';/g)
    .map(([, from, to, id]) => [id, from, to]);
  expect(code.trim()).toBe("");

  expect(yearly).toEqual(["hmj-castle", "hmj-kokoen", "hmj-city-art-museum"].map((id) => [id, p(id).closedYearly]));
  expect(skip).toEqual(["hmj-castle", "hmj-engyoji", "hmj-otokoyama"].map((id) => [id, p(id).skipIf]));
  expect(tips).toEqual(["hmj-castle", "hmj-engyoji", "hmj-history-museum", "hmj-city-art-museum"].map((id) => [id, p(id).tip]));
  const earlier = readFileSync(join(process.cwd(), "supabase/migrations/0048_holiday_shifts.sql"), "utf8").split(";").find((x) => x.includes("'hmj-history-museum'"))!.match(/\d{4}-\d\d-\d\d/g)!;
  const days = (from: string, to: string) => Array.from({ length: (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1 }, (_, i) => new Date(Date.parse(from) + i * 86_400_000).toISOString().slice(0, 10));
  expect(spans.map(([id]) => id)).toEqual(["hmj-engyoji", "hmj-history-museum", "hmj-city-art-museum"]);
  for (const [id, from, to] of spans) {
    expect([...new Set([...(id === "hmj-history-museum" ? earlier : []), ...days(from, to)])].sort(), id).toEqual([...p(id).closedDates!].sort());
  }
});
