import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { edges, networks, stations } from "@/lib/transit/seed";
import { allPlaces } from "@/lib/places/seed";
import { transitSeedSql } from "@/lib/transit/export-sql";
import { placesSeedSql } from "@/lib/places/export-sql";

/** The generated SQL is checked in and loaded onto the live database, so
 *  each file must match what its script makes from the seeds today. (The
 *  network map has the same check in transit/network-map.test.ts.) */
// A Windows checkout may turn the files' line endings into CRLF.
const read = (p: string) => readFileSync(fileURLToPath(new URL(`../../supabase/${p}`, import.meta.url)), "utf8").replace(/\r\n/g, "\n");

describe("generated seed SQL", () => {
  it("seed_transit.sql is current: run `npx tsx scripts/export-transit-seed.ts > supabase/seed_transit.sql`", () => {
    expect(read("seed_transit.sql")).toBe(transitSeedSql(networks, stations, edges));
  });
  it("seed_places_draft.sql is current: run `npx tsx scripts/export-places-seed.ts > supabase/seed_places_draft.sql`", () => {
    expect(read("seed_places_draft.sql")).toBe(placesSeedSql(allPlaces));
  });
});
