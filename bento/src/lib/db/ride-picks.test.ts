/** 0044: the traveller's picks between the fastest and the cheaper way. Read
 *  as SQL text, like the other migration tests here: no Postgres runs in
 *  this suite (it was run on PGlite with the workspace harness,
 *  `tools/pg/ride-picks.mjs`). */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(join(process.cwd(), "supabase/migrations/0044_ride_picks.sql"), "utf8").replace(/\r\n/g, "\n");
const body = sql.replace(/--[^\n]*/g, "").replace(/\s+/g, " ").trim();

describe("0044 ride_picks", () => {
  it("adds the picks empty and bounded, so a trip already saved goes as Bento suggests", () => {
    expect(body).toContain("add column ride_picks text[] not null default '{}'");
    expect(body).toContain("cardinality(ride_picks) <= 60");
    expect(body).toContain("array_position(ride_picks, null) is null");
    expect(body).toContain("=(cheaper|fastest)");
  });

  it("holds one pick an element, so sixty is sixty", () => {
    expect(body).toContain("string_to_array(array_to_string(ride_picks, ','), ',') = ride_picks");
  });

  it("is only the column: no function, grant or policy", () => {
    expect(body).not.toMatch(/function|grant|revoke|policy|security/i);
  });
});
