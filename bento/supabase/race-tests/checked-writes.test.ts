// The checked writes (0054) against the races in races.test.ts, on a real
// Postgres with every migration (harness.ts). races.test.ts keeps showing
// the faults of the OLD functions, which code from before 0054 still calls;
// this file shows that the NEW functions close each one, in both orders,
// and that they refuse nothing a traveller would lose by applying.
//
// Requests are built the way the app builds them: each write is worked
// out from a read made before it is sent (the route as swapRouteOf shapes
// it, the trip as itinerary_seen sees it), and a proposal stores what the
// turn that made it read (chat_messages.proposal_seen).
import { readFileSync } from "node:fs";
import path from "node:path";
import type { Client } from "pg";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { allocateDates } from "@/lib/engine/route";
import { planDateChange, swapRouteOf, type SwapRoute } from "@/lib/bento-man/store";
import { startBench, waitUntilQueuedOnTrip, type Bench } from "./harness";

const RUNS = 20;
const PAIR_RUNS = 50;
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

// Each test's tabs are closed after it, so the file stays well under the
// server's connection limit.
const open: Client[] = [];
afterEach(async () => {
  await Promise.all(open.splice(0).map((c) => c.end().catch(() => {})));
});

// ------------------------------------------------------------- the trip

type Tabs = { a: Client; b: Client; pidOf: Map<Client, number>; user: string };
type Route = { cityId: string; nights: number }[];

let travellers = 100;

/** A traveller with two open tabs (two connections). */
async function traveller(): Promise<Tabs> {
  const user = `00000000-0000-4000-8000-${String(travellers++).padStart(12, "0")}`;
  await admin.query("insert into auth.users (id) values ($1)", [user]);
  const a = await bench.traveller(user);
  const b = await bench.traveller(user);
  open.push(a, b);
  const pidOf = new Map<Client, number>();
  for (const c of [a, b]) pidOf.set(c, (await c.query("select pg_backend_pid() as pid")).rows[0].pid);
  return { a, b, pidOf, user };
}

const OSAKA: Route = [{ cityId: "osaka-city", nights: 5 }];
const KYOTO_FIRST: Route = [{ cityId: "kyoto-city", nights: 2 }, { cityId: "osaka-city", nights: 3 }];

/** A trip as the app saves it: dates, and the route laid on them. */
async function newTrip(t: Tabs, route: Route, start = START, end = END): Promise<string> {
  const { rows } = await admin.query("insert into trips (user_id, start_date, end_date) values ($1, $2, $3) returning id", [t.user, start, end]);
  const trip = rows[0].id as string;
  const dated = allocateDates(start, route, end);
  for (const [i, c] of route.entries()) {
    await admin.query(
      "insert into trip_cities (trip_id, city_id, nights, sort_order, arrive_date, depart_date) values ($1, $2, $3, $4, $5, $6)",
      [trip, c.cityId, c.nights, i, dated[i].arriveDate, dated[i].departDate],
    );
  }
  return trip;
}

/** One free-text stop, as dayItemRow writes it. */
function stop(name: string, locked = false) {
  return {
    place_id: "", custom_name: name, sort_order: 0, start_time: "10:00", duration_min: "60", locked,
    reason: "", reason_terms: [], arrive_mode: "", arrive_minutes: "", arrive_detail: "",
  };
}

/** A saved day with one stop, written as the admin (set-up, not a race). */
async function savedDay(trip: string, date: string, city: string, name: string) {
  await admin.query("select replace_day_items($1, $2, $3, $4::jsonb)", [trip, date, city, JSON.stringify([stop(name)])]);
}

/** What a request reads before it works anything out: the route as the
 *  app's swapRouteOf shapes it, each day's base and saved city, and the
 *  trip as itinerary_seen sees it (read first, as the store reads it). */
async function read(trip: string, c: Client = admin) {
  const seen = (await c.query("select itinerary_seen($1) as s", [trip])).rows[0].s as Record<string, unknown>;
  const t = (await c.query("select start_date::text as s, end_date::text as e from trips where id = $1", [trip])).rows[0];
  const cities = (await c.query(
    `select city_id, nights, sort_order, arrive_date::text as arrive, depart_date::text as depart
       from trip_cities where trip_id = $1`,
    [trip],
  )).rows;
  const route: SwapRoute = swapRouteOf({
    trip: { id: trip, title: null, startDate: t.s, endDate: t.e, partySize: 1, status: "planning" },
    cities: cities.map((x: { city_id: string; nights: number; sort_order: number; arrive: string | null; depart: string | null }) => ({
      cityId: x.city_id, name: x.city_id, tier: "deep" as const, nights: x.nights, sortOrder: x.sort_order,
      budgetBand: null, reason: null, arriveDate: x.arrive, departDate: x.depart,
    })),
  });
  const days = new Map<string, { base: unknown; city: string | null }>();
  for (const d of (await c.query("select date::text as date, city_id from itinerary_days where trip_id = $1", [trip])).rows) {
    days.set(d.date, { base: (await c.query("select day_base($1, $2) as b", [trip, d.date])).rows[0].b, city: d.city_id });
  }
  return { seen, route, start: t.s as string, end: t.e as string, days };
}
type Read = Awaited<ReturnType<typeof read>>;

/** "Add a place" (7-argument replace_day_items_checked): the day's stops
 *  as read plus `name`, filed under the city the read gives that date. */
function add(c: Client, trip: string, r: Read, date: string, city: string, name: string) {
  const day = r.days.get(date);
  const items = [...((day?.base as unknown[] | undefined)?.length ? [stop("Kept")] : []), stop(name)];
  return c
    .query("select replace_day_items_checked($1, $2, $3, $4::jsonb, $5::jsonb, $6, $7::jsonb) as r", [
      trip, date, day?.city ?? city, JSON.stringify(items), JSON.stringify(day?.base ?? []), day?.city ?? "", JSON.stringify(r.route),
    ])
    .then((x) => x.rows[0].r as string);
}

/** A stop edit (pin) on a saved day with one stop `name`, from the read. */
function pin(c: Client, trip: string, r: Read, date: string, name: string) {
  const day = r.days.get(date)!;
  return c
    .query("select replace_day_items_checked($1, $2, $3, $4::jsonb, $5::jsonb, $6, $7::jsonb) as r", [
      trip, date, day.city, JSON.stringify([stop(name, true)]), JSON.stringify(day.base), day.city ?? "", JSON.stringify(r.route),
    ])
    .then((x) => x.rows[0].r as string);
}

/** A stored proposal. `seen`: what the turn read (null: stored before 0054). */
async function proposal(trip: string, diff: object, seen: Record<string, unknown> | null): Promise<string> {
  const { rows } = await admin.query(
    "insert into chat_messages (trip_id, role, content, proposed_diff, diff_status, proposal_seen) values ($1, 'assistant', 'How about this?', $2, 'proposed', $3) returning id",
    [trip, JSON.stringify(diff), seen ? JSON.stringify(seen) : null],
  );
  return rows[0].id as string;
}

/** A route-only proposal's stored diff, made from `before`. */
function routeDiff(before: Route, after: Route) {
  const city = (x: { cityId: string; nights: number }) => ({ ...x, name: x.cityId, reason: null, budgetBand: null, arriveDate: null, departDate: null, tier: "deep" });
  return { summary: "route", route: { before: before.map(city), after: after.map(city), summary: "", verdict: "fine", arithmetic: "", legs: [] }, days: [] };
}

function routeRows(after: Route, start = START, end = END) {
  const dated = allocateDates(start, after, end);
  return after.map((x, i) => ({
    city_id: x.cityId, nights: x.nights, sort_order: i, budget_band: "", reason: "",
    arrive_date: dated[i].arriveDate ?? "", depart_date: dated[i].departDate ?? "",
  }));
}

/** Accept a route-only proposal (accept_proposal): the route laid on the
 *  trip dates as read, no days. */
function acceptRoute(c: Client, trip: string, message: string, after: Route, days: object[] = [], start = START, end = END) {
  return c
    .query("select accept_proposal($1, $2, $3::jsonb, $4::jsonb, $5, $6) as r", [trip, message, JSON.stringify(routeRows(after, start, end)), JSON.stringify(days), start, end])
    .then((r) => r.rows[0].r as string);
}

/** A date change worked out as setTripDates does (planDateChange on the
 *  read, its shift, the route re-laid), sent with the read's fingerprint. */
function dateChange(route: Route, r: Read, startDate: string, endDate: string) {
  const planned = [...r.days.entries()].filter(([, d]) => (d.base as unknown[]).length).map(([date]) => date);
  const change = planDateChange({ startDate: r.start, endDate: r.end }, { startDate, endDate }, route, planned);
  if (change.error || !change.changed) throw new Error(`the app would refuse this date change: ${change.error}`);
  const dated = allocateDates(startDate, route, endDate);
  return {
    patch: { start_date: startDate, end_date: endDate },
    shift: change.shift,
    cities: route.map((x, i) => ({ city_id: x.cityId, arrive_date: dated[i].arriveDate ?? "", depart_date: dated[i].departDate ?? "" })),
  };
}

function moveTrip(c: Client, trip: string, route: Route, r: Read, startDate: string, endDate: string) {
  const ch = dateChange(route, r, startDate, endDate);
  return c.query("select update_trip_dates($1, $2::jsonb, $3, $4::jsonb, '{}'::uuid[], $5::jsonb, $6::jsonb)", [
    trip, JSON.stringify(ch.patch), ch.shift, JSON.stringify(ch.cities),
    JSON.stringify({ start_date: r.start, end_date: r.end }), JSON.stringify(r.seen),
  ]).then(() => "applied");
}

/** Accept a date proposal (accept_proposal_with_dates), as applyWithDates
 *  works it out from the read. */
function acceptDates(c: Client, trip: string, message: string, route: Route, r: Read, startDate: string, endDate: string, routeAfter: Route | null = null) {
  const ch = dateChange(route, r, startDate, endDate);
  return c
    .query("select accept_proposal_with_dates($1, $2, $3, $4, $5::jsonb, $6, $7::jsonb, '{}'::uuid[], $8::jsonb, '[]'::jsonb) as r", [
      trip, message, r.start, r.end, JSON.stringify(ch.patch), ch.shift, JSON.stringify(ch.cities),
      routeAfter ? JSON.stringify(routeRows(routeAfter, startDate, endDate)) : null,
    ])
    .then((x) => x.rows[0].r as string);
}

/** `first` in a transaction that keeps the trip lock; `second` sent on the
 *  other tab and waiting on that lock before `first` commits. */
async function queued<A, B>(t: Tabs, trip: string, first: (c: Client) => Promise<A>, second: (c: Client) => Promise<B>): Promise<[A, B | Error]> {
  await t.a.query("begin");
  try {
    const firstResult = await first(t.a);
    const waiting = second(t.b).catch((e: Error) => e);
    await waitUntilQueuedOnTrip(admin, trip, t.pidOf.get(t.b)!, t.pidOf.get(t.a)!);
    await t.a.query("commit");
    return [firstResult, await waiting];
  } catch (e) {
    await t.a.query("rollback").catch(() => {});
    throw e;
  }
}

async function savedStops(trip: string) {
  const { rows } = await admin.query(
    `select d.date::text as date, d.city_id as city, i.custom_name as name
       from itinerary_days d join itinerary_items i on i.day_id = d.id
      where d.trip_id = $1 order by d.date, i.sort_order`,
    [trip],
  );
  return rows as { date: string; city: string | null; name: string }[];
}

async function tripDates(trip: string) {
  return (await admin.query("select start_date::text as s, end_date::text as e from trips where id = $1", [trip])).rows[0] as { s: string; e: string };
}

async function messageStatus(message: string): Promise<string> {
  return (await admin.query("select diff_status from chat_messages where id = $1", [message])).rows[0].diff_status;
}

async function cityOrder(trip: string) {
  return (await admin.query("select city_id, nights from trip_cities where trip_id = $1 order by sort_order", [trip])).rows;
}

/** The city a saved route gives a date (the last city keeps its departure day). */
async function ownerOf(trip: string, date: string): Promise<string | null> {
  const rows = (await admin.query("select city_id, arrive_date::text as a, depart_date::text as d from trip_cities where trip_id = $1 order by sort_order", [trip])).rows;
  const last = rows[rows.length - 1];
  return rows.find((c: { a: string; d: string }) => date >= c.a && (date < c.d || (c === last && date === c.d)))?.city_id ?? null;
}

// ---------------------------------------------------------------- races

describe("the checked writes close each race, in both orders (20 runs each)", () => {
  it("an Accept queued behind an add refuses to delete the stop (first race)", async () => {
    const t = await traveller();
    for (let run = 1; run <= RUNS; run++) {
      const trip = await newTrip(t, OSAKA);
      const turn = await read(trip);
      const message = await proposal(trip, routeDiff(OSAKA, KYOTO_FIRST), turn.seen);
      const page = await read(trip);
      const [added, accepted] = await queued(t, trip, (c) => add(c, trip, page, "2026-11-24", "osaka-city", "Sento visit"), (c) => acceptRoute(c, trip, message, KYOTO_FIRST));
      expect(added).toBe("applied");
      expect(accepted).toBe("stale_day");
      expect(await savedStops(trip)).toEqual([{ date: "2026-11-24", city: "osaka-city", name: "Sento visit" }]);
      expect(await messageStatus(message)).toBe("rejected");
      expect(await cityOrder(trip)).toEqual([{ city_id: "osaka-city", nights: 5 }]);
    }
  });

  it("the same, one after the other with nothing at once: propose, add, accept", async () => {
    const t = await traveller();
    for (let run = 1; run <= RUNS; run++) {
      const trip = await newTrip(t, OSAKA);
      const message = await proposal(trip, routeDiff(OSAKA, KYOTO_FIRST), (await read(trip)).seen);
      expect(await add(t.a, trip, await read(trip), "2026-11-24", "osaka-city", "Sento visit")).toBe("applied");
      expect(await acceptRoute(t.b, trip, message, KYOTO_FIRST)).toBe("stale_day");
      expect((await savedStops(trip)).map((s) => s.name)).toEqual(["Sento visit"]);
    }
  });

  it("an add queued behind an Accept is refused, not filed under the old city (third race)", async () => {
    const t = await traveller();
    for (let run = 1; run <= RUNS; run++) {
      const trip = await newTrip(t, OSAKA);
      const message = await proposal(trip, routeDiff(OSAKA, KYOTO_FIRST), (await read(trip)).seen);
      const page = await read(trip);
      const [accepted, added] = await queued(t, trip, (c) => acceptRoute(c, trip, message, KYOTO_FIRST), (c) => add(c, trip, page, "2026-11-24", "osaka-city", "Sento visit"));
      expect(accepted).toBe("applied");
      expect(added).toBe("stale_day");
      expect(await savedStops(trip)).toEqual([]);
      expect(await ownerOf(trip, "2026-11-24")).toBe("kyoto-city");
    }
  });

  it("an add queued behind a date change is refused, not saved outside the trip (second race)", async () => {
    const t = await traveller();
    for (let run = 1; run <= RUNS; run++) {
      const trip = await newTrip(t, OSAKA);
      const r = await read(trip);
      const [, added] = await queued(t, trip, (c) => moveTrip(c, trip, OSAKA, r, "2026-11-21", "2026-11-26"), (c) => add(c, trip, r, "2026-11-28", "osaka-city", "Sento visit"));
      expect(added).toBe("stale_day");
      expect(await tripDates(trip)).toEqual({ s: "2026-11-21", e: "2026-11-26" });
      expect(await savedStops(trip)).toEqual([]);
    }
  });

  it("a date change queued behind an add on the last day is refused, and the stop stays inside the trip", async () => {
    const t = await traveller();
    for (let run = 1; run <= RUNS; run++) {
      const trip = await newTrip(t, OSAKA);
      const r = await read(trip);
      // Shortened at the end: worked out while 28 Nov was empty.
      const [added, moved] = await queued(t, trip, (c) => add(c, trip, r, "2026-11-28", "osaka-city", "Sento visit"), (c) => moveTrip(c, trip, [{ cityId: "osaka-city", nights: 3 }], r, START, "2026-11-26"));
      expect(added).toBe("applied");
      expect(moved).toBeInstanceOf(Error);
      expect((moved as Error).message).toMatch(/the plan changed meanwhile/);
      expect(await tripDates(trip)).toEqual({ s: START, e: END });
      expect(await savedStops(trip)).toEqual([{ date: "2026-11-28", city: "osaka-city", name: "Sento visit" }]);
    }
  });

  it("a date change that shifts the days, queued behind an add, is refused too", async () => {
    const t = await traveller();
    for (let run = 1; run <= RUNS; run++) {
      const trip = await newTrip(t, OSAKA);
      const r = await read(trip);
      const [, moved] = await queued(t, trip, (c) => add(c, trip, r, "2026-11-25", "osaka-city", "Sento visit"), (c) => moveTrip(c, trip, OSAKA, r, "2026-11-21", "2026-11-26"));
      expect((moved as Error).message).toMatch(/the plan changed meanwhile/);
      expect(await tripDates(trip)).toEqual({ s: START, e: END });
      expect((await savedStops(trip)).map((s) => s.date)).toEqual(["2026-11-25"]);
    }
  });

  it("an add for a date outside the trip is refused even when the route read is current", async () => {
    const t = await traveller();
    const trip = await newTrip(t, OSAKA);
    const r = await read(trip);
    expect(await add(t.a, trip, r, "2026-11-29", "osaka-city", "After the end")).toBe("stale_day");
    expect(await add(t.a, trip, r, "2026-11-22", "osaka-city", "Before the start")).toBe("stale_day");
    expect(await savedStops(trip)).toEqual([]);
  });

  it("a date proposal accepted behind an add is set aside, and the dates don't move", async () => {
    const t = await traveller();
    for (let run = 1; run <= RUNS; run++) {
      const trip = await newTrip(t, OSAKA);
      const turn = await read(trip);
      const message = await proposal(trip, { summary: "dates", days: [] }, turn.seen);
      const [, accepted] = await queued(t, trip, (c) => add(c, trip, turn, "2026-11-25", "osaka-city", "Sento visit"), (c) => acceptDates(c, trip, message, OSAKA, turn, "2026-11-21", "2026-11-26"));
      expect(accepted).toBe("stale_day");
      expect(await messageStatus(message)).toBe("rejected");
      expect(await tripDates(trip)).toEqual({ s: START, e: END });
      expect((await savedStops(trip)).map((s) => s.date)).toEqual(["2026-11-25"]);
    }
  });
});

// ---------------------------------------------------------- proposals

describe("judging a proposal by what changed since it was made", () => {
  it("three tabs: a proposal stored after another Accept changed the route is refused, not applied over it", async () => {
    const t = await traveller();
    for (const stamped of [true, false]) {
      const trip = await newTrip(t, OSAKA);
      const turn = await read(trip);
      const p0 = await proposal(trip, routeDiff(OSAKA, KYOTO_FIRST), stamped ? turn.seen : null);
      expect(await acceptRoute(t.a, trip, p0, KYOTO_FIRST)).toBe("applied");
      // The turn that read the old route stores its proposal only now.
      const later: Route = [{ cityId: "osaka-city", nights: 3 }, { cityId: "kyoto-city", nights: 2 }];
      const p1 = await proposal(trip, routeDiff(OSAKA, later), stamped ? turn.seen : null);
      expect(await acceptRoute(t.b, trip, p1, later)).toBe("stale_day");
      expect(await cityOrder(trip)).toEqual([{ city_id: "kyoto-city", nights: 2 }, { city_id: "osaka-city", nights: 3 }]);
    }
  });

  it("an empty day doesn't count: a route that gives it away still applies after an unrelated edit", async () => {
    const t = await traveller();
    const trip = await newTrip(t, OSAKA);
    // 24 Nov's last stop was removed: its row stays, empty.
    await admin.query("select replace_day_items($1, '2026-11-24', 'osaka-city', '[]'::jsonb)", [trip]);
    const message = await proposal(trip, routeDiff(OSAKA, KYOTO_FIRST), (await read(trip)).seen);
    expect(await add(t.a, trip, await read(trip), "2026-11-27", "osaka-city", "Elsewhere")).toBe("applied");
    expect(await acceptRoute(t.b, trip, message, KYOTO_FIRST)).toBe("applied");
    expect((await savedStops(trip)).map((s) => s.name)).toEqual(["Elsewhere"]);
  });

  it("a day with a stop does count: the same Accept is refused", async () => {
    const t = await traveller();
    const trip = await newTrip(t, OSAKA);
    await savedDay(trip, "2026-11-24", "osaka-city", "Known before");
    const message = await proposal(trip, routeDiff(OSAKA, KYOTO_FIRST), (await read(trip)).seen);
    expect(await add(t.a, trip, await read(trip), "2026-11-27", "osaka-city", "Elsewhere")).toBe("applied");
    expect(await acceptRoute(t.b, trip, message, KYOTO_FIRST)).toBe("stale_day");
    expect((await savedStops(trip)).map((s) => s.name)).toEqual(["Known before", "Elsewhere"]);
  });

  // A day is planned on dates. When the dates move after the turn read the
  // trip (another tab's Edit trip, or Bento Man's own move), each base can
  // still match (an empty date stays empty, and the days move with the
  // start), so the day would be saved on a date the moved dates give to
  // another city. The dates the turn read are compared instead (0061), the
  // rule prepareDates follows when it closes day proposals on a date change.
  // The proposal may be stored after the move, or before it but after the
  // Edit trip form read the pending proposals (so it isn't closed): both
  // are refused, since the move is judged by what the turn read.
  it("a day proposed on dates that moved since its turn read the trip is refused, stored after the move or before it", async () => {
    const t = await traveller();
    for (const storedFirst of [false, true]) {
      const trip = await newTrip(t, KYOTO_FIRST); // Kyoto 23–25 Nov, Osaka 25–28 Nov
      const turn = await read(trip);
      const day = { date: "2026-11-24", city_id: "kyoto-city", base: [], items: [stop("Kyoto day")] };
      const early = storedFirst ? await proposal(trip, { summary: "day", days: [] }, turn.seen) : null;
      // The other tab's save closes none: it read no pending proposal (p_reject is empty).
      await moveTrip(t.a, trip, KYOTO_FIRST, turn, "2026-11-22", "2026-11-27");
      const message = early ?? await proposal(trip, { summary: "day", days: [] }, turn.seen);
      const r = await t.b.query("select accept_proposal($1, $2, null, $3::jsonb, null, null) as r", [trip, message, JSON.stringify([day])]);
      expect(r.rows[0].r).toBe("stale_day");
      expect(await messageStatus(message)).toBe("rejected");
      expect(await ownerOf(trip, "2026-11-24")).toBe("osaka-city");
      expect(await savedStops(trip)).toEqual([]);
    }
  });

  it("the same when only the start or only the end moved: the day proposal is refused, as the Edit trip form closes it", async () => {
    const t = await traveller();
    for (const [start, end] of [["2026-11-21", END], [START, "2026-11-29"]]) {
      const trip = await newTrip(t, KYOTO_FIRST);
      const turn = await read(trip);
      await moveTrip(t.a, trip, KYOTO_FIRST, turn, start, end);
      const message = await proposal(trip, { summary: "day", days: [] }, turn.seen);
      const day = { date: "2026-11-24", city_id: "kyoto-city", base: [], items: [stop("Kyoto day")] };
      const r = await t.b.query("select accept_proposal($1, $2, null, $3::jsonb, null, null) as r", [trip, message, JSON.stringify([day])]);
      expect(r.rows[0].r, `${start}–${end}`).toBe("stale_day");
      expect(await savedStops(trip)).toEqual([]);
    }
  });

  it("a day proposed by a turn that read the trip after the move applies, on the moved calendar", async () => {
    const t = await traveller();
    const trip = await newTrip(t, KYOTO_FIRST);
    await moveTrip(t.a, trip, KYOTO_FIRST, await read(trip), "2026-11-22", "2026-11-27"); // Kyoto 22–24 Nov now
    const turn = await read(trip);
    const message = await proposal(trip, { summary: "day", days: [] }, turn.seen);
    const day = { date: "2026-11-23", city_id: "kyoto-city", base: [], items: [stop("Kyoto day")] };
    const r = await t.b.query("select accept_proposal($1, $2, null, $3::jsonb, null, null) as r", [trip, message, JSON.stringify([day])]);
    expect(r.rows[0].r).toBe("applied");
    expect(await savedStops(trip)).toEqual([{ date: "2026-11-23", city: "kyoto-city", name: "Kyoto day" }]);
  });

  it("a route proposal (no days) made before the dates moved still applies, laid on the moved dates", async () => {
    const t = await traveller();
    const trip = await newTrip(t, OSAKA);
    const turn = await read(trip);
    const message = await proposal(trip, routeDiff(OSAKA, KYOTO_FIRST), turn.seen);
    await moveTrip(t.a, trip, OSAKA, turn, "2026-11-22", "2026-11-27");
    expect(await acceptRoute(t.b, trip, message, KYOTO_FIRST, [], "2026-11-22", "2026-11-27")).toBe("applied");
    expect(await ownerOf(trip, "2026-11-23")).toBe("kyoto-city");
  });

  it("a route with days made before the dates moved is refused: its days are on the old dates", async () => {
    const t = await traveller();
    const trip = await newTrip(t, OSAKA);
    const turn = await read(trip);
    const message = await proposal(trip, routeDiff(OSAKA, KYOTO_FIRST), turn.seen);
    await moveTrip(t.a, trip, OSAKA, turn, "2026-11-22", "2026-11-27");
    const day = { date: "2026-11-24", city_id: "kyoto-city", base: [], items: [stop("Kyoto day")] };
    expect(await acceptRoute(t.b, trip, message, KYOTO_FIRST, [day], "2026-11-22", "2026-11-27")).toBe("stale_day");
    expect(await cityOrder(trip)).toEqual([{ city_id: "osaka-city", nights: 5 }]);
    expect(await savedStops(trip)).toEqual([]);
  });

  // accept_proposal_with_dates, which 0061 doesn't touch: a guard that the
  // new rule never reaches a date proposal's own move.
  it("a date proposal with days, nothing changed since, applies: its own new dates are not a change", async () => {
    const t = await traveller();
    const trip = await newTrip(t, KYOTO_FIRST);
    const turn = await read(trip);
    const message = await proposal(trip, { summary: "dates and a day", days: [] }, turn.seen);
    const ch = dateChange(KYOTO_FIRST, turn, "2026-11-22", "2026-11-27");
    // Planned on the new dates: 23 Nov is Kyoto on them; its base is the day saved on 24 Nov (23 minus the shift).
    const day = { date: "2026-11-23", city_id: "kyoto-city", base: [], items: [stop("Kyoto day")] };
    const r = await t.b.query(
      "select accept_proposal_with_dates($1, $2, $3, $4, $5::jsonb, $6, $7::jsonb, '{}'::uuid[], null, $8::jsonb) as r",
      [trip, message, turn.start, turn.end, JSON.stringify(ch.patch), ch.shift, JSON.stringify(ch.cities), JSON.stringify([day])],
    );
    expect(r.rows[0].r).toBe("applied");
    expect(await tripDates(trip)).toEqual({ s: "2026-11-22", e: "2026-11-27" });
    expect(await savedStops(trip)).toEqual([{ date: "2026-11-23", city: "kyoto-city", name: "Kyoto day" }]);
  });

  // The read-only check run just before 0061 is applied (in its pull
  // request): the open day proposals it would refuse. Code from before
  // 0061 keeps the first stamp after its own date move when it proposed a
  // route first, so such cards can be open when it lands. It can only
  // overcount: a card whose route also changed is counted, though 0054's
  // rule already refuses it.
  it("the check before applying 0061 counts the open cards it would refuse, and no other kind", async () => {
    const PROBE = `select count(*)::int as n from chat_messages m join trips t on t.id = m.trip_id
 where m.diff_status = 'proposed' and m.proposal_seen is not null
   and m.proposed_diff->'dates' is null
   and jsonb_typeof(m.proposed_diff->'days') = 'array' and jsonb_array_length(m.proposed_diff->'days') > 0
   and (m.proposal_seen->>'start' is distinct from t.start_date::text
        or m.proposal_seen->>'end' is distinct from t.end_date::text);`;
    const count = async () => (await admin.query(PROBE)).rows[0].n as number;
    const before = await count();
    const t = await traveller();
    const trip = await newTrip(t, KYOTO_FIRST);
    const turn = await read(trip);
    const dayDiff = { kind: "day", date: "2026-11-24", cityId: "kyoto-city", base: [], after: [], removed: [], summary: "" };
    const datesDiff = { kind: "dates", before: {}, after: {}, summary: "" };
    const stale = await proposal(trip, { summary: "day", days: [dayDiff] }, turn.seen);
    await proposal(trip, routeDiff(KYOTO_FIRST, OSAKA), turn.seen); // a route alone: not refused
    await proposal(trip, { summary: "dates", dates: datesDiff, days: [dayDiff] }, turn.seen); // a date proposal: its own function
    await proposal(trip, { summary: "day", days: [dayDiff] }, null); // before 0054: 0054's checks
    await moveTrip(t.a, trip, KYOTO_FIRST, turn, "2026-11-22", "2026-11-27");
    await proposal(trip, { summary: "day", days: [dayDiff] }, (await read(trip)).seen); // read after the move
    expect(await count()).toBe(before + 1);
    const r = await t.b.query("select accept_proposal($1, $2, null, $3::jsonb, null, null) as r", [trip, stale, JSON.stringify([{ date: "2026-11-24", city_id: "kyoto-city", base: [], items: [stop("Kyoto day")] }])]);
    expect(r.rows[0].r).toBe("stale_day");
    expect(await count()).toBe(before);
  });

  it("with nothing changed since, a route that removes a day it knew about applies as before", async () => {
    const t = await traveller();
    const trip = await newTrip(t, OSAKA);
    await savedDay(trip, "2026-11-24", "osaka-city", "Known before");
    const message = await proposal(trip, routeDiff(OSAKA, KYOTO_FIRST), (await read(trip)).seen);
    expect(await acceptRoute(t.a, trip, message, KYOTO_FIRST)).toBe("applied");
    expect(await savedStops(trip)).toEqual([]);
  });

  describe("a proposal stored before 0054 (no proposal_seen) is never applied blindly", () => {
    it("a route that removes no day with stops applies", async () => {
      const t = await traveller();
      const trip = await newTrip(t, OSAKA);
      await savedDay(trip, "2026-11-27", "osaka-city", "Stays Osaka");
      const message = await proposal(trip, routeDiff(OSAKA, KYOTO_FIRST), null);
      expect(await acceptRoute(t.a, trip, message, KYOTO_FIRST)).toBe("applied");
    });
    it("a route that would remove a day with stops is refused", async () => {
      const t = await traveller();
      const trip = await newTrip(t, OSAKA);
      await savedDay(trip, "2026-11-24", "osaka-city", "Would go");
      const message = await proposal(trip, routeDiff(OSAKA, KYOTO_FIRST), null);
      expect(await acceptRoute(t.a, trip, message, KYOTO_FIRST)).toBe("stale_day");
      expect((await savedStops(trip)).map((s) => s.name)).toEqual(["Would go"]);
    });
    it("a route made from another route than the one there now is refused", async () => {
      const t = await traveller();
      const trip = await newTrip(t, OSAKA);
      const message = await proposal(trip, routeDiff([{ cityId: "kyoto-city", nights: 5 }], KYOTO_FIRST), null);
      expect(await acceptRoute(t.a, trip, message, KYOTO_FIRST)).toBe("stale_day");
    });
    it("a day whose base no longer matches is refused (0031's check, kept)", async () => {
      const t = await traveller();
      const trip = await newTrip(t, OSAKA);
      await savedDay(trip, "2026-11-25", "osaka-city", "Edited since");
      const day = { date: "2026-11-25", city_id: "osaka-city", base: [], items: [stop("Planned")] };
      const message = await proposal(trip, { summary: "day", days: [] }, null);
      const r = await t.a.query("select accept_proposal($1, $2, null, $3::jsonb, null, null) as r", [trip, message, JSON.stringify([day])]);
      expect(r.rows[0].r).toBe("stale_day");
    });
    it("a day with no base at all is refused", async () => {
      const t = await traveller();
      const trip = await newTrip(t, OSAKA);
      const day = { date: "2026-11-25", city_id: "osaka-city", items: [stop("Planned")] };
      const message = await proposal(trip, { summary: "day", days: [] }, null);
      const r = await t.a.query("select accept_proposal($1, $2, null, $3::jsonb, null, null) as r", [trip, message, JSON.stringify([day])]);
      expect(r.rows[0].r).toBe("stale_day");
      expect(await savedStops(trip)).toEqual([]);
    });
    it("a date proposal whose route would remove a day with stops (after the shift) is refused", async () => {
      const t = await traveller();
      const trip = await newTrip(t, OSAKA);
      await savedDay(trip, "2026-11-24", "osaka-city", "Would go");
      const r = await read(trip);
      const message = await proposal(trip, routeDiff(OSAKA, KYOTO_FIRST), null);
      // Moved back two days, 24 Nov becomes 22 Nov, which the new route
      // (laid on 21 to 26 Nov) gives to Kyoto.
      expect(await acceptDates(t.a, trip, message, OSAKA, r, "2026-11-21", "2026-11-26", KYOTO_FIRST)).toBe("stale_day");
      expect(await tripDates(trip)).toEqual({ s: START, e: END });
    });
  });
});

// ------------------------------------------------------ no false refusals

describe("nothing still valid is refused", () => {
  it("two adds on different days at once both save", async () => {
    const t = await traveller();
    for (let run = 1; run <= RUNS; run++) {
      const trip = await newTrip(t, OSAKA);
      const r = await read(trip);
      const [one, two] = await queued(t, trip, (c) => add(c, trip, r, "2026-11-24", "osaka-city", "One"), (c) => add(c, trip, r, "2026-11-26", "osaka-city", "Two"));
      expect([one, two]).toEqual(["applied", "applied"]);
    }
  });

  it("a stop edit on one day queued behind an edit of another day saves", async () => {
    const t = await traveller();
    for (let run = 1; run <= RUNS; run++) {
      const trip = await newTrip(t, OSAKA);
      await savedDay(trip, "2026-11-24", "osaka-city", "A");
      await savedDay(trip, "2026-11-26", "osaka-city", "B");
      const r = await read(trip);
      const [one, two] = await queued(t, trip, (c) => pin(c, trip, r, "2026-11-24", "A"), (c) => pin(c, trip, r, "2026-11-26", "B"));
      expect([one, two]).toEqual(["applied", "applied"]);
    }
  });

  it("a route proposal accepted after an edit on a day it keeps applies", async () => {
    const t = await traveller();
    const trip = await newTrip(t, OSAKA);
    const message = await proposal(trip, routeDiff(OSAKA, KYOTO_FIRST), (await read(trip)).seen);
    expect(await add(t.a, trip, await read(trip), "2026-11-27", "osaka-city", "Kept")).toBe("applied");
    expect(await acceptRoute(t.b, trip, message, KYOTO_FIRST)).toBe("applied");
  });

  it("an edit then undone leaves a date proposal acceptable", async () => {
    const t = await traveller();
    const trip = await newTrip(t, OSAKA);
    const turn = await read(trip);
    const message = await proposal(trip, { summary: "dates", days: [] }, turn.seen);
    expect(await add(t.a, trip, await read(trip), "2026-11-25", "osaka-city", "Briefly")).toBe("applied");
    const now = await read(trip);
    const day = now.days.get("2026-11-25")!;
    expect((await t.a.query("select replace_day_items_checked($1, '2026-11-25', 'osaka-city', '[]'::jsonb, $2::jsonb, 'osaka-city', $3::jsonb) as r", [trip, JSON.stringify(day.base), JSON.stringify(now.route)])).rows[0].r).toBe("applied");
    expect(await acceptDates(t.b, trip, message, OSAKA, await read(trip), "2026-11-21", "2026-11-26")).toBe("applied");
    expect(await tripDates(trip)).toEqual({ s: "2026-11-21", e: "2026-11-26" });
  });

  it("a date change worked out on a fresh read after a stop was added saves", async () => {
    const t = await traveller();
    const trip = await newTrip(t, OSAKA);
    const stale = await read(trip);
    expect(await add(t.a, trip, stale, "2026-11-25", "osaka-city", "Added")).toBe("applied");
    // With the turn's older read it is refused; with a fresh one it saves.
    await expect(moveTrip(t.b, trip, OSAKA, stale, "2026-11-21", "2026-11-26")).rejects.toThrow(/the plan changed meanwhile/);
    expect(await moveTrip(t.b, trip, OSAKA, await read(trip), "2026-11-21", "2026-11-26")).toBe("applied");
    expect((await savedStops(trip)).map((s) => s.date)).toEqual(["2026-11-23"]);
  });

  it("the new date change returns the fingerprint it leaves, under its lock: a save queued behind it isn't in it", async () => {
    const t = await traveller();
    for (let run = 1; run <= RUNS; run++) {
      const trip = await newTrip(t, OSAKA);
      const r = await read(trip);
      const ch = dateChange(OSAKA, r, "2026-11-21", "2026-11-26");
      let inLock: unknown;
      const [left] = await queued(
        t,
        trip,
        async (c) => {
          const out = (await c.query("select update_trip_dates($1, $2::jsonb, $3, $4::jsonb, '{}'::uuid[], $5::jsonb, $6::jsonb) as s", [
            trip, JSON.stringify(ch.patch), ch.shift, JSON.stringify(ch.cities), JSON.stringify({ start_date: r.start, end_date: r.end }), JSON.stringify(r.seen),
          ])).rows[0].s;
          inLock = (await c.query("select itinerary_seen($1) as s", [trip])).rows[0].s;
          return out;
        },
        // Another tab's add, worked out after the move, waiting on the lock.
        async (c) => add(c, trip, { ...(await read(trip)), route: { start: "2026-11-21", end: "2026-11-26", cities: [{ city_id: "osaka-city", nights: 5, sort_order: 0, arrive_date: "2026-11-21", depart_date: "2026-11-26" }] } }, "2026-11-24", "osaka-city", "Other tab"),
      );
      expect(left).toEqual(inLock);
      expect((left as { start: string }).start).toBe("2026-11-21");
      // The other tab's stop came after: the trip now differs from what the change left.
      expect((await read(trip)).seen).not.toEqual(left);
    }
  });

  it("the date change from before (six arguments) still returns nothing", async () => {
    const t = await traveller();
    const trip = await newTrip(t, OSAKA);
    const ch = dateChange(OSAKA, await read(trip), "2026-11-21", "2026-11-26");
    const out = (await t.a.query("select update_trip_dates($1, $2::jsonb, $3, $4::jsonb, '{}'::uuid[], $5::jsonb)::text as s", [
      trip, JSON.stringify(ch.patch), ch.shift, JSON.stringify(ch.cities), JSON.stringify({ start_date: START, end_date: END }),
    ])).rows[0].s;
    expect(out ?? "").toBe("");
  });

  it("a title or party size change sends no fingerprint and is never refused for the plan", async () => {
    const t = await traveller();
    const trip = await newTrip(t, OSAKA);
    const stale = await read(trip);
    await add(t.a, trip, stale, "2026-11-25", "osaka-city", "Added");
    await t.b.query("select update_trip_dates($1, $2::jsonb, 0, null, '{}'::uuid[], $3::jsonb, null)", [trip, JSON.stringify({ title: "Kansai" }), JSON.stringify({ start_date: START, end_date: END })]);
    expect((await admin.query("select title from trips where id = $1", [trip])).rows[0].title).toBe("Kansai");
  });
});

// ------------------------------------------------- unforced concurrency

type Op = { name: string; run: (c: Client) => Promise<string>; added?: string[] };
const ALLOWED_ERRORS = /the trip dates changed|the plan changed meanwhile|proposal already answered|not a day of this trip/;

/** Each op is worked out from one read made before both are sent, as two
 *  tabs open on the same page would. */
async function ops(t: Tabs, trip: string): Promise<Op[]> {
  const r = await read(trip);
  const routeMsg = await proposal(trip, routeDiff(OSAKA, KYOTO_FIRST), r.seen);
  const datesMsg = await proposal(trip, { summary: "dates", days: [] }, r.seen);
  const swapDays = ["2026-11-26", "2026-11-27"].map((date) => {
    const d = r.days.get(date)!;
    const other = date === "2026-11-26" ? "Z" : "Y";
    return { date, city_id: "osaka-city", was_city: d.city, base: d.base, items: [stop(other)] };
  });
  return [
    { name: "add", run: (c) => add(c, trip, r, "2026-11-24", "osaka-city", "Added"), added: ["Added"] },
    { name: "edit", run: (c) => pin(c, trip, r, "2026-11-26", "Y") },
    { name: "accept route", run: (c) => acceptRoute(c, trip, routeMsg, KYOTO_FIRST) },
    { name: "accept dates", run: (c) => acceptDates(c, trip, datesMsg, OSAKA, r, "2026-11-21", "2026-11-26") },
    { name: "move", run: (c) => moveTrip(c, trip, OSAKA, r, "2026-11-25", "2026-11-30") },
    { name: "swap", run: (c) => c.query("select swap_day_plans($1, $2::jsonb, $3::jsonb) as r", [trip, JSON.stringify(swapDays), JSON.stringify(r.route)]).then((x) => x.rows[0].r) },
    { name: "renew share", run: (c) => c.query("select renew_trip_share($1, null, false) as r", [trip]).then(() => "applied") },
  ];
}

describe(`unforced: two writes sent together, in no set order (${PAIR_RUNS} runs a pair)`, () => {
  it("never deadlocks, never says applied and loses it, never leaves a stop outside the trip or under the wrong city", async () => {
    const t = await traveller();
    const first = await newTrip(t, OSAKA);
    await savedDay(first, "2026-11-26", "osaka-city", "Y");
    await savedDay(first, "2026-11-27", "osaka-city", "Z");
    const names = (await ops(t, first)).map((o) => o.name);
    await admin.query("delete from trips where id = $1", [first]);
    const pairs: [number, number][] = [];
    for (let i = 0; i < names.length; i++) for (let j = i; j < names.length; j++) pairs.push([i, j]);
    const problems: string[] = [];
    // What each pair did, printed so a run shows the orders really mixed.
    const mix = new Map<string, Map<string, number>>();
    for (const [i, j] of pairs) {
      for (let run = 1; run <= PAIR_RUNS; run++) {
        const trip = await newTrip(t, OSAKA);
        await savedDay(trip, "2026-11-26", "osaka-city", "Y");
        await savedDay(trip, "2026-11-27", "osaka-city", "Z");
        const list = await ops(t, trip);
        const [x, y] = [list[i], list[j]];
        const results = await Promise.all([x.run(t.a).catch((e: Error & { code?: string }) => e), y.run(t.b).catch((e: Error & { code?: string }) => e)]);
        const label = `${x.name} + ${y.name}, run ${run}`;
        const what = results.map((res) => (res instanceof Error ? res.message.replace(/ - .*/, "") : res)).join(" | ");
        const counts = mix.get(`${x.name} + ${y.name}`) ?? new Map<string, number>();
        counts.set(what, (counts.get(what) ?? 0) + 1);
        mix.set(`${x.name} + ${y.name}`, counts);
        for (const res of results) {
          if (res instanceof Error) {
            if ((res as { code?: string }).code === "40P01") problems.push(`${label}: deadlock`);
            else if (!ALLOWED_ERRORS.test(res.message)) problems.push(`${label}: ${res.message}`);
          } else if (!["applied", "stale_day"].includes(res)) problems.push(`${label}: returned ${res}`);
        }
        const stops = await savedStops(trip);
        const dates = await tripDates(trip);
        for (const s of stops) {
          if (s.date < dates.s || s.date > dates.e) problems.push(`${label}: ${s.name} on ${s.date}, outside ${dates.s}..${dates.e}`);
          if (s.city !== (await ownerOf(trip, s.date))) problems.push(`${label}: ${s.name} on ${s.date} filed under ${s.city}`);
        }
        for (const [k, op] of [x, y].entries()) {
          if (results[k] === "applied") for (const name of op.added ?? []) if (!stops.some((s) => s.name === name)) problems.push(`${label}: ${op.name} said applied, ${name} is gone`);
        }
        for (const name of ["Y", "Z"]) if (!stops.some((s) => s.name === name)) problems.push(`${label}: ${name} is gone`);
        // A traveller keeps at most 100 trips (0029).
        await admin.query("delete from trips where id = $1", [trip]);
      }
    }
    console.log([...mix].map(([pair, counts]) => `${pair}: ${[...counts].map(([w, n]) => `${w} ×${n}`).join("; ")}`).join("\n"));
    expect(problems).toEqual([]);
  }, 600_000);
});

describe("a child row locked first, then a function that wants the trip", () => {
  it("Postgres finishes both or fails exactly one as a deadlock, and nothing is half-written (as before 0054)", async () => {
    const t = await traveller();
    const outcomes = new Map<string, number>();
    for (let run = 1; run <= 5; run++) {
      const trip = await newTrip(t, OSAKA);
      await savedDay(trip, "2026-11-26", "osaka-city", "Y");
      const r = await read(trip);
      // Tab A holds 26 Nov's row (a direct API write, which the app never
      // makes); tab B's date change takes the trip, then waits for that row;
      // tab A then asks for the trip.
      await t.a.query("begin");
      await t.a.query("update itinerary_days set city_id = city_id where trip_id = $1 and date = '2026-11-26'", [trip]);
      const moving = moveTrip(t.b, trip, OSAKA, r, "2026-11-21", "2026-11-26").catch((e: Error & { code?: string }) => e);
      const pidB = t.pidOf.get(t.b)!;
      for (let i = 0; i < 500; i++) {
        const w = (await admin.query("select wait_event_type from pg_stat_activity where pid = $1", [pidB])).rows[0];
        if (w?.wait_event_type === "Lock") break;
        await new Promise((res) => setTimeout(res, 5));
      }
      const editing = add(t.a, trip, r, "2026-11-24", "osaka-city", "A's").then(
        async (v) => { await t.a.query("commit"); return v; },
        async (e: Error & { code?: string }) => { await t.a.query("rollback"); return e; },
      );
      const [m, e] = await Promise.all([moving, editing]);
      const codes = [m, e].map((x) => (x instanceof Error ? (x as { code?: string }).code ?? x.message : x));
      const deadlocks = codes.filter((c) => c === "40P01").length;
      expect(deadlocks).toBeLessThanOrEqual(1);
      outcomes.set(codes.join(" / "), (outcomes.get(codes.join(" / ")) ?? 0) + 1);
      // Whatever happened, the trip is one whole state: moved with its day, or not moved.
      const dates = await tripDates(trip);
      const ys = (await savedStops(trip)).filter((s) => s.name === "Y").map((s) => s.date);
      expect(ys).toEqual([dates.s === START ? "2026-11-26" : "2026-11-24"]);
    }
    expect([...outcomes.keys()].length).toBeGreaterThan(0);
  }, 120_000);
});

// ----------------------------------------------------- old code, new db

describe("code from before 0054 works the same on the new database", () => {
  it("every old signature, called as today's store calls it, still saves on a quiet trip", async () => {
    const t = await traveller();
    const trip = await newTrip(t, OSAKA);
    const c = t.a;
    expect((await c.query("select replace_day_items_checked($1, '2026-11-24', 'osaka-city', $2::jsonb, '[]'::jsonb) as r", [trip, JSON.stringify([stop("Five")])])).rows[0].r).toBe("applied");
    expect((await c.query("select replace_day_items_checked($1, '2026-11-25', 'osaka-city', $2::jsonb, '[]'::jsonb, '') as r", [trip, JSON.stringify([stop("Six")])])).rows[0].r).toBe("applied");
    expect((await c.query("select replace_day_items($1, '2026-11-26', 'osaka-city', $2::jsonb) as r", [trip, JSON.stringify([stop("Four")])])).rows[0].r).toBeTruthy();
    const r = await read(trip);
    const swap = ["2026-11-24", "2026-11-25"].map((date, i) => ({ date, city_id: "osaka-city", was_city: "osaka-city", base: r.days.get(date)!.base, items: [stop(i ? "Five" : "Six")] }));
    expect((await c.query("select swap_day_plans($1, $2::jsonb, $3::jsonb) as r", [trip, JSON.stringify(swap), JSON.stringify(r.route)])).rows[0].r).toBe("applied");
    const m1 = await proposal(trip, routeDiff(OSAKA, OSAKA), null);
    expect((await c.query("select apply_proposal($1, $2, $3::jsonb, '[]'::jsonb, $4, $5) as r", [trip, m1, JSON.stringify(routeRows(OSAKA)), START, END])).rows[0].r).toBe("applied");
    const ch = dateChange(OSAKA, await read(trip), "2026-11-22", "2026-11-27");
    await c.query("select update_trip_dates($1, $2::jsonb, $3, $4::jsonb, '{}'::uuid[], $5::jsonb)", [trip, JSON.stringify(ch.patch), ch.shift, JSON.stringify(ch.cities), JSON.stringify({ start_date: START, end_date: END })]);
    const m2 = await proposal(trip, { summary: "dates", days: [] }, null);
    const back = dateChange(OSAKA, await read(trip), START, END);
    expect((await c.query("select apply_proposal_with_dates($1, $2, '2026-11-22', '2026-11-27', $3::jsonb, $4, $5::jsonb, '{}'::uuid[], null, '[]'::jsonb) as r", [trip, m2, JSON.stringify(back.patch), back.shift, JSON.stringify(back.cities)])).rows[0].r).toBe("applied");
    expect(await tripDates(trip)).toEqual({ s: START, e: END });
    expect((await savedStops(trip)).map((s) => s.name).sort()).toEqual(["Five", "Four", "Six"]);
  });

  it("every old signature is still there beside the new ones", async () => {
    const { rows } = await admin.query(
      `select p.oid::regprocedure::text as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname in ('apply_proposal', 'apply_proposal_with_dates', 'update_trip_dates', 'replace_day_items_checked', 'replace_day_items', 'swap_day_plans', 'replace_trip_route', 'day_base')
        order by 1`,
    );
    const sigs = rows.map((r: { sig: string }) => r.sig);
    expect(sigs).toEqual([
      "apply_proposal(uuid,uuid,jsonb,jsonb,date,date)",
      "apply_proposal_with_dates(uuid,uuid,date,date,jsonb,integer,jsonb,uuid[],jsonb,jsonb)",
      "day_base(uuid,date)",
      "replace_day_items(uuid,date,text,jsonb)",
      "replace_day_items_checked(uuid,date,text,jsonb,jsonb)",
      "replace_day_items_checked(uuid,date,text,jsonb,jsonb,text)",
      "replace_day_items_checked(uuid,date,text,jsonb,jsonb,text,jsonb)",
      "replace_trip_route(uuid,jsonb)",
      "swap_day_plans(uuid,jsonb,jsonb)",
      "update_trip_dates(uuid,jsonb,integer,jsonb,uuid[],jsonb)",
      "update_trip_dates(uuid,jsonb,integer,jsonb,uuid[],jsonb,jsonb)",
    ]);
  });
});

// ------------------------------------------------------- the fingerprint

describe("the fingerprint (itinerary_seen, trip_seen)", () => {
  it("moves on the dates, the route and the stops of a planned day, and on nothing else", async () => {
    const t = await traveller();
    const trip = await newTrip(t, OSAKA);
    await savedDay(trip, "2026-11-24", "osaka-city", "A");
    await admin.query("insert into itinerary_days (trip_id, date, city_id) values ($1, '2026-11-27', 'osaka-city')", [trip]);
    const seen = async () => (await admin.query("select itinerary_seen($1) as s", [trip])).rows[0].s;
    const moves: [string, string][] = [
      ["a date", "update trips set end_date = '2026-11-29' where id = $1"],
      ["a city's nights", "update trip_cities set nights = 6 where trip_id = $1"],
      ["a city's budget", "update trip_cities set budget_band = 'mid' where trip_id = $1"],
      ["a stop's start", "update itinerary_items set start_time = '11:00' where day_id in (select id from itinerary_days where trip_id = $1 and date = '2026-11-24')"],
      ["a stop's pin", "update itinerary_items set locked = true where day_id in (select id from itinerary_days where trip_id = $1 and date = '2026-11-24')"],
      ["a planned day's city", "update itinerary_days set city_id = 'kyoto-city' where trip_id = $1 and date = '2026-11-24'"],
    ];
    const stays: [string, string][] = [
      ["the title", "update trips set title = 'Kansai' where id = $1"],
      ["the party size", "update trips set party_size = 3 where id = $1"],
      ["a ride pick", "update trips set ride_picks = '{}' where id = $1"],
      ["a stop's reason", "update itinerary_items set reason = 'why' where day_id in (select id from itinerary_days where trip_id = $1)"],
      ["a city's reason", "update trip_cities set reason = 'why' where trip_id = $1"],
      ["an empty day's city", "update itinerary_days set city_id = 'kyoto-city' where trip_id = $1 and date = '2026-11-27'"],
      ["the route's arrive date alone", "update trip_cities set arrive_date = arrive_date + 1 where trip_id = $1"],
    ];
    for (const [what, sql] of moves) {
      const before = await seen();
      await admin.query(sql, [trip]);
      expect(await seen(), what).not.toEqual(before);
    }
    for (const [what, sql] of stays) {
      const before = await seen();
      await admin.query(sql, [trip]);
      expect(await seen(), what).toEqual(before);
    }
    // A stop removed and put back exactly as it was: equal again.
    const before = await seen();
    const items = (await admin.query("select jsonb_agg(jsonb_build_object('place_id', '', 'custom_name', custom_name, 'sort_order', sort_order, 'start_time', start_time::text, 'duration_min', duration_min::text, 'locked', locked, 'reason', coalesce(reason, ''), 'reason_terms', reason_terms, 'arrive_mode', '', 'arrive_minutes', '', 'arrive_detail', '')) as j from itinerary_items i join itinerary_days d on d.id = i.day_id where d.trip_id = $1 and d.date = '2026-11-24'", [trip])).rows[0].j;
    const city = (await admin.query("select city_id from itinerary_days where trip_id = $1 and date = '2026-11-24'", [trip])).rows[0].city_id;
    await admin.query("select replace_day_items($1, '2026-11-24', $2, '[]'::jsonb)", [trip, city]);
    expect(await seen()).not.toEqual(before);
    await admin.query("select replace_day_items($1, '2026-11-24', $2, $3::jsonb)", [trip, city, JSON.stringify(items)]);
    expect(await seen()).toEqual(before);
  });

  it("its days part is day_base, day by day, for the days with stops", async () => {
    const t = await traveller();
    const trip = await newTrip(t, OSAKA);
    await savedDay(trip, "2026-11-24", "osaka-city", "A");
    await admin.query("select replace_day_items($1, '2026-11-26', 'osaka-city', $2::jsonb)", [trip, JSON.stringify([{ ...stop("B"), sort_order: 0 }, { ...stop("C"), sort_order: 1, start_time: "" }])]);
    await admin.query("insert into itinerary_days (trip_id, date, city_id) values ($1, '2026-11-27', 'osaka-city')", [trip]);
    const { rows } = await admin.query(
      `select itinerary_seen($1)->>'days' as fp,
              encode(sha256(convert_to(coalesce((
                select jsonb_agg(jsonb_build_object('date', d.date, 'city_id', d.city_id, 'base', day_base($1, d.date)) order by d.date)
                  from itinerary_days d where d.trip_id = $1 and exists (select 1 from itinerary_items i where i.day_id = d.id)), '[]'::jsonb)::text, 'UTF8')), 'hex') as by_day`,
      [trip],
    );
    expect(rows[0].fp).toBe(rows[0].by_day);
  });

  it("trip_route is swapRouteOf; trip_seen is itinerary_seen as a column of the row", async () => {
    const t = await traveller();
    const trip = await newTrip(t, KYOTO_FIRST);
    const r = await read(trip);
    expect((await admin.query("select trip_route($1) as r", [trip])).rows[0].r).toEqual(JSON.parse(JSON.stringify(r.route)));
    expect((await t.a.query("select trip_seen(t) as s from trips t where t.id = $1", [trip])).rows[0].s).toEqual(r.seen);
  });

  it("route_orphans returns exactly the days with stops that apply_proposal then deletes", async () => {
    const t = await traveller();
    const routes: Route[] = [KYOTO_FIRST, OSAKA, [{ cityId: "osaka-city", nights: 2 }, { cityId: "kyoto-city", nights: 3 }], [{ cityId: "kyoto-city", nights: 5 }], [{ cityId: "kyoto-city", nights: 3 }]];
    for (const after of routes) {
      const trip = await newTrip(t, OSAKA);
      for (const date of ["2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27", "2026-11-28"]) await savedDay(trip, date, "osaka-city", date);
      const rows = routeRows(after);
      const orphans = (await admin.query("select d::text as d from route_orphans($1, $2::jsonb, 0) as d order by 1", [trip, JSON.stringify(rows)])).rows.map((x: { d: string }) => x.d);
      const message = await proposal(trip, routeDiff(OSAKA, after), null);
      await admin.query("begin");
      await admin.query("select apply_proposal($1, $2, $3::jsonb, '[]'::jsonb, $4, $5)", [trip, message, JSON.stringify(rows), START, END]);
      const left = (await admin.query("select date::text as d from itinerary_days where trip_id = $1", [trip])).rows.map((x: { d: string }) => x.d);
      await admin.query("rollback");
      const gone = ["2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27", "2026-11-28"].filter((d) => !left.includes(d));
      expect(orphans, JSON.stringify(after)).toEqual(gone);
    }
  });

  it("is nothing for another traveller, and anon may not run any of the new functions", async () => {
    const t = await traveller();
    const other = await traveller();
    const trip = await newTrip(t, OSAKA);
    expect((await other.a.query("select itinerary_seen($1) as s", [trip])).rows[0].s).toBeNull();
    const { rows } = await admin.query(
      `select p.oid::regprocedure::text as sig, has_function_privilege('anon', p.oid, 'execute') as anon,
              has_function_privilege('authenticated', p.oid, 'execute') as signed_in
         from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname in ('itinerary_seen', 'trip_seen', 'trip_route', 'route_orphans', 'proposal_route_current', 'accept_proposal', 'accept_proposal_with_dates')
           or (n.nspname = 'public' and p.oid::regprocedure::text in ('replace_day_items_checked(uuid,date,text,jsonb,jsonb,text,jsonb)', 'update_trip_dates(uuid,jsonb,integer,jsonb,uuid[],jsonb,jsonb)'))`,
    );
    expect(rows).toHaveLength(9);
    for (const r of rows) expect([r.sig, r.anon, r.signed_in]).toEqual([r.sig, false, true]);
  });

  it("the shared sheet's data is unchanged: no fingerprint in it", async () => {
    const t = await traveller();
    const trip = await newTrip(t, OSAKA);
    await savedDay(trip, "2026-11-24", "osaka-city", "A");
    const token = (await t.a.query("select renew_trip_share($1, null, false) as tk", [trip])).rows[0].tk;
    const shared = (await admin.query("select shared_trip($1) as s", [token])).rows[0].s;
    expect(Object.keys(shared).sort()).toEqual(["bookings", "cities", "days", "pace", "places", "stations", "trip"]);
    expect(Object.keys(shared.trip).sort()).toEqual(["end_date", "id", "party_size", "start_date", "status", "title"]);
  });
});

// ------------------------------------------------------------------ cost

describe("what the fingerprint costs", () => {
  const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
  async function timed(c: Client, sql: string, args: unknown[], times = 5) {
    const ms: number[] = [];
    for (let i = 0; i < times; i++) {
      const at = performance.now();
      await c.query(sql, args);
      ms.push(performance.now() - at);
    }
    return median(ms);
  }
  // The page view's state read selects trip_seen with the trip row.
  const PAGE_READ = "select t.id, t.title, t.start_date, t.end_date, t.party_size, t.status, t.ride_picks, trip_seen(t) from trips t where t.id = $1";

  it("on a trip at the row caps (400 days, 60 stops each) stays under 750 ms a fingerprint, on the page view and on each write", async () => {
    const t = await traveller();
    const trip = await newTrip(t, OSAKA);
    await admin.query(
      `insert into itinerary_days (trip_id, date, city_id) select $1, date '2026-03-01' + g, 'osaka-city' from generate_series(0, 399) g`,
      [trip],
    );
    await admin.query(
      `insert into itinerary_items (day_id, custom_name, sort_order, start_time, duration_min)
       select d.id, 'Stop ' || s, s, time '08:00' + (s || ' minutes')::interval, 10 from itinerary_days d cross join generate_series(0, 59) s where d.trip_id = $1`,
      [trip],
    );
    expect((await admin.query("select count(*)::int as n from itinerary_items i join itinerary_days d on d.id = i.day_id where d.trip_id = $1", [trip])).rows[0].n).toBe(24_000);
    const page = await timed(t.a, PAGE_READ, [trip]);
    const r = await read(trip, t.a);
    await t.a.query("begin");
    const move = await timed(t.a, "select update_trip_dates($1, $2::jsonb, 0, null, '{}'::uuid[], $3::jsonb, $4::jsonb)", [trip, JSON.stringify({ title: "x" }), JSON.stringify({ start_date: START, end_date: END }), JSON.stringify(r.seen)], 3);
    await t.a.query("rollback");
    const message = await proposal(trip, { summary: "nothing", days: [] }, r.seen);
    await t.a.query("begin");
    const accept = await timed(t.a, "select accept_proposal($1, $2, null, '[]'::jsonb, null, null)", [trip, message], 1);
    await t.a.query("rollback");
    console.log(`fingerprint at the caps: page read ${page.toFixed(1)} ms, date change ${move.toFixed(1)} ms, accept ${accept.toFixed(1)} ms`);
    // One fingerprint for the page read and the Accept; two for the date
    // change, which checks the one it was sent and returns the one it
    // leaves (0054). A CI runner takes about three times a laptop's.
    expect(page).toBeLessThan(750);
    expect(accept).toBeLessThan(750);
    expect(move).toBeLessThan(2 * 750);
  }, 120_000);

  it("on a realistic trip (15 days, 10 stops each) the page view reads it in a few ms", async () => {
    const t = await traveller();
    const trip = await newTrip(t, OSAKA);
    await admin.query(`insert into itinerary_days (trip_id, date, city_id) select $1, date '2026-11-23' + g, 'osaka-city' from generate_series(0, 14) g`, [trip]);
    await admin.query(
      `insert into itinerary_items (day_id, custom_name, sort_order, start_time, duration_min)
       select d.id, 'Stop ' || s, s, time '09:00' + (s * 40 || ' minutes')::interval, 30 from itinerary_days d cross join generate_series(0, 9) s where d.trip_id = $1`,
      [trip],
    );
    const withSeen = await timed(t.a, PAGE_READ, [trip], 9);
    const without = await timed(t.a, "select t.id, t.title, t.start_date, t.end_date, t.party_size, t.status, t.ride_picks from trips t where t.id = $1", [trip], 9);
    console.log(`fingerprint on a realistic trip: page read ${withSeen.toFixed(2)} ms (without it ${without.toFixed(2)} ms)`);
    expect(withSeen).toBeLessThan(50);
  });
});

// Release order (0054): the store names trip_seen in its trip read and
// proposal_seen in its insert; a database without them fails every page
// (it falls back, but only for a database without 0054 at all). The bench
// checks both exist once the repo's migrations have run.
describe("what the store names exists after the migrations", () => {
  it("trip_seen is a computed column of trips, and chat_messages has proposal_seen", async () => {
    const src = readFileSync(path.resolve(__dirname, "../../src/lib/bento-man/store.supabase.ts"), "utf8");
    expect(src).toMatch(/\$\{TRIP_COLUMNS\}, trip_seen`/);
    expect(src).toMatch(/proposal_seen: this\.firstSeen/);
    const computed = await admin.query(
      `select has_function_privilege('authenticated', p.oid, 'execute') as runs from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname = 'trip_seen' and p.pronargs = 1 and p.proargtypes[0] = 'public.trips'::regtype`,
    );
    expect(computed.rows).toEqual([{ runs: true }]);
    const column = await admin.query("select 1 from information_schema.columns where table_schema = 'public' and table_name = 'chat_messages' and column_name = 'proposal_seen'");
    expect(column.rows).toHaveLength(1);
  });
});
