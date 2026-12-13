/** Every city a seed names must be a row in the cities table, or the live
 *  load fails on its foreign key: a place's `city` and a station's `cityId`
 *  against the ids in seed_destinations.sql, the file that creates them. A
 *  new city's id comes from there, never guessed from a pattern. */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { allPlaces } from "@/lib/places/seed";
import { stations } from "@/lib/transit/seed";
import { CITY_HUBS } from "@/lib/engine/route";

const sql = readFileSync(fileURLToPath(new URL("../../../supabase/seed_destinations.sql", import.meta.url)), "utf8");
const block = sql.slice(sql.indexOf("insert into cities"));
const known = new Set([...block.slice(0, block.indexOf(";")).matchAll(/^\s*\('([^']+)',/gm)].map((m) => m[1]));

describe("seed city ids", () => {
  it("reads the cities from seed_destinations.sql", () => {
    expect(known.has("kyoto-city")).toBe(true);
    expect(known.size).toBeGreaterThan(20);
  });

  it("every place's city is a known city", () => {
    expect([...new Set(allPlaces.map((p) => p.city))].filter((c) => !known.has(c))).toEqual([]);
  });

  it("every station's city is a known city", () => {
    expect([...new Set(stations.map((s) => s.cityId).filter((c): c is string => !!c))].filter((c) => !known.has(c))).toEqual([]);
  });

  it("every hub is for a known city", () => {
    expect(Object.keys(CITY_HUBS).filter((c) => !known.has(c))).toEqual([]);
  });
});
