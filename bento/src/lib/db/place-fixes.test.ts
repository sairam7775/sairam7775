/** 0043: facts corrected after Antigravity's check of every place, December
 *  2026. The seed upsert reaches draft places only, so every value is set by
 *  id and checked here against the seeds: the two can't drift. Read as
 *  text: no database runs. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { allPlaces } from "@/lib/places/seed";

const code = readFileSync(join(process.cwd(), "supabase/migrations/0043_place_fixes.sql"), "utf8").replace(/--[^\n]*/g, "");
const flat = code.replace(/\s+/g, " ");
const text = (s: string) => `'${s.replace(/'/g, "''")}'`;
const get = (id: string) => allPlaces.find((p) => p.id === id)!;

const TIPS = ["nko-rinnoji", "nko-taiyuin", "nko-futarasan", "nko-shinkyo", "kwg-music-forest"];
const CLOSURES = ["hkn-gora-park", "nko-tamozawa", "kwg-panoramic-ropeway"];
const SOURCES = ["nko-futarasan"];
const COSTS = ["kwg-music-forest"];

it("sets each tip, price, closure, source and position as the seeds have it", () => {
  for (const id of TIPS) expect(flat, id).toContain(`local_tip = ${text(get(id).tip)}${SOURCES.includes(id) ? `, sources = array[${get(id).sources.map(text).join(", ")}]::text[]` : ""} where id = '${id}';`);
  for (const id of COSTS) expect(flat, id).toMatch(new RegExp(`update places set cost_jpy = ${get(id).cost}, local_tip = [^;]* where id = '${id}';`));
  for (const id of CLOSURES) expect(flat, id).toContain(`update places set closed_yearly = array[${get(id).closedYearly!.map(text).join(", ")}]::text[] where id = '${id}';`);
  const ship = get("hkn-lake-ashi-cruise");
  expect(flat).toContain(`update places set coords = extensions.ST_SetSRID(extensions.ST_MakePoint(${ship.lon}, ${ship.lat}), 4326)::extensions.geography where id = '${ship.id}';`);
});

it("touches those places and no others, by id alone", () => {
  const ids = [...flat.matchAll(/update places set .*? where id = '([^']+)';/g)].map((m) => m[1]);
  expect(ids.sort()).toEqual([...new Set([...TIPS, ...CLOSURES, "hkn-lake-ashi-cruise"])].sort());
  expect(flat).not.toMatch(/verification_status|insert|delete/i);
});
