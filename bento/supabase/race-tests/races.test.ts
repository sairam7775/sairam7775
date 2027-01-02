// Two writes to one trip at the same moment, on a real Postgres with every
// migration (harness.ts). Each race is played the way it happens: two
// connections signed in as the same traveller (two tabs), one write holding
// the trip's row for update while the other is already sent and waiting on
// a lock that connection holds (pg_blocking_pids, pgrowlocks), then the
// first commits.
// Each runs RUNS times on a fresh trip. Every write is checked for what it
// did, not only what it returned: the first inside its own transaction
// before the second is sent, the second after both commit.
//
// KNOWN FAULTS. The three races below show a fault in today's database
// functions, and each test asserts that it STILL shows in every run, so the
// suite stays green while they are open. The fix flips each one: replace
// `expectKnownFault(faults)` with `expect(faults).toEqual([])`. A harness
// problem (a migration that won't apply, a write that never queued) fails
// the test either way, so it can't pass for the wrong reason.
//
// For the fix: the queue check proves the second write waits on the first
// tab, which holds the trip row; it can't prove the second write took its
// own trip lock first. With FOR UPDATE taken out of the add functions, all
// five tests here still pass, because the add then waits later, at its
// foreign key check. It is the flipped tests, expecting no fault, that
// catch a function that checks before it locks.
//
// Requests are built the way the app builds them (store.supabase.ts):
// "Add a place" calls replace_day_items_checked with the day's base and
// saved city as read, accepting a route calls apply_proposal with the
// route laid out by allocateDates, and a date change calls
// update_trip_dates with what planDateChange works out.
import { readFileSync } from "node:fs";
import path from "node:path";
import type { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { allocateDates } from "@/lib/engine/route";
import { planDateChange } from "@/lib/bento-man/store";
import { startBench, waitUntilQueuedOnTrip, type Bench } from "./harness";

const RUNS = 20;
const START = "2026-11-23";
const END = "2026-11-28";

let bench: Bench;
let admin: Client;

beforeAll(async () => {
  bench = await startBench();
  admin = await bench.admin();
  await admin.query(`
    insert into regions (id, name) values ('kansai', 'Kansai');
    insert into prefectures (id, region_id, name) values ('kyoto', 'kansai', 'Kyoto'), ('osaka', 'kansai', 'Osaka');
    insert into cities (id, prefecture_id, name) values ('kyoto-city', 'kyoto', 'Kyoto'), ('osaka-city', 'osaka', 'Osaka');
  `);
}, 120_000);

afterAll(async () => {
  await bench?.stop();
});

/** The assertion for a race that is still open: the fault showed in every
 *  run. Flip to `expect(faults).toEqual([])` once it is fixed. */
function expectKnownFault(faults: string[]) {
  expect(faults, "the fault no longer shows: flip this test to expect none").toHaveLength(RUNS);
}

type Tabs = { a: Client; b: Client; pidOf: Map<Client, number>; user: string };

/** A traveller with two open tabs (two connections). */
async function traveller(n: number): Promise<Tabs> {
  const user = `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
  await admin.query("insert into auth.users (id) values ($1)", [user]);
  const a = await bench.traveller(user);
  const b = await bench.traveller(user);
  const pidOf = new Map<Client, number>();
  for (const c of [a, b]) pidOf.set(c, (await c.query("select pg_backend_pid() as pid")).rows[0].pid);
  return { a, b, pidOf, user };
}

type Route = { cityId: string; nights: number }[];

/** A trip as the app saves it: dates, and the route laid on them. */
async function newTrip(t: Tabs, route: Route): Promise<string> {
  const { rows } = await admin.query("insert into trips (user_id, start_date, end_date) values ($1, $2, $3) returning id", [t.user, START, END]);
  const trip = rows[0].id as string;
  const dated = allocateDates(START, route, END);
  for (const [i, c] of route.entries()) {
    await admin.query(
      "insert into trip_cities (trip_id, city_id, nights, sort_order, arrive_date, depart_date) values ($1, $2, $3, $4, $5, $6)",
      [trip, c.cityId, c.nights, i, dated[i].arriveDate, dated[i].departDate],
    );
  }
  return trip;
}

/** A route-only proposal waiting in the chat, as Bento Man stores one. */
async function routeProposal(trip: string, after: Route): Promise<string> {
  const diff = { route: { before: [], after, legs: [] }, days: [] };
  const { rows } = await admin.query(
    "insert into chat_messages (trip_id, role, content, proposed_diff, diff_status) values ($1, 'assistant', 'How about this?', $2, 'proposed') returning id",
    [trip, JSON.stringify(diff)],
  );
  return rows[0].id as string;
}

/** One free-text stop, as dayItemRow writes it. */
const STOP = {
  place_id: "", custom_name: "Sento visit", sort_order: 0, start_time: "10:00", duration_min: "60", locked: false,
  reason: "", reason_terms: [], arrive_mode: "", arrive_minutes: "", arrive_detail: "",
};

/** "Add a place" on a day that had no stops and no saved row when the page
 *  read it (base [], saved city ""), filed under the city the route gave
 *  that date then. */
function addStop(c: Client, trip: string, date: string, city: string) {
  return c
    .query("select replace_day_items_checked($1, $2, $3, $4::jsonb, '[]'::jsonb, '') as r", [trip, date, city, JSON.stringify([STOP])])
    .then((r) => r.rows[0].r as string);
}

/** Accept a route-only proposal (applyProposal: the route laid on the trip
 *  dates as read, no days). */
function acceptRoute(c: Client, trip: string, message: string, after: Route) {
  const dated = allocateDates(START, after, END);
  const rows = after.map((x, i) => ({
    city_id: x.cityId, nights: x.nights, sort_order: i, budget_band: "", reason: "",
    arrive_date: dated[i].arriveDate ?? "", depart_date: dated[i].departDate ?? "",
  }));
  return c
    .query("select apply_proposal($1, $2, $3::jsonb, '[]'::jsonb, $4, $5) as r", [trip, message, JSON.stringify(rows), START, END])
    .then((r) => r.rows[0].r as string);
}

/** Move the trip (setTripDates): planDateChange's shift, the route
 *  re-laid on the new dates, and the dates the page read as p_expect. */
function moveTrip(c: Client, trip: string, route: Route, startDate: string, endDate: string) {
  const change = planDateChange({ startDate: START, endDate: END }, { startDate, endDate }, route, []);
  if (change.error || !change.changed) throw new Error(`the app would refuse this date change: ${change.error}`);
  const dated = allocateDates(startDate, route, endDate);
  const cities = route.map((x, i) => ({ city_id: x.cityId, arrive_date: dated[i].arriveDate ?? "", depart_date: dated[i].departDate ?? "" }));
  return c.query("select update_trip_dates($1, $2::jsonb, $3, $4::jsonb, '{}'::uuid[], $5::jsonb)", [
    trip,
    JSON.stringify({ start_date: startDate, end_date: endDate }),
    change.shift,
    JSON.stringify(cities),
    JSON.stringify({ start_date: START, end_date: END }),
  ]);
}

/** `first` runs in a transaction that keeps the trip lock, and `inFirst`
 *  checks, inside that transaction, that it really wrote what it says.
 *  `second` is then sent on the other connection and must be waiting on a
 *  lock held by the first before it commits; a second write that finishes
 *  or fails without waiting fails the test at once. Returns both results. */
async function queued<A, B>(
  t: Tabs,
  trip: string,
  first: (c: Client) => Promise<A>,
  inFirst: (c: Client, result: A) => Promise<void>,
  second: (c: Client) => Promise<B>,
): Promise<[A, B]> {
  await t.a.query("begin");
  try {
    const firstResult = await first(t.a);
    await inFirst(t.a, firstResult);
    const waiting = second(t.b);
    const finishedEarly = waiting.then(() => {
      throw new Error("the second write finished without waiting for the first");
    });
    // Whichever loses the race below, its later rejection is not an error.
    finishedEarly.catch(() => {});
    await Promise.race([waitUntilQueuedOnTrip(admin, trip, t.pidOf.get(t.b)!, t.pidOf.get(t.a)!), finishedEarly]);
    await t.a.query("commit");
    return [firstResult, await waiting];
  } catch (e) {
    await t.a.query("rollback").catch(() => {});
    throw e;
  }
}

type RouteRow = { city: string; arrive: string; depart: string };

/** The trip's saved route, read on `c` (inside its transaction, if any). */
async function routeOf(c: Client, trip: string): Promise<RouteRow[]> {
  const { rows } = await c.query(
    "select city_id as city, arrive_date::text as arrive, depart_date::text as depart from trip_cities where trip_id = $1 order by sort_order",
    [trip],
  );
  return rows;
}

/** The route as the app lays it on the trip's dates. */
function laid(route: Route, start = START, end = END): RouteRow[] {
  const dated = allocateDates(start, route, end);
  return route.map((x, i) => ({ city: x.cityId, arrive: dated[i].arriveDate!, depart: dated[i].departDate! }));
}

/** The city a saved route gives a date (the last city keeps its departure
 *  day), as apply_proposal's clean-up reads it. */
function ownerOf(route: RouteRow[], date: string): string | null {
  const last = route[route.length - 1];
  return route.find((c) => date >= c.arrive && (date < c.depart || (c === last && date === c.depart)))?.city ?? null;
}

async function messageStatus(message: string): Promise<string> {
  return (await admin.query("select diff_status from chat_messages where id = $1", [message])).rows[0].diff_status;
}

/** What an Accept returned must be what it did: applied means the new route
 *  is saved and the proposal accepted; stale_day means neither. */
async function expectAcceptDid(trip: string, message: string, outcome: string, before: Route, after: Route) {
  if (outcome === "applied") {
    expect(await routeOf(admin, trip)).toEqual(laid(after));
    expect(await messageStatus(message)).toBe("accepted");
  } else if (outcome === "stale_day") {
    expect(await routeOf(admin, trip)).toEqual(laid(before));
    expect(await messageStatus(message)).toBe("rejected");
  } else {
    throw new Error(`accept returned ${outcome}`);
  }
}

/** The saved stops of a trip: date, the day's city, the stop's name. */
async function savedStops(trip: string, c: Client = admin) {
  const { rows } = await c.query(
    `select d.date::text as date, d.city_id as city, i.custom_name as name
       from itinerary_days d join itinerary_items i on i.day_id = d.id
      where d.trip_id = $1 order by d.date`,
    [trip],
  );
  return rows as { date: string; city: string | null; name: string }[];
}

describe("two writes to one trip at once (real Postgres, every migration)", () => {
  it("applies every migration in order on the bench", () => {
    expect(bench.migrations.length).toBeGreaterThan(40);
    expect(bench.migrations[0]).toBe("0001_reference_data.sql");
    expect([...bench.migrations].sort()).toEqual(bench.migrations);
  });

  // Osaka for the whole trip; the proposal, made while 24 Nov was empty,
  // gives Kyoto the first two days. The traveller adds a stop on 24 Nov
  // (Osaka's then) in one tab and accepts the proposal in the other; the
  // add commits first.
  it("KNOWN FAULT: accepting an older route-only proposal deletes a stop saved after it was made", async () => {
    const t = await traveller(1);
    const before: Route = [{ cityId: "osaka-city", nights: 5 }];
    const after: Route = [{ cityId: "kyoto-city", nights: 2 }, { cityId: "osaka-city", nights: 3 }];
    const faults: string[] = [];
    for (let run = 1; run <= RUNS; run++) {
      const trip = await newTrip(t, before);
      const message = await routeProposal(trip, after);
      const [, accepted] = await queued(
        t,
        trip,
        (c) => addStop(c, trip, "2026-11-24", "osaka-city"),
        async (c, added) => {
          // The add really wrote the stop, before the Accept is sent.
          expect(added).toBe("applied");
          expect(await savedStops(trip, c)).toEqual([{ date: "2026-11-24", city: "osaka-city", name: "Sento visit" }]);
        },
        (c) => acceptRoute(c, trip, message, after),
      );
      await expectAcceptDid(trip, message, accepted, before, after);
      const stops = await savedStops(trip);
      // The stop was saved and the traveller was told so: it must still be
      // there, or the accept must have been refused instead.
      if (!stops.some((s) => s.name === "Sento visit")) faults.push(`run ${run}: accept returned ${accepted}, the saved stop is gone`);
    }
    expectKnownFault(faults);
  });

  // Osaka for the whole trip, 23 to 28 Nov. One tab adds a stop on the last
  // day, 28 Nov; the other moves the trip two days earlier (21 to 26 Nov),
  // which the app allows because 28 Nov had no stops when it read the trip.
  // The date change commits first.
  it("KNOWN FAULT: a stop saved during a date change lands outside the trip", async () => {
    const t = await traveller(2);
    const route: Route = [{ cityId: "osaka-city", nights: 5 }];
    const faults: string[] = [];
    for (let run = 1; run <= RUNS; run++) {
      const trip = await newTrip(t, route);
      const datesOf = async (c: Client) =>
        (await c.query("select start_date::text as s, end_date::text as e from trips where id = $1", [trip])).rows[0];
      const [, added] = await queued(
        t,
        trip,
        (c) => moveTrip(c, trip, route, "2026-11-21", "2026-11-26"),
        async (c) => {
          // The move really happened, before the add is sent.
          expect(await datesOf(c)).toEqual({ s: "2026-11-21", e: "2026-11-26" });
          expect(await routeOf(c, trip)).toEqual(laid(route, "2026-11-21", "2026-11-26"));
        },
        (c) => addStop(c, trip, "2026-11-28", "osaka-city"),
      );
      const dates = await datesOf(admin);
      expect(dates).toEqual({ s: "2026-11-21", e: "2026-11-26" });
      const stops = await savedStops(trip);
      // What the add returned must be what it did.
      if (added === "applied") expect(stops.filter((s) => s.date === "2026-11-28")).toHaveLength(1);
      else if (added === "stale_day") expect(stops).toEqual([]);
      else throw new Error(`add returned ${added}`);
      const outside = stops.filter((s) => s.date < dates.s || s.date > dates.e);
      if (outside.length) faults.push(`run ${run}: add returned ${added}, a stop is saved on ${outside[0].date}, after the trip ends`);
    }
    expectKnownFault(faults);
  });

  // The same two writes as the first race, the other way round: the accept
  // commits first, giving 24 Nov to Kyoto, then the add worked out for
  // Osaka's 24 Nov goes through.
  it("KNOWN FAULT: a stop saved during a route change is filed under the old city", async () => {
    const t = await traveller(3);
    const before: Route = [{ cityId: "osaka-city", nights: 5 }];
    const after: Route = [{ cityId: "kyoto-city", nights: 2 }, { cityId: "osaka-city", nights: 3 }];
    const faults: string[] = [];
    for (let run = 1; run <= RUNS; run++) {
      const trip = await newTrip(t, before);
      const message = await routeProposal(trip, after);
      const [, added] = await queued(
        t,
        trip,
        (c) => acceptRoute(c, trip, message, after),
        async (c, accepted) => {
          // The Accept really saved the new route, giving 24 Nov to Kyoto,
          // before the add is sent.
          expect(accepted).toBe("applied");
          const saved = await routeOf(c, trip);
          expect(saved).toEqual(laid(after));
          expect(ownerOf(saved, "2026-11-24")).toBe("kyoto-city");
        },
        (c) => addStop(c, trip, "2026-11-24", "osaka-city"),
      );
      await expectAcceptDid(trip, message, "applied", before, after);
      expect(ownerOf(await routeOf(admin, trip), "2026-11-24")).toBe("kyoto-city");
      const stops = await savedStops(trip);
      // What the add returned must be what it did.
      if (added === "applied") expect(stops.filter((s) => s.date === "2026-11-24")).toHaveLength(1);
      else if (added === "stale_day") expect(stops).toEqual([]);
      else throw new Error(`add returned ${added}`);
      // 24 Nov is Kyoto's now. A stop filed under Osaka there was worked out
      // for a route that no longer exists.
      const misfiled = stops.filter((s) => s.date === "2026-11-24" && s.city === "osaka-city");
      if (misfiled.length) faults.push(`run ${run}: add returned ${added}, the stop is filed under Osaka on Kyoto's day`);
    }
    expectKnownFault(faults);
  });
});

// Release order: code that calls a database function before the migration
// that makes it is live fails every such save. The bench can't deploy, but
// it can check that every save function the app calls, with the argument
// names it sends, exists once the migrations in this repo have run.
describe("the save functions the app calls exist after the migrations", () => {
  const STORE = path.resolve(__dirname, "../../src/lib/bento-man/store.supabase.ts");

  function rpcCalls(): { name: string; args: string[] }[] {
    const src = readFileSync(STORE, "utf8");
    const calls: { name: string; args: string[] }[] = [];
    for (const m of src.matchAll(/\.rpc\("([a-z_]+)",\s*\{([\s\S]*?)\}\);/g)) {
      calls.push({ name: m[1], args: [...m[2].matchAll(/^\s*(p_[a-z_]+):/gm)].map((a) => a[1]) });
    }
    return calls;
  }

  it("every rpc call in the store matches a function by name and argument names", async () => {
    const calls = rpcCalls().filter((c) => c.args.length > 0);
    expect(calls.map((c) => c.name)).toEqual(expect.arrayContaining(["apply_proposal", "apply_proposal_with_dates", "replace_day_items_checked", "update_trip_dates", "swap_day_plans", "replace_day_items"]));
    for (const call of calls) {
      const { rows } = await admin.query(
        `select p.oid::regprocedure::text as sig, coalesce(p.proargnames[1:p.pronargs], '{}') as names,
                p.pronargs - p.pronargdefaults as required,
                has_function_privilege('authenticated', p.oid, 'execute') as runs
           from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          where n.nspname = 'public' and p.proname = $1`,
        [call.name],
      );
      // PostgREST picks the function whose arguments are exactly those sent,
      // leaving out only arguments with defaults; two such functions are an
      // ambiguous call it refuses. A signed-in traveller must be allowed to
      // run it.
      const matches = rows.filter((r: { names: string[]; required: number }) =>
        call.args.every((a) => r.names.includes(a)) && r.names.slice(0, r.required).every((a) => call.args.includes(a)));
      const what = `${call.name}(${call.args.join(", ")})`;
      expect(matches.map((m: { sig: string }) => m.sig), what).toHaveLength(1);
      expect(matches[0].runs, `${what}: authenticated may not execute it`).toBe(true);
    }
  });
});
