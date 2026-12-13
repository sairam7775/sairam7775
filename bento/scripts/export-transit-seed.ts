/**
 * Turns the typed seeds into SQL, so the database and the tests route over
 * the same numbers. The SQL is built by src/lib/transit/export-sql.ts.
 *
 *   npx tsx scripts/export-transit-seed.ts > supabase/seed_transit.sql
 */
import { edges, networks, stations } from "../src/lib/transit/seed";
import { transitSeedSql } from "../src/lib/transit/export-sql";

process.stdout.write(transitSeedSql(networks, stations, edges));
