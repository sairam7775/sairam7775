// The app's store through a real PostgREST in front of the bench (0054).
// The other bench files call the database functions in SQL; this one runs
// what the API itself decides: which function of a name a call reaches (by
// the argument names sent), that the computed column trip_seen reads, and
// what a database without 0054 answers, which is how the app tells it has
// to use the functions from before.
//
// Needs a PostgREST binary, so it is skipped unless POSTGREST_BIN names
// one (not in CI). Get the release for this machine from
// https://github.com/PostgREST/postgrest/releases, check its sha256 against
// the digest on the release page, and run, in bento/:
//   POSTGREST_BIN=/path/to/postgrest npx vitest run --config supabase/race-tests/vitest.config.mts supabase/race-tests/postgrest.test.ts
// It listens only on 127.0.0.1, on a free port, in front of the bench's
// throwaway database, and is stopped by its process id after the file.
// PostgREST's Mac build links Homebrew's libpq; without it installed, the
// libpq that the bench's embedded Postgres ships is put on its library path.
import { spawn, type ChildProcess } from "node:child_process";
import { createHmac } from "node:crypto";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PostgrestClient } from "@supabase/postgrest-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { allocateDates } from "@/lib/engine/route";
import { StaleDayError, swapRouteOf } from "@/lib/bento-man/store";
import { freePort, startBench, type Bench } from "./harness";

vi.mock("@/lib/transit/load", async () => {
  const { buildGraph } = await import("@/lib/transit/graph");
  return { loadGraph: async () => buildGraph([], []) };
});
const { SupabaseStore } = await import("@/lib/bento-man/store.supabase");
const { runTool } = await import("@/lib/bento-man/tools");

const BIN = process.env.POSTGREST_BIN;
const SECRET = "bench-only-secret-at-least-thirty-two-characters";
const START = "2026-11-23";
const END = "2026-11-28";
const USER = "00000000-0000-4000-8000-000000000999";

type Api = { bench: Bench; admin: Client; url: string; server: ChildProcess; dir: string };

/** A signed-in traveller's token, as Supabase Auth would sign it. */
function token(sub: string): string {
  const b64 = (x: object) => Buffer.from(JSON.stringify(x)).toString("base64url");
  const body = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub, role: "authenticated", exp: Math.floor(Date.now() / 1000) + 3600 })}`;
  return `${body}.${createHmac("sha256", SECRET).update(body).digest("base64url")}`;
}

/** The bench, then PostgREST in front of it on a free local port. */
async function startApi(before?: string): Promise<Api> {
  const bench = await startBench({ before });
  const admin = await bench.admin();
  await admin.query(`
    insert into regions (id, name) values ('kansai', 'Kansai');
    insert into prefectures (id, region_id, name) values ('osaka', 'kansai', 'Osaka'), ('kyoto', 'kansai', 'Kyoto');
    insert into cities (id, prefecture_id, name) values ('osaka-city', 'osaka', 'Osaka'), ('kyoto-city', 'kyoto', 'Kyoto');
    insert into auth.users (id) values ('${USER}');
  `);
  const port = await freePort();
  const dir = mkdtempSync(path.join(tmpdir(), "bento-postgrest-"));
  const config = path.join(dir, "postgrest.conf");
  writeFileSync(config, [
    `db-uri = "${bench.uri}"`,
    `db-schemas = "public"`,
    `db-anon-role = "anon"`,
    `jwt-secret = "${SECRET}"`,
    `server-host = "127.0.0.1"`,
    `server-port = ${port}`,
    `db-pool = 4`,
    `log-level = "crit"`,
  ].join("\n"));
  const lib = path.resolve(__dirname, `node_modules/@embedded-postgres/${process.platform}-${process.arch}/native/lib`);
  const env = { ...process.env, ...(process.platform === "darwin" && existsSync(lib) ? { DYLD_LIBRARY_PATH: lib } : {}) };
  let said = "";
  const server = spawn(BIN!, [config], { stdio: ["ignore", "pipe", "pipe"], env });
  server.stdout!.on("data", (b) => { said += b; });
  server.stderr!.on("data", (b) => { said += b; });
  const url = `http://127.0.0.1:${port}`;
  for (let i = 0; ; i++) {
    try {
      if ((await fetch(url)).ok) break;
    } catch {
      // not listening yet
    }
    if (i > 200 || server.exitCode != null) throw new Error(`PostgREST didn't start: ${said.slice(-500)}`);
    await new Promise((r) => setTimeout(r, 50));
  }
  return { bench, admin, url, server, dir };
}

async function stopApi(api: Api | undefined) {
  if (!api) return;
  if (api.server.pid && api.server.exitCode == null) {
    const gone = new Promise((r) => api.server.once("exit", r));
    process.kill(api.server.pid, "SIGTERM");
    await gone;
  }
  rmSync(api.dir, { recursive: true, force: true });
  await api.bench.stop();
}

/** The API as the app's server calls it, signed in as the traveller. */
function db(api: Api): SupabaseClient {
  return new PostgrestClient(api.url, { headers: { Authorization: `Bearer ${token(USER)}` } }) as unknown as SupabaseClient;
}

async function newTrip(api: Api): Promise<string> {
  const { rows } = await api.admin.query("insert into trips (user_id, title, start_date, end_date) values ($1, 'Kansai', $2, $3) returning id", [USER, START, END]);
  const trip = rows[0].id as string;
  const dated = allocateDates(START, [{ cityId: "osaka-city", nights: 5 }], END);
  await api.admin.query("insert into trip_cities (trip_id, city_id, nights, sort_order, arrive_date, depart_date) values ($1, 'osaka-city', 5, 0, $2, $3)", [trip, dated[0].arriveDate, dated[0].departDate]);
  return trip;
}

const stop = (name: string) => ({
  placeId: `custom:${name.toLowerCase()}`, customName: name, name, sortOrder: 0, startMin: 600, durationMin: 60,
  locked: false, reason: null, reasonTerms: [], arriveMode: null, arriveMinutes: null, arriveDetail: null,
});
const row = (name: string) => ({ place_id: "", custom_name: name, sort_order: 0, start_time: "10:00", duration_min: "60", locked: false, reason: "", reason_terms: [], arrive_mode: "", arrive_minutes: "", arrive_detail: "" });

describe.skipIf(!BIN)("through PostgREST, on a database with 0054", () => {
  let api: Api;
  beforeAll(async () => { api = await startApi(); }, 120_000);
  afterAll(async () => { await stopApi(api); });

  it("reads trip_seen as a column of the trip, equal to itinerary_seen", async () => {
    const trip = await newTrip(api);
    const { data, error } = await db(api).from("trips").select("id, trip_seen").eq("id", trip).maybeSingle();
    expect(error).toBeNull();
    const now = (await api.admin.query("select itinerary_seen($1) as s", [trip])).rows[0].s;
    expect((data as { trip_seen: unknown }).trip_seen).toEqual(now);
    const state = await new SupabaseStore(db(api), trip, USER).state();
    expect(state.seen).toEqual(now);
  });

  it("sends a call naming six arguments to the function from before and seven to the new one", async () => {
    const trip = await newTrip(api);
    const wrong = { start: null, end: null, cities: [] };
    // The new one refuses a route that isn't the trip's; the old one has no route to check.
    const seven = await db(api).rpc("replace_day_items_checked", { p_trip: trip, p_date: "2026-11-24", p_city: "osaka-city", p_items: [row("A")], p_base: [], p_was_city: "", p_route: wrong });
    expect(seven).toMatchObject({ data: "stale_day", error: null });
    const six = await db(api).rpc("replace_day_items_checked", { p_trip: trip, p_date: "2026-11-24", p_city: "osaka-city", p_items: [row("A")], p_base: [], p_was_city: "" });
    expect(six).toMatchObject({ data: "applied", error: null });
    const five = await db(api).rpc("replace_day_items_checked", { p_trip: trip, p_date: "2026-11-25", p_city: "osaka-city", p_items: [row("B")], p_base: [] });
    expect(five).toMatchObject({ data: "applied", error: null });
    // The hazard: a key left out (undefined) is dropped, and the call
    // reaches the old function, unchecked. Why the store always sends one.
    const dropped = await db(api).rpc("replace_day_items_checked", { p_trip: trip, p_date: "2026-11-26", p_city: "osaka-city", p_items: [row("C")], p_base: [], p_was_city: "", p_route: undefined });
    expect(dropped).toMatchObject({ data: "applied", error: null });
    // A date change: the plan check only in the seven-argument one.
    const expect_ = { start_date: START, end_date: END };
    const stale = { start: START, end: END, route: "x", days: "y" };
    const sevenDates = await db(api).rpc("update_trip_dates", { p_trip: trip, p_patch: { title: "T" }, p_shift: 0, p_cities: null, p_reject: [], p_expect: expect_, p_seen: stale });
    expect(sevenDates.error?.message).toMatch(/the plan changed meanwhile/);
    const sixDates = await db(api).rpc("update_trip_dates", { p_trip: trip, p_patch: { title: "T" }, p_shift: 0, p_cities: null, p_reject: [], p_expect: expect_ });
    expect(sixDates.error).toBeNull();
  });

  it("the store never leaves a key out: a check with no route is sent as null and refused", async () => {
    const trip = await newTrip(api);
    const store = new SupabaseStore(db(api), trip, USER);
    await store.state();
    await expect(store.saveDay({ date: "2026-11-24", cityId: "osaka-city", items: [stop("A")] }, { base: [], wasCity: null } as never)).rejects.toBeInstanceOf(StaleDayError);
    expect((await api.admin.query("select count(*)::int as n from itinerary_days where trip_id = $1", [trip])).rows[0].n).toBe(0);
  });

  it("runs the app's own writes: an add, a stamped proposal and its Accept, a date change", async () => {
    const trip = await newTrip(api);
    const store = new SupabaseStore(db(api), trip, USER);
    const read = await store.state();
    await store.saveDay({ date: "2026-11-24", cityId: "osaka-city", items: [stop("A")] }, { base: [], wasCity: null, route: swapRouteOf(read) });
    const { id } = await store.append("assistant", "How about", { summary: "Nothing", days: [] });
    const stamped = (await api.admin.query("select proposal_seen from chat_messages where id = $1", [id])).rows[0].proposal_seen;
    expect(stamped).toEqual(read.seen);
    // Stamped before the add: the plan changed, but a proposal with no
    // route and no days removes nothing, so it applies.
    await expect(store.applyProposal({ summary: "Nothing", days: [] }, id)).resolves.toBeUndefined();
    await expect(store.setTripDates({ startDate: "2026-11-22", endDate: "2026-11-27" })).resolves.toMatchObject({ startDate: "2026-11-22" });
    expect((await api.admin.query("select date::text as d from itinerary_days where trip_id = $1", [trip])).rows.map((r: { d: string }) => r.d)).toEqual(["2026-11-23"]);
  });
}, 300_000);

describe.skipIf(!BIN)("one tab: Bento Man moves the dates, then proposes a route, in one turn", () => {
  let api: Api;
  beforeAll(async () => { api = await startApi(); }, 120_000);
  afterAll(async () => { await stopApi(api); });

  // The traveller lets dates change without asking and asks to move the
  // trip a day and drop Kyoto, which has a planned stop. The turn's own
  // date change must not make its own route proposal look stale.
  it("accepts the route it proposed after its own date change", async () => {
    await api.admin.query("insert into user_preferences (user_id, apply_dates_without_asking) values ($1, true) on conflict (user_id) do update set apply_dates_without_asking = true", [USER]);
    const { rows } = await api.admin.query("insert into trips (user_id, title, start_date, end_date) values ($1, 'Kansai', $2, $3) returning id", [USER, START, END]);
    const trip = rows[0].id as string;
    const route = [{ cityId: "kyoto-city", nights: 2 }, { cityId: "osaka-city", nights: 3 }];
    for (const [i, x] of allocateDates(START, route, END).entries()) {
      await api.admin.query("insert into trip_cities (trip_id, city_id, nights, sort_order, arrive_date, depart_date) values ($1, $2, $3, $4, $5, $6)", [trip, route[i].cityId, route[i].nights, i, x.arriveDate, x.departDate]);
    }
    await api.admin.query("select replace_day_items($1, $2, 'kyoto-city', $3::jsonb)", [trip, START, JSON.stringify([row("Kyoto stop")])]);

    const store = new SupabaseStore(db(api), trip, USER);
    await store.state(); // the turn's first read
    const ctx = { store, today: "2026-09-15", proposal: null };
    const moved = JSON.parse((await runTool("set_trip_dates", { start_date: "2026-11-24", end_date: "2026-11-29" }, ctx)).result);
    expect(moved).toMatchObject({ saved: true });

    const city = (cityId: string, nights: number) => ({ cityId, name: cityId, nights, reason: null, budgetBand: null, arriveDate: null, departDate: null, tier: "deep" as const });
    const proposal = { summary: "Osaka only", days: [], route: { kind: "route" as const, before: [city("kyoto-city", 2), city("osaka-city", 3)], after: [city("osaka-city", 5)], summary: "", verdict: "fine" as const, arithmetic: "", legs: [] } };
    const { id } = await store.append("assistant", "Osaka only?", proposal);
    await expect(store.applyProposal(proposal, id)).resolves.toBeUndefined();
    expect((await api.admin.query("select city_id from trip_cities where trip_id = $1", [trip])).rows).toEqual([{ city_id: "osaka-city" }]);
  });

  // The same turn, but another tab saves a stop on a Kyoto day in the
  // moment after Bento Man's date change commits and before anything reads
  // the trip again. Bento Man never saw that stop: his route must not
  // delete it.
  it("a stop another tab saves right after the turn's date change survives the turn's route", async () => {
    await api.admin.query("insert into user_preferences (user_id, apply_dates_without_asking) values ($1, true) on conflict (user_id) do update set apply_dates_without_asking = true", [USER]);
    const { rows } = await api.admin.query("insert into trips (user_id, title, start_date, end_date) values ($1, 'Kansai', $2, $3) returning id", [USER, START, END]);
    const trip = rows[0].id as string;
    const route = [{ cityId: "kyoto-city", nights: 2 }, { cityId: "osaka-city", nights: 3 }];
    for (const [i, x] of allocateDates(START, route, END).entries()) {
      await api.admin.query("insert into trip_cities (trip_id, city_id, nights, sort_order, arrive_date, depart_date) values ($1, $2, $3, $4, $5, $6)", [trip, route[i].cityId, route[i].nights, i, x.arriveDate, x.departDate]);
    }
    await api.admin.query("select replace_day_items($1, $2, 'kyoto-city', $3::jsonb)", [trip, START, JSON.stringify([row("Kyoto stop")])]);

    // The API, with the other tab's save slipped in right after the date
    // change's own call returns.
    const client = db(api);
    const racing = {
      from: (t: string) => client.from(t),
      rpc: async (name: string, args: Record<string, unknown>) => {
        const out = await client.rpc(name, args);
        if (name === "update_trip_dates" && !out.error) {
          await api.admin.query("select replace_day_items($1, '2026-11-25', 'kyoto-city', $2::jsonb)", [trip, JSON.stringify([row("Other tab")])]);
        }
        return out;
      },
    } as unknown as SupabaseClient;
    const store = new SupabaseStore(racing, trip, USER);
    await store.state();
    const ctx = { store, today: "2026-09-15", proposal: null };
    expect(JSON.parse((await runTool("set_trip_dates", { start_date: "2026-11-24", end_date: "2026-11-29" }, ctx)).result)).toMatchObject({ saved: true });

    const city = (cityId: string, nights: number) => ({ cityId, name: cityId, nights, reason: null, budgetBand: null, arriveDate: null, departDate: null, tier: "deep" as const });
    const proposal = { summary: "Osaka only", days: [], route: { kind: "route" as const, before: [city("kyoto-city", 2), city("osaka-city", 3)], after: [city("osaka-city", 5)], summary: "", verdict: "fine" as const, arithmetic: "", legs: [] } };
    const { id } = await store.append("assistant", "Osaka only?", proposal);
    await expect(store.applyProposal(proposal, id)).rejects.toThrow(/The plan has changed since I suggested this/);
    const names = (await api.admin.query("select i.custom_name as n from itinerary_items i join itinerary_days d on d.id = i.day_id where d.trip_id = $1 order by 1", [trip])).rows.map((r: { n: string }) => r.n);
    expect(names).toEqual(["Kyoto stop", "Other tab"]);
  });

  // Wider: another tab adds a Kyoto stop AFTER the turn's first read and
  // BEFORE Bento Man's own write (a date move, or only a rename). What that
  // write leaves includes the stop, which the turn never saw: its stamp must
  // stay the first read, so the route dropping Kyoto is refused.
  for (const [what, input] of [
    ["a date move", { start_date: "2026-11-24", end_date: "2026-11-29" }],
    ["only a rename", { title: "Kansai, renamed" }],
  ] as const) {
    it(`a stop another tab saved before the turn's own write (${what}) survives the turn's route`, async () => {
      await api.admin.query("insert into user_preferences (user_id, apply_dates_without_asking) values ($1, true) on conflict (user_id) do update set apply_dates_without_asking = true", [USER]);
      const { rows } = await api.admin.query("insert into trips (user_id, title, start_date, end_date) values ($1, 'Kansai', $2, $3) returning id", [USER, START, END]);
      const trip = rows[0].id as string;
      const route = [{ cityId: "kyoto-city", nights: 2 }, { cityId: "osaka-city", nights: 3 }];
      for (const [i, x] of allocateDates(START, route, END).entries()) {
        await api.admin.query("insert into trip_cities (trip_id, city_id, nights, sort_order, arrive_date, depart_date) values ($1, $2, $3, $4, $5, $6)", [trip, route[i].cityId, route[i].nights, i, x.arriveDate, x.departDate]);
      }
      await api.admin.query("select replace_day_items($1, $2, 'kyoto-city', $3::jsonb)", [trip, START, JSON.stringify([row("Kyoto stop")])]);

      const store = new SupabaseStore(db(api), trip, USER);
      await store.state(); // the turn's first read
      await api.admin.query("select replace_day_items($1, '2026-11-24', 'kyoto-city', $2::jsonb)", [trip, JSON.stringify([row("Other tab")])]);
      const ctx = { store, today: "2026-09-15", proposal: null };
      expect(JSON.parse((await runTool("set_trip_dates", input, ctx)).result)).toMatchObject({ saved: true });

      const city = (cityId: string, nights: number) => ({ cityId, name: cityId, nights, reason: null, budgetBand: null, arriveDate: null, departDate: null, tier: "deep" as const });
      const proposal = { summary: "Osaka only", days: [], route: { kind: "route" as const, before: [city("kyoto-city", 2), city("osaka-city", 3)], after: [city("osaka-city", 5)], summary: "", verdict: "fine" as const, arithmetic: "", legs: [] } };
      const { id } = await store.append("assistant", "Osaka only?", proposal);
      await expect(store.applyProposal(proposal, id)).rejects.toThrow(/The plan has changed since I suggested this/);
      const names = (await api.admin.query("select i.custom_name as n from itinerary_items i join itinerary_days d on d.id = i.day_id where d.trip_id = $1 order by 1", [trip])).rows.map((r: { n: string }) => r.n);
      expect(names).toEqual(["Kyoto stop", "Other tab"]);
    });
  }
}, 300_000);

describe.skipIf(!BIN)("through PostgREST, on a database WITHOUT 0054 (before it is live)", () => {
  let api: Api;
  beforeAll(async () => { api = await startApi("0054"); }, 120_000);
  afterAll(async () => { await stopApi(api); });

  it("answers trip_seen with an undefined column (42703) and a new function with PGRST202, the two signs the app reads", async () => {
    expect(api.bench.migrations.at(-1)! < "0054").toBe(true);
    const trip = await newTrip(api);
    const read = await db(api).from("trips").select("id, trip_seen").eq("id", trip).maybeSingle();
    expect(read.error).toMatchObject({ code: "42703" });
    expect(read.error!.message).toMatch(/trip_seen/);
    const call = await db(api).rpc("accept_proposal", { p_trip: trip, p_message: trip, p_route: null, p_days: [], p_expect_start: null, p_expect_end: null });
    expect(call.error).toMatchObject({ code: "PGRST202" });
    const seven = await db(api).rpc("replace_day_items_checked", { p_trip: trip, p_date: "2026-11-24", p_city: "osaka-city", p_items: [], p_base: [], p_was_city: "", p_route: null });
    expect(seven.error).toMatchObject({ code: "PGRST202" });
    const dates = await db(api).rpc("update_trip_dates", { p_trip: trip, p_patch: {}, p_shift: 0, p_cities: null, p_reject: [], p_expect: null, p_seen: null });
    expect(dates.error).toMatchObject({ code: "PGRST202" });
  });

  it("the store reads the trip and saves through the functions from before", async () => {
    const trip = await newTrip(api);
    const store = new SupabaseStore(db(api), trip, USER);
    const read = await store.state();
    expect(read.seen).toBeNull();
    expect(read.trip.title).toBe("Kansai");
    await store.saveDay({ date: "2026-11-24", cityId: "osaka-city", items: [stop("A")] }, { base: [], wasCity: null, route: swapRouteOf(read) });
    const { id } = await store.append("assistant", "How about", { summary: "Nothing", days: [] });
    await expect(store.applyProposal({ summary: "Nothing", days: [] }, id)).resolves.toBeUndefined();
    await expect(store.setTripDates({ startDate: "2026-11-22", endDate: "2026-11-27" })).resolves.toMatchObject({ startDate: "2026-11-22" });
    expect((await api.admin.query("select date::text as d from itinerary_days where trip_id = $1", [trip])).rows.map((r: { d: string }) => r.d)).toEqual(["2026-11-23"]);
    expect((await api.admin.query("select diff_status from chat_messages where id = $1", [id])).rows[0].diff_status).toBe("accepted");
  });
}, 300_000);
