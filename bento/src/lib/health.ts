import { maintenanceLevel } from "@/lib/maintenance/switches";
import { timedFetch } from "@/lib/supabase/timeout";

/** Whether the database answers, for GET /api/health and an outside
 *  uptime check (docs/bento/50-operations/emergencies.md, "Nobody noticing").
 *  200 `{ok:true}` when one cheap read succeeds within HEALTH_TIMEOUT_MS,
 *  else 503 `{ok:false}`; while the emergency switch is `down`, 503
 *  `{ok:false, maintenance:true}` without asking the database. No sign-in,
 *  nothing personal, and nothing about why it failed.
 *
 *  The read is `shared_trip` with a token no share can have (32 zeros):
 *  executable by the anonymous role, an index lookup, and it writes
 *  nothing; only its exact answer, JSON `null`, counts as up. A database
 *  Supabase has made read-only (a full disk) still answers it, so this
 *  says "up" then. One answer serves every caller for HEALTH_CACHE_MS (per server
 *  instance), so calling it often can't hammer the database. */

export const HEALTH_TIMEOUT_MS = 2_000;
export const HEALTH_CACHE_MS = 5_000;
const NO_TOKEN = "0".repeat(32);

let last: { at: number; ok: Promise<boolean> } | null = null;

/** For tests: forget the last answer. */
export function forgetHealth() {
  last = null;
}

async function databaseAnswers(): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return false;
  // Straight to PostgREST, so the answer itself is judged: only a JSON
  // `null` (no share has this token) counts. An empty 200, an error-shaped
  // body, another content type, any other status (the 402 restriction
  // included), a failure or the time limit is "not up".
  const timed = timedFetch(undefined, { readMs: HEALTH_TIMEOUT_MS, writeMs: HEALTH_TIMEOUT_MS });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(false), HEALTH_TIMEOUT_MS);
  });
  const answered = (async () => {
    try {
      const res = await timed(`${url.replace(/\/+$/, "")}/rest/v1/rpc/shared_trip`, {
        method: "POST",
        headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ p_token: NO_TOKEN }),
        cache: "no-store",
      });
      if (res.status !== 200 || !(res.headers.get("content-type") ?? "").includes("application/json")) return false;
      return (await res.text()).trim() === "null";
    } catch {
      return false;
    }
  })();
  try {
    return await Promise.race([answered, late]);
  } finally {
    clearTimeout(timer);
  }
}

/** The answer for one call: shared by every caller for HEALTH_CACHE_MS. */
export async function health(): Promise<{ status: 200 | 503; body: { ok: boolean; maintenance?: true } }> {
  if (maintenanceLevel() === "down") return { status: 503, body: { ok: false, maintenance: true } };
  const now = Date.now();
  if (!last || now - last.at > HEALTH_CACHE_MS) last = { at: now, ok: databaseAnswers() };
  const ok = await last.ok;
  return { status: ok ? 200 : 503, body: { ok } };
}
