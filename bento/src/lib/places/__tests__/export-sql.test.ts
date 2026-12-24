/** The place exporter (scripts/export-places-seed.ts) writes what the seeds
 *  say, including closures that come every year, and refuses a malformed one. */
import { describe, expect, it } from "vitest";
import { allPlaces } from "../seed";
import { osaka } from "../seed/osaka";
import { placesSeedSql } from "../export-sql";
import { isYearlyRange } from "@/lib/engine/closures";

// Alone in a batch, so without its link to the park.
const castle = { ...osaka.find((p) => p.id === "osk-osaka-castle")!, pairs: [] };

describe("placesSeedSql", () => {
  it("writes closed_yearly as a text array, and an empty one for places without", () => {
    const sql = placesSeedSql([castle, { ...castle, id: "osk-test-open", closedYearly: undefined }]);
    expect(sql).toMatch(/insert into places \([^)]*\bclosed_weekdays, closed_yearly\b/);
    expect(sql).toMatch(/\('osk-osaka-castle', [^\n]*array\['12-28\.\.01-01'\]::text\[\]/);
    expect(sql).toMatch(/\('osk-test-open', [^\n]*array\[\]::int\[\], array\[\]::text\[\]/);
    expect(sql).toContain("closed_yearly = excluded.closed_yearly");
    expect(sql).toContain("where places.verification_status = 'draft';");
  });

  it("writes evening_only, false unless the seed sets it", () => {
    const sql = placesSeedSql([castle, { ...castle, id: "osk-test-night", eveningOnly: true }]);
    expect(sql).toMatch(/insert into places \([^)]*\bclosed_dates, dated_hours, evening_only\b/);
    expect(sql).toMatch(/\('osk-osaka-castle', [^\n]*array\['12-28\.\.01-01'\]::text\[\], array\[\]::date\[\], '\[\]'::jsonb, false,/);
    expect(sql).toMatch(/\('osk-test-night', [^\n]*::jsonb, true,/);
    expect(sql).toContain("evening_only = excluded.evening_only");
  });

  it("refuses a closure that isn't MM-DD or MM-DD..MM-DD", () => {
    expect(() => placesSeedSql([{ ...castle, closedYearly: ["28 Dec - 1 Jan"] }])).toThrow(/osk-osaka-castle closed_yearly/);
    expect(() => placesSeedSql([{ ...castle, closedYearly: ["2026-12-28..2027-01-01"] }])).toThrow(/closed_yearly/);
  });

  it("writes closed_dates, one-off closed days, as a date array", () => {
    const sql = placesSeedSql([{ ...castle, closedDates: ["2027-01-01", "2027-01-02"] }, { ...castle, id: "osk-test-open", closedDates: undefined }]);
    expect(sql).toMatch(/insert into places \([^)]*\bclosed_yearly, closed_dates\b/);
    expect(sql).toContain("array['2027-01-01', '2027-01-02']::date[]");
    expect(sql).toContain("array[]::date[]");
    expect(sql).toContain("closed_dates = excluded.closed_dates");
  });

  it("refuses a one-off closed date that isn't YYYY-MM-DD", () => {
    expect(() => placesSeedSql([{ ...castle, closedDates: ["01-01"] }])).toThrow(/osk-osaka-castle closed_dates/);
    expect(() => placesSeedSql([{ ...castle, closedDates: ["2027-02-30"] }])).toThrow(/closed_dates/);
  });

  it("writes dated_hours, a place's hours on one-off dates, as jsonb", () => {
    const h = [{ date: "2027-01-01", opens: "10:00", closes: "16:00" }];
    const sql = placesSeedSql([castle, { ...castle, id: "osk-test-dated", datedHours: h }]);
    expect(sql).toMatch(/insert into places \([^)]*\bclosed_dates, dated_hours, evening_only\b/);
    expect(sql).toContain(`'${JSON.stringify(h)}'::jsonb`);
    expect(sql).toContain("'[]'::jsonb");
    expect(sql).toContain("dated_hours = excluded.dated_hours");
  });

  it("refuses dated hours that aren't a real date with HH:MM times, closing after opening, once a date and not on a closed date", () => {
    const bad = (datedHours: { date: string; opens: string; closes: string }[], extra = {}) => () => placesSeedSql([{ ...castle, datedHours, ...extra }]);
    expect(bad([{ date: "01-01", opens: "10:00", closes: "16:00" }])).toThrow(/osk-osaka-castle dated_hours/);
    expect(bad([{ date: "2027-02-30", opens: "10:00", closes: "16:00" }])).toThrow(/dated_hours/);
    expect(bad([{ date: "2027-01-01", opens: "9:00", closes: "16:00" }])).toThrow(/dated_hours/);
    expect(bad([{ date: "2027-01-01", opens: "10:00", closes: "24:30" }])).toThrow(/dated_hours/);
    expect(bad([{ date: "2027-01-01", opens: "16:00", closes: "10:00" }])).toThrow(/dated_hours/);
    expect(bad([{ date: "2027-01-01", opens: "10:00", closes: "16:00" }, { date: "2027-01-01", opens: "11:00", closes: "16:00" }])).toThrow(/twice/);
    expect(bad([{ date: "2027-01-01", opens: "10:00", closes: "16:00" }], { closedDates: ["2027-01-01"] })).toThrow(/closed/);
  });

  it("still refuses duplicate ids and dangling links", () => {
    expect(() => placesSeedSql([castle, castle])).toThrow(/duplicate place id/);
    expect(() => placesSeedSql([{ ...castle, pairs: ["nope"] }])).toThrow(/pairs_with unknown nope/);
  });

  it("every seed's closures are well formed", () => {
    for (const p of allPlaces) for (const r of p.closedYearly ?? []) expect(isYearlyRange(r), `${p.id} ${r}`).toBe(true);
    expect(() => placesSeedSql(allPlaces)).not.toThrow();
  });
});
