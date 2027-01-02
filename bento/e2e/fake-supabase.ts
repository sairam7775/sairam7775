import { createHmac } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { SHARE_TOKEN } from "./fixture";

/** A stand-in for Supabase, for the browser journey (journey.ts): just
 *  enough of Auth (password sign-in, the session check, sign-out) and of
 *  PostgREST (reads with eq / in / is / range filters, single rows, counts)
 *  to draw the pages a traveller sees, from rows held in memory. It never
 *  checks a policy, so it says nothing about RLS; it holds no secret and
 *  only listens on this computer.
 *
 *  A read naming a column (in `select` or a filter) that the table's rows
 *  don't have is refused, as PostgREST refuses an unknown column, and
 *  recorded, so the journey fails on it. Embedded tables are rows nested in
 *  the fixture, checked the same way. A table with no rows can't be checked.
 *
 *  Writes are answered and recorded but change nothing, except what the
 *  journey needs to remember: confirm_adult, accept_proposal and
 *  update_trip_dates (below), a row upserted into gap_dismissals, a booking
 *  inserted, and a chat message or trip updated. A table it holds
 *  no rows for answers an empty list, and is recorded too, so the journey
 *  can print what a page asked for that the fixture doesn't have. */

export type Row = Record<string, unknown>;

export type FakeUser = { id: string; email: string; password: string };

export type FakeData = { user: FakeUser; tables: Record<string, Row[]> };

export type FakeSupabase = {
  url: string;
  /** Requests the fixture had no answer for, as "METHOD path". */
  unanswered: Set<string>;
  /** Writes it was asked for, as "METHOD path". */
  writes: string[];
  /** Reads refused for naming a column the fixture's rows don't have. */
  refused: string[];
  close(): Promise<void>;
};

const NOT_A_SECRET = "browser-journey-only";
const RESERVED = new Set(["select", "order", "limit", "offset", "on_conflict", "columns"]);

function base64url(value: string | Buffer): string {
  return Buffer.from(value).toString("base64url");
}

/** A JWT the client can read (it decodes the claims), signed with a key
 *  that means nothing outside this file. */
function accessToken(user: FakeUser, nowSec: number): string {
  const head = base64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = base64url(JSON.stringify({
    sub: user.id,
    aud: "authenticated",
    role: "authenticated",
    email: user.email,
    iat: nowSec,
    exp: nowSec + 3600,
    aal: "aal1",
    amr: [{ method: "password", timestamp: nowSec }],
    session_id: "00000000-0000-4000-8000-00000000a11d",
  }));
  const sig = createHmac("sha256", NOT_A_SECRET).update(`${head}.${body}`).digest("base64url");
  return `${head}.${body}.${sig}`;
}

function authUser(user: FakeUser) {
  return {
    id: user.id,
    aud: "authenticated",
    role: "authenticated",
    email: user.email,
    email_confirmed_at: "2026-01-01T00:00:00Z",
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: {},
    identities: [{ id: user.id, user_id: user.id, provider: "email", identity_data: { sub: user.id, email: user.email } }],
    factors: [],
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  };
}

function session(user: FakeUser) {
  const now = Math.floor(Date.now() / 1000);
  return {
    access_token: accessToken(user, now),
    token_type: "bearer",
    expires_in: 3600,
    expires_at: now + 3600,
    refresh_token: "journey-refresh-token",
    user: authUser(user),
  };
}

function send(res: ServerResponse, status: number, body?: unknown, headers: Record<string, string> = {}) {
  const text = body === undefined ? "" : JSON.stringify(body);
  res.writeHead(status, { "content-type": "application/json", ...headers });
  res.end(text);
}

async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}

function compare(a: unknown, b: string): number {
  const x = Number(a);
  const y = Number(b);
  if (a !== null && a !== "" && b !== "" && Number.isFinite(x) && Number.isFinite(y)) return x - y;
  return String(a).localeCompare(b);
}

/** One PostgREST filter, such as `eq.kyoto` or `in.(a,b)`. Null when this
 *  fake doesn't know the operator. */
function filterOf(raw: string): ((value: unknown) => boolean) | null {
  const dot = raw.indexOf(".");
  if (dot < 0) return null;
  const op = raw.slice(0, dot);
  const arg = raw.slice(dot + 1);
  switch (op) {
    case "eq": return (v) => String(v) === arg;
    case "neq": return (v) => String(v) !== arg;
    case "gt": return (v) => v != null && compare(v, arg) > 0;
    case "gte": return (v) => v != null && compare(v, arg) >= 0;
    case "lt": return (v) => v != null && compare(v, arg) < 0;
    case "lte": return (v) => v != null && compare(v, arg) <= 0;
    case "is": return arg === "null" ? (v) => v == null : arg === "true" ? (v) => v === true : arg === "false" ? (v) => v === false : null;
    case "in": {
      const list = arg.replace(/^\(|\)$/g, "").split(",").map((s) => s.replace(/^"|"$/g, ""));
      return (v) => list.includes(String(v));
    }
    default: return null;
  }
}

function orderRows(rows: Row[], order: string | null): Row[] {
  if (!order) return rows;
  const keys = order.split(",").map((part) => {
    const [column, ...flags] = part.split(".");
    return { column, desc: flags.includes("desc"), nullsFirst: flags.includes("nullsfirst") };
  });
  return [...rows].sort((a, b) => {
    for (const { column, desc, nullsFirst } of keys) {
      const x = a[column];
      const y = b[column];
      if (x == null && y == null) continue;
      if (x == null) return nullsFirst ? -1 : 1;
      if (y == null) return nullsFirst ? 1 : -1;
      const c = compare(x, String(y));
      if (c !== 0) return desc ? -c : c;
    }
    return 0;
  });
}

/** The top-level items of a PostgREST select, an embed's parentheses kept whole. */
function selectItems(select: string): string[] {
  const items: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i <= select.length; i++) {
    const ch = select[i];
    if (ch === "(") depth++;
    else if (ch === ")") depth--;
    else if ((ch === "," && depth === 0) || i === select.length) {
      const item = select.slice(start, i).trim();
      if (item) items.push(item);
      start = i + 1;
    }
  }
  return items;
}

/** The columns a select names that `rows` don't have, as table.column.
 *  An embed (`cities(name)`, `cities!inner(name)`) must be a key holding
 *  nested rows, whose own columns are checked in turn. */
export function missingColumns(select: string, rows: Row[], where: string): string[] {
  if (!rows.length) return [];
  return selectItems(select).flatMap((item) => {
    if (item === "*") return [];
    const m = item.match(/^(?:[a-z_][a-z_0-9]*:)?([a-z_][a-z_0-9]*)(?:![a-z_]+)?(?:\(([\s\S]*)\))?(?:::[a-z]+)?$/);
    if (!m) return [`${where}: "${item}"`];
    const [, name, nested] = m;
    if (!rows.every((r) => name in r)) return [`${where}.${name}`];
    if (nested === undefined) return [];
    const inner = rows.flatMap((r) => (r[name] == null ? [] : Array.isArray(r[name]) ? (r[name] as Row[]) : [r[name] as Row]));
    return missingColumns(nested, inner, `${where}.${name}`);
  });
}

function handleRead(data: FakeData, table: string, url: URL, req: IncomingMessage, res: ServerResponse, unanswered: Set<string>, refused: string[]) {
  const held = data.tables[table];
  if (!held) unanswered.add(`GET /rest/v1/${table}`);
  let rows = held ?? [];
  const missing = [
    ...missingColumns(url.searchParams.get("select") ?? "*", rows, table),
    ...[...url.searchParams.keys()].filter((k) => !RESERVED.has(k) && !k.includes(".") && rows.length && !rows.every((r) => k in r)).map((k) => `${table}.${k}`),
  ];
  if (missing.length) {
    refused.push(...missing);
    send(res, 400, { code: "42703", details: null, hint: null, message: `column ${missing[0]} does not exist` });
    return;
  }
  for (const [key, value] of url.searchParams) {
    if (RESERVED.has(key)) continue;
    const test = key.includes(".") ? null : filterOf(value);
    if (!test) {
      unanswered.add(`GET /rest/v1/${table} filter ${key}=${value}`);
      continue;
    }
    rows = rows.filter((r) => test(r[key]));
  }
  rows = orderRows(rows, url.searchParams.get("order"));
  const total = rows.length;
  const offset = Number(url.searchParams.get("offset") ?? 0);
  const limit = url.searchParams.get("limit");
  rows = rows.slice(offset, limit == null ? undefined : offset + Number(limit));

  const headers: Record<string, string> = {};
  if (/count=exact/.test(String(req.headers.prefer ?? ""))) {
    headers["content-range"] = rows.length ? `${offset}-${offset + rows.length - 1}/${total}` : `*/${total}`;
  }
  if (String(req.headers.accept ?? "").includes("application/vnd.pgrst.object+json")) {
    if (rows.length !== 1) {
      send(res, 406, { code: "PGRST116", details: `The result contains ${rows.length} rows`, hint: null, message: "JSON object requested, multiple (or no) rows returned" });
      return;
    }
    send(res, 200, rows[0], headers);
    return;
  }
  if (req.method === "HEAD") {
    res.writeHead(200, { "content-type": "application/json", ...headers });
    res.end();
    return;
  }
  send(res, 200, rows, headers);
}

const RPCS: Record<string, (data: FakeData, body: Record<string, unknown>) => unknown> = {
  // The sign-in limiter (lib/guards/auth-limit.ts): always let through.
  take_auth_token: () => [{ allowed: true }],
  // "I'm 18 or older" (0057): the one write this fake keeps, so the pages
  // after it see the answer, as the database's own function does: set once,
  // to the time it was asked.
  // A shared trip (0020): the fixture's trip, its title and dates, as
  // shared_trip() sends a plan with no stops yet. Enough for the page to draw.
  // Any other token is no share, as the real function answers: null (what
  // /api/health asks for).
  shared_trip: (data, body) => {
    if (body.p_token !== SHARE_TOKEN) return null;
    const trip = data.tables.trips?.[0];
    if (!trip) return null;
    return {
      trip: { id: trip.id, title: trip.title, start_date: trip.start_date, end_date: trip.end_date, party_size: trip.party_size, status: trip.status },
      pace: "standard", cities: [], days: [], places: [], stations: [], bookings: [],
    };
  },
  // Accepting a route proposal (0054), as far as the journey's first route
  // needs: the message turns accepted and the route's cities are the trip's.
  // No stale-day or fingerprint checks: those are the race bench's.
  accept_proposal: (data, body) => {
    const msg = data.tables.chat_messages?.find((m) => m.id === body.p_message && m.trip_id === body.p_trip && m.diff_status === "proposed");
    if (!msg) throw new Error("no proposal waiting with that id");
    if (Array.isArray(body.p_days) && body.p_days.length) throw new Error("the fake accepts routes only");
    msg.diff_status = "accepted";
    msg.resolved_at = new Date().toISOString();
    const route = (body.p_route ?? []) as Row[];
    const orNull = (v: unknown) => (v === "" || v == null ? null : v);
    data.tables.trip_cities = [
      ...(data.tables.trip_cities ?? []).filter((c) => c.trip_id !== body.p_trip),
      ...route.map((c, i) => {
        const city = data.tables.cities?.find((x) => x.id === c.city_id);
        return {
          id: `00000000-0000-4000-8000-0000000c27${String(i).padStart(2, "0")}`, trip_id: body.p_trip, city_id: c.city_id, nights: c.nights,
          sort_order: c.sort_order, budget_band: orNull(c.budget_band), reason: orNull(c.reason), arrive_date: orNull(c.arrive_date),
          depart_date: orNull(c.depart_date), cities: { name: city?.name ?? c.city_id, coverage_tier: city?.coverage_tier ?? "stub" },
        };
      }),
    ];
    return "applied";
  },
  // A date change (0054), as far as a trip with no planned days needs: the
  // trip's dates, its route laid on them, and the proposals it closes. No
  // fingerprint or stale-day checks: those are the race bench's.
  update_trip_dates: (data, body) => {
    const trip = data.tables.trips?.find((t) => t.id === body.p_trip);
    if (!trip) throw new Error("no such trip");
    if (data.tables.itinerary_days?.some((d) => d.trip_id === body.p_trip)) throw new Error("the fake moves dates only for a trip with no days");
    Object.assign(trip, body.p_patch as Row);
    trip.trip_seen = { ...(trip.trip_seen as Row), start: trip.start_date, end: trip.end_date };
    const route = (data.tables.trip_cities ?? []).filter((c) => c.trip_id === body.p_trip).sort((a, b) => Number(a.sort_order) - Number(b.sort_order));
    ((body.p_cities ?? []) as Row[]).forEach((c, i) => {
      if (route[i]?.city_id === c.city_id) Object.assign(route[i], { arrive_date: c.arrive_date || null, depart_date: c.depart_date || null });
    });
    for (const m of data.tables.chat_messages ?? []) if (((body.p_reject ?? []) as string[]).includes(String(m.id))) m.diff_status = "rejected";
    return trip.trip_seen;
  },
  confirm_adult: (data) => {
    const row = data.tables.user_preferences?.find((r) => r.user_id === data.user.id);
    if (!row) throw new Error("the fixture has no user_preferences row for the traveller");
    row.adult_confirmed_at ??= new Date().toISOString();
    return row.adult_confirmed_at;
  },
};

export async function startFakeSupabase(data: FakeData, port = 0): Promise<FakeSupabase> {
  const unanswered = new Set<string>();
  const writes: string[] = [];
  const refused: string[] = [];
  let bookingsMade = 0;

  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://127.0.0.1");
      const path = url.pathname;
      const method = req.method ?? "GET";

      if (path === "/auth/v1/token" && method === "POST") {
        const body = JSON.parse((await readBody(req)) || "{}") as { email?: string; password?: string; refresh_token?: string };
        const grant = url.searchParams.get("grant_type");
        const ok = grant === "password"
          ? body.email?.toLowerCase() === data.user.email && body.password === data.user.password
          : grant === "refresh_token" && body.refresh_token === "journey-refresh-token";
        if (!ok) return send(res, 400, { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" });
        return send(res, 200, session(data.user));
      }
      if (path === "/auth/v1/user" && method === "GET") {
        const token = String(req.headers.authorization ?? "").replace(/^Bearer /, "");
        const [, body] = token.split(".");
        const claims = body ? (JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as { sub?: string; exp?: number }) : {};
        if (claims.sub !== data.user.id || !claims.exp || claims.exp * 1000 < Date.now()) {
          return send(res, 403, { code: 403, error_code: "bad_jwt", msg: "invalid JWT" });
        }
        return send(res, 200, authUser(data.user));
      }
      if (path === "/auth/v1/logout") {
        res.writeHead(204);
        return res.end();
      }

      const rpc = path.match(/^\/rest\/v1\/rpc\/([a-z_]+)$/);
      if (rpc) {
        const raw = await readBody(req);
        const answer = RPCS[rpc[1]];
        if (!answer) {
          unanswered.add(`${method} ${path}`);
          return send(res, 404, { code: "PGRST202", details: null, hint: null, message: `Could not find the function public.${rpc[1]}` });
        }
        return send(res, 200, answer(data, raw ? (JSON.parse(raw) as Record<string, unknown>) : {}));
      }

      const table = path.match(/^\/rest\/v1\/([a-z_]+)$/);
      if (table && (method === "GET" || method === "HEAD")) return handleRead(data, table[1], url, req, res, unanswered, refused);
      if (table) {
        const raw = await readBody(req);
        writes.push(`${method} ${path}`);
        // A hidden card or a kept answer (gap_dismissals, upserted on
        // trip_id and gap_key), so the page after it sees it.
        if (table[1] === "gap_dismissals" && method === "POST" && raw) {
          const rows = ([] as Row[]).concat(JSON.parse(raw) as Row | Row[]);
          const kept = (data.tables.gap_dismissals ??= []);
          for (const r of rows) if (!kept.some((k) => k.trip_id === r.trip_id && k.gap_key === r.gap_key)) kept.push({ trip_id: r.trip_id, gap_key: r.gap_key, note: r.note ?? null });
        }
        // A new booking, with every column the fixture's bookings have, and a
        // chat message or trip updated (a proposal closed, a trip renamed).
        let made: Row[] = [];
        if (table[1] === "bookings" && method === "POST" && raw) {
          const columns = Object.keys(data.tables.bookings?.[0] ?? {});
          for (const r of ([] as Row[]).concat(JSON.parse(raw) as Row | Row[])) {
            const row: Row = { ...Object.fromEntries(columns.map((k) => [k, null])), ...r, id: `00000000-0000-4000-8000-0000000b${String(++bookingsMade).padStart(4, "0")}` };
            (data.tables.bookings ??= []).push(row);
            made.push({ id: row.id });
          }
        }
        if ((table[1] === "chat_messages" || table[1] === "trips") && method === "PATCH" && raw) {
          let rows = data.tables[table[1]] ?? [];
          for (const [key, value] of url.searchParams) {
            if (RESERVED.has(key)) continue;
            const test = filterOf(value);
            if (test) rows = rows.filter((r) => test(r[key]));
          }
          for (const r of rows) Object.assign(r, JSON.parse(raw) as Row);
          made = rows.map((r) => ({ id: r.id }));
        }
        if (made.length && /return=representation/.test(String(req.headers.prefer ?? ""))) return send(res, 201, made);
        const wantsRows = /return=representation/.test(String(req.headers.prefer ?? ""));
        return wantsRows ? send(res, 201, []) : (res.writeHead(204), res.end());
      }

      unanswered.add(`${method} ${path}`);
      send(res, 404, { message: "not in the fake" });
    } catch (e) {
      send(res, 500, { message: e instanceof Error ? e.message : String(e) });
    }
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });
  const { port: bound } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${bound}`,
    unanswered,
    writes,
    refused,
    close: () => new Promise<void>((resolve) => {
      server.closeAllConnections();
      server.close(() => resolve());
    }),
  };
}
