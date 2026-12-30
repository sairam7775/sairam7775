// Race bench harness: a throwaway real Postgres (embedded-postgres, the
// server binaries come as an npm package), every migration applied in
// order on top of a small stand-in for Supabase, and as many connections
// as a test asks for. Nothing here talks to the live database.
import EmbeddedPostgres from "embedded-postgres";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import net from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { Client } from "pg";

const HERE = path.dirname(new URL(import.meta.url).pathname);
export const MIGRATIONS_DIR = path.resolve(HERE, "../migrations");

export type Bench = {
  /** A new connection as the superuser that ran the migrations. */
  admin(): Promise<Client>;
  /** A new connection acting as a signed-in traveller, the way PostgREST
   *  runs a request: role authenticated, RLS on, auth.uid() = userId. */
  traveller(userId: string): Promise<Client>;
  /** The migrations applied, in order. */
  migrations: string[];
  /** A connection string for the superuser, for a server put in front of
   *  the bench (postgrest.test.ts). Local only, a throwaway password. */
  uri: string;
  stop(): Promise<void>;
};

export function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.once("error", reject);
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address() as net.AddressInfo;
      s.close(() => resolve(port));
    });
  });
}

export function migrationFiles(): string[] {
  return readdirSync(MIGRATIONS_DIR).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort();
}

/** `before`: apply only the migrations whose file name sorts before it, to
 *  stand for a database that hasn't had that migration yet. */
export async function startBench(opts: { before?: string } = {}): Promise<Bench> {
  const dir = mkdtempSync(path.join(tmpdir(), "bento-race-"));
  const port = await freePort();
  const password = "bench";
  const pg = new EmbeddedPostgres({
    databaseDir: dir,
    port,
    user: "postgres",
    password,
    persistent: false,
    autoRehydrateSymlinks: true,
    initdbFlags: ["--encoding=UTF8", "--locale=C"],
    onLog: () => {},
    onError: () => {},
  });
  const clients: Client[] = [];
  const connect = async () => {
    const c = new Client({ host: "127.0.0.1", port, user: "postgres", password, database: "postgres" });
    await c.connect();
    clients.push(c);
    return c;
  };
  const stop = async () => {
    await Promise.all(clients.map((c) => c.end().catch(() => {})));
    await pg.stop().catch(() => {});
    rmSync(dir, { recursive: true, force: true });
  };

  try {
    await pg.initialise();
    await pg.start();
    const setup = await connect();
    await setup.query(readFileSync(path.join(HERE, "supabase-stand-in.sql"), "utf8"));
    const migrations = migrationFiles().filter((f) => !opts.before || f < opts.before);
    for (const file of migrations) {
      try {
        await setup.query(readFileSync(path.join(MIGRATIONS_DIR, file), "utf8"));
      } catch (e) {
        throw new Error(`${file} failed on the bench: ${(e as Error).message}`);
      }
    }
    return {
      migrations,
      uri: `postgres://postgres:${password}@127.0.0.1:${port}/postgres`,
      admin: connect,
      async traveller(userId: string) {
        const c = await connect();
        await c.query("set role authenticated");
        await c.query("select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claim.role', 'authenticated', false)", [userId]);
        return c;
      },
      stop,
    };
  } catch (e) {
    await stop();
    throw e;
  }
}

/** Resolves once `pid` is waiting on a lock held by `holder`, and `holder`
 *  holds the trip's row in a mode that excludes the other tab's trip lock
 *  (FOR UPDATE, or an update of the row): the write `pid` sent is queued
 *  behind the trip lock, not merely not started or waiting on something
 *  else. The caller races this against the write itself, so a write that
 *  finishes or fails without waiting is reported at once (`queued` in
 *  races.test.ts).
 *
 *  It doesn't prove which statement made `pid` wait: a write whose own
 *  FOR UPDATE was removed still waits on that row when its insert's foreign
 *  key check reaches it, later. What catches a missing lock is the race
 *  tests once they are flipped to expect no fault. */
export async function waitUntilQueuedOnTrip(admin: Client, trip: string, pid: number, holder: number, timeoutMs = 5000): Promise<void> {
  const until = Date.now() + timeoutMs;
  for (;;) {
    const { rows } = await admin.query(
      "select wait_event_type, $2::int = any (pg_blocking_pids(pid)) as by_holder from pg_stat_activity where pid = $1",
      [pid, holder],
    );
    const row = rows[0] as { wait_event_type: string | null; by_holder: boolean } | undefined;
    if (!row) throw new Error(`connection ${pid} is gone`);
    if (row.wait_event_type === "Lock" && row.by_holder) break;
    if (Date.now() > until) throw new Error(`connection ${pid} never waited on a lock held by ${holder}`);
    await new Promise((r) => setTimeout(r, 5));
  }
  const { rows } = await admin.query(
    `select r.modes from extensions.pgrowlocks('public.trips') r
      where r.locked_row = (select ctid from public.trips where id = $1) and $2::int = any (r.pids)`,
    [trip, holder],
  );
  const modes: string[] = rows.flatMap((r: { modes: string[] }) => r.modes);
  if (!modes.some((m) => ["For Update", "Update", "No Key Update"].includes(m))) {
    throw new Error(`connection ${holder} doesn't hold the trip row for update (holds: ${modes.join(", ") || "nothing"})`);
  }
}
