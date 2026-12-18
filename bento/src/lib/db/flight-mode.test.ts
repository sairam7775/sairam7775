/** 0045: transit_edges.mode may be 'flight'. Read as text: no database runs
 *  here (it was run on PGlite with the workspace harness: a flight row goes
 *  in, a 'plane' row is refused, existing rows stay). */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

const flat = readFileSync(join(process.cwd(), "supabase/migrations/0045_flight_mode.sql"), "utf8")
  .replace(/--[^\n]*/g, "")
  .replace(/\s+/g, " ")
  .trim();

it("replaces 0007's mode check with one that also allows a flight", () => {
  expect(flat).toContain("alter table public.transit_edges drop constraint if exists transit_edges_mode_check;");
  expect(flat).toContain("add constraint transit_edges_mode_check check (mode in ('rail', 'walk', 'ferry', 'bus', 'flight'));");
});

it("changes nothing else", () => {
  expect(flat.match(/alter table/g)).toHaveLength(2);
  expect(flat).not.toMatch(/\b(update|delete|insert|drop table|drop column)\b/);
});
