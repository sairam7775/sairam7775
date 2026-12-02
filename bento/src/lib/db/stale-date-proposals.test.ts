import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

const dir = join(process.cwd(), "supabase/migrations");
// A Windows checkout may have CRLF line ends; the assertions are about SQL, not bytes.
const sql = readFileSync(join(dir, "0041_stale_date_proposals.sql"), "utf8").replace(/\r\n/g, "\n");
const SIG = "apply_proposal_with_dates(uuid, uuid, date, date, jsonb, int, jsonb, uuid[], jsonb, jsonb)";
const body = sql.slice(sql.indexOf("create function apply_proposal_with_dates("));

it("checks each day's base on its date before the shift, before anything moves", () => {
  expect(body).toContain("returns text");
  expect(body).toContain("security invoker\nset search_path = public");
  expect(body).toContain("day_base(p_trip, (v_day->>'date')::date - coalesce(p_shift, 0))");
  const lock = body.indexOf("select * into v_trip from trips where id = p_trip for update;");
  const expectDates = body.indexOf("raise exception 'the trip dates changed while this was open - ask again';");
  const check = body.indexOf("is distinct from v_day->'base'");
  const stale = body.indexOf("return 'stale_day';");
  const shift = body.indexOf("perform update_trip_dates(");
  expect(lock).toBeGreaterThan(-1);
  expect(lock).toBeLessThan(expectDates);
  expect(expectDates).toBeLessThan(check);
  expect(check).toBeLessThan(stale);
  expect(stale).toBeLessThan(shift);
});

it("closes only that proposal and returns, so the close commits and nothing else changes", () => {
  const stale = body.slice(body.indexOf("is distinct from v_day->'base'"), body.indexOf("return 'stale_day';"));
  expect(stale).toContain("set diff_status = 'rejected', resolved_at = now()");
  expect(stale).toContain("where id = p_message and trip_id = p_trip and diff_status = 'proposed'");
  expect(stale).not.toMatch(/raise/);
});

it("hands the days on without their base, since they now sit on the shifted dates", () => {
  expect(body).toContain("d - 'base'");
  expect(body).toContain("return 'applied';");
});

it("recreates the function with the grant it had: authenticated, never anon", () => {
  const drop = sql.indexOf(`drop function if exists ${SIG};`);
  expect(drop).toBeGreaterThan(-1);
  expect(drop).toBeLessThan(sql.indexOf("create function apply_proposal_with_dates("));
  expect(body).toContain(`revoke all on function ${SIG} from public, anon;`);
  expect(body).toContain(`grant execute on function ${SIG} to authenticated;`);
});
