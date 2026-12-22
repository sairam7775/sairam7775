/** 0045: station_edges.mode may be 'flight'. Read as text: no database runs
 *  here. The table is station_edges (0001), and 0007's inline mode check is
 *  named station_edges_mode_check, as the live database has it (read 22 Dec
 *  2026). The first version named a table that doesn't exist. */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

const dir = join(process.cwd(), "supabase/migrations");
const strip = (s: string) => s.replace(/--[^\n]*/g, "").replace(/\s+/g, " ").trim();
const flat = strip(readFileSync(join(dir, "0045_flight_mode.sql"), "utf8"));

it("replaces 0007's mode check on station_edges with one that also allows a flight", () => {
  expect(flat).toContain("alter table public.station_edges drop constraint if exists station_edges_mode_check;");
  expect(flat).toContain("alter table public.station_edges add constraint station_edges_mode_check check (mode in ('rail', 'walk', 'ferry', 'bus', 'flight'));");
});

it("alters only a table an earlier migration creates", () => {
  const earlier = readdirSync(dir).filter((f) => f.endsWith(".sql") && f < "0045").map((f) => strip(readFileSync(join(dir, f), "utf8"))).join(" ");
  for (const [, table] of flat.matchAll(/alter table (?:public\.)?([a-z_]+)/g)) {
    expect(earlier, table).toMatch(new RegExp(`create table (?:if not exists )?(?:public\\.)?${table}\\b`));
  }
});

it("changes nothing else", () => {
  expect(flat.match(/alter table/g)).toHaveLength(2);
  expect(flat).not.toMatch(/\b(update|delete|insert|drop table|drop column)\b/);
});
