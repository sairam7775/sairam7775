import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

// The race bench (npm run test:races): a real Postgres per test file, so it
// is kept out of the default `npm test` run (vitest.config.ts includes only
// src/). See supabase/race-tests/races.test.ts.
export default defineConfig({
  root: fileURLToPath(new URL("../..", import.meta.url)),
  resolve: {
    alias: { "@": fileURLToPath(new URL("../../src", import.meta.url)) },
  },
  test: {
    include: ["supabase/race-tests/**/*.test.ts"],
    testTimeout: 120_000,
    hookTimeout: 120_000,
  },
});
