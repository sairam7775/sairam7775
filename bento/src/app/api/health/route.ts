import { NextResponse } from "next/server";
import { health } from "@/lib/health";

/** GET /api/health: 200 `{ok:true}` when the database answers, else 503
 *  `{ok:false}` (`{ok:false, maintenance:true}` while the emergency switch
 *  is `down`), for an outside uptime check. No sign-in; nothing personal;
 *  never cached. How it decides: lib/health.ts. */
export async function GET() {
  const { status, body } = await health();
  return NextResponse.json(body, { status, headers: { "cache-control": "no-store, max-age=0", "cdn-cache-control": "no-store" } });
}
