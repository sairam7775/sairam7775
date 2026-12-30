import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const migrations = join(process.cwd(), "supabase", "migrations");
const files = readdirSync(migrations).filter((name) => /^\d{4}_.*\.sql$/.test(name)).sort();
const read = (file: string) => readFileSync(join(migrations, file), "utf8");
const withoutComments = (sql: string) => sql.replace(/--[^\r\n]*/g, " ").replace(/\/\*[\s\S]*?\*\//g, " ");

/** The last migration that (re)defines a function, and that definition. */
function latest(name: string): { file: string; header: string; body: string } {
  let found: { file: string; header: string; body: string } | null = null;
  const def = new RegExp(String.raw`create\s+or\s+replace\s+function\s+(?:public\.)?${name}\s*\(([\s\S]*?)\bas\s+\$\$([\s\S]*?)\$\$`, "gi");
  for (const file of files) {
    for (const m of withoutComments(read(file)).matchAll(def)) found = { file, header: m[1], body: m[2] };
  }
  if (!found) throw new Error(`no definition of ${name}`);
  return found;
}

const UTC_MONTH = /created_at\s*>=\s*date_trunc\(\s*'month'\s*,\s*now\(\)\s*,\s*'UTC'\s*\)/i;

describe("spend holds (0052)", () => {
  it("the cap's sum counts a hold that was never settled until its month ends, not for ten minutes", () => {
    const { file, body } = latest("spend_since_month_start");
    expect(file).toBe("0052_spend_holds.sql");
    // Every row of the month counts, holds included: no age test on them.
    expect(body).not.toMatch(/'reserved'/);
    expect(body).not.toMatch(/interval/i);
    expect(body).toMatch(/sum\(\s*cost_usd\s*\)/i);
    expect(body).toMatch(/p_user\s+is\s+null\s+or\s+user_id\s*=\s*p_user/i);
  });

  it("starts the month at midnight UTC whatever the database's timezone, as the traveller copy says", () => {
    const { body } = latest("spend_since_month_start");
    expect(body).toMatch(UTC_MONTH);
    expect(body).not.toMatch(/date_trunc\(\s*'month'\s*,\s*now\(\)\s*\)/i);
  });

  it("keeps the signature the live code calls, and stays server only", () => {
    const { header } = latest("spend_since_month_start");
    expect(header).toMatch(/^\s*p_user\s+uuid\s*\)\s*returns\s+numeric\b/i);
    expect(header).toMatch(/set\s+search_path\s*=\s*public\s*,\s*pg_temp\b/i);
    const sql = withoutComments(read("0052_spend_holds.sql"));
    expect(sql).toMatch(/revoke\s+execute\s+on\s+function\s+public\.spend_since_month_start\(\s*uuid\s*\)\s+from\s+anon\s*,\s*authenticated\s*,\s*public\s*;/i);
  });

  it("leaves reserve_spend and settle_spend as the live code calls them", () => {
    // Old code on the new database: the same two functions, unchanged.
    expect(latest("reserve_spend").file).toBe("0014_spend_reservations.sql");
    expect(latest("settle_spend").file).toBe("0014_spend_reservations.sql");
  });

  it("a second settlement of the same hold changes nothing, so settle() may retry", () => {
    const { body } = latest("settle_spend");
    // Both branches touch only a hold still marked 'reserved'; the first
    // settlement renames it, so a repeat matches no row.
    const writes = [...body.matchAll(/\b(update\s+api_usage[\s\S]*?|delete\s+from\s+api_usage[\s\S]*?);/gi)].map((m) => m[1]);
    expect(writes).toHaveLength(2);
    for (const w of writes) expect(w).toMatch(/where\s+id\s*=\s*p_id\s+and\s+model\s*=\s*'reserved'/i);
    expect(body).toMatch(/set\s+model\s*=\s*p_model/i);
  });

  it("gives admins the holds left unsettled this month, server only", () => {
    const sql = withoutComments(read("0052_spend_holds.sql"));
    const { header, body } = latest("unsettled_spend_holds");
    expect(header).toMatch(/^\s*\)\s*returns\s+table\s*\(\s*holds\s+bigint\s*,\s*held_usd\s+numeric\s*\)/i);
    expect(header).not.toMatch(/security\s+definer/i);
    expect(header).toMatch(/set\s+search_path\s*=\s*public\s*,\s*pg_temp\b/i);
    expect(body).toMatch(/model\s*=\s*'reserved'/i);
    expect(body).toMatch(UTC_MONTH);
    // Older than any call can run (the chat route stops at 120 s), so a
    // hold still in flight isn't counted as left behind.
    expect(body).toMatch(/created_at\s*<\s*now\(\)\s*-\s*interval\s*'10 minutes'/i);
    expect(sql).toMatch(/revoke\s+execute\s+on\s+function\s+public\.unsettled_spend_holds\(\s*\)\s+from\s+anon\s*,\s*authenticated\s*,\s*public\s*;/i);
    expect(sql).toMatch(/grant\s+execute\s+on\s+function\s+public\.unsettled_spend_holds\(\s*\)\s+to\s+service_role\s*;/i);
  });

  it("alters only the table an earlier migration creates", () => {
    expect(withoutComments(read("0002_user_data.sql"))).toMatch(/create\s+table\s+api_usage\s*\(/i);
    expect(withoutComments(read("0052_spend_holds.sql"))).not.toMatch(/\b(?:alter|create)\s+table\b/i);
  });
});
