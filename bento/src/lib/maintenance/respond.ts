import type { NextRequest } from "next/server";
import { maintenance as words } from "@/copy/maintenance";
import { THEME_COOKIE, parseTheme } from "@/lib/theme";
import { maintenanceNote, maintenanceUntil, type MaintenanceLevel } from "./switches";

/** Which requests the emergency switches stop in the proxy (proxy.ts), and
 *  what they answer. Pure and network-free: nothing here may wait on the
 *  database or the model, since either may be what is down. */

/** Pages and routes that need neither the database nor the model, served
 *  as usual while Bento is down: the home page, the guides, the policy
 *  pages, the sign-in pages (which show the notice in place of the form)
 *  and a trip reminder's stop page (which says to come back later). */
const SERVED_EXACT = new Set([
  "/",
  "/about",
  "/privacy",
  "/terms",
  "/cookies",
  "/sign-in",
  "/sign-up",
  "/forgot-password",
  "/reminders/stop",
  // Its own handler answers while paused, so a mail app's one-click
  // unsubscribe gets a plain "try later" (route.ts).
  "/api/reminders/stop",
  // Logs a browser's report and nothing else.
  "/api/csp-report",
  // Answers the switch itself ({ok:false, maintenance:true}) without the database.
  "/api/health",
  // Files Next.js serves from src/app; most skip the proxy already.
  "/manifest.webmanifest",
  "/icon.svg",
  "/apple-icon.png",
  "/favicon.ico",
  "/opengraph-image.png",
  "/robots.txt",
  "/sitemap.xml",
]);

export function servedWhileDown(path: string): boolean {
  return SERVED_EXACT.has(path) || path === "/guides" || path.startsWith("/guides/");
}

/** Routes that write nothing, or answer for themselves while paused, and so
 *  pass the proxy's read-only refusal of writing API calls. */
const WRITE_EXEMPT = new Set(["/api/csp-report", "/api/reminders/stop"]);

export const isWrite = (method: string) => !["GET", "HEAD", "OPTIONS"].includes(method.toUpperCase());

/** A server action's request: a POST that Next.js marks with this header.
 *  Let through to the action, whose own guard answers in the shape its page
 *  expects (lib/maintenance/guard.ts); the proxy's answer would be an error.
 *  Only a POST: Next.js renders the page for a GET or HEAD whatever headers
 *  it carries, so the header alone must never let one past. */
export const isServerAction = (request: NextRequest) => request.method.toUpperCase() === "POST" && request.headers.has("next-action");

/** What the proxy does with a request, by level: null is "carry on". */
export function maintenanceStop(request: NextRequest, level: MaintenanceLevel): "page" | "json" | null {
  if (level === "off") return null;
  const path = request.nextUrl.pathname;
  const api = path.startsWith("/api/");
  if (level === "readonly") return api && isWrite(request.method) && !WRITE_EXEMPT.has(path) ? "json" : null;
  if (isServerAction(request)) return null;
  if (servedWhileDown(path)) return null;
  return api ? "json" : "page";
}

/** Retry-After in seconds: a hint to come back soon, for browsers and
 *  crawlers alike (the time back, if given, is words for people). */
export const RETRY_AFTER_S = 300;

/** Headers every answer of the switches carries: never cached by the CDN
 *  or a browser past the switch, never indexed, and said to be the switch
 *  (`x-bento-maintenance`, the owner's check with curl). */
function baseHeaders(level: MaintenanceLevel): Record<string, string> {
  return {
    "cache-control": "no-store, max-age=0",
    "cdn-cache-control": "no-store",
    "retry-after": String(RETRY_AFTER_S),
    "x-robots-tag": "noindex, nofollow",
    "x-bento-maintenance": level,
  };
}

/** The JSON an API call gets while paused: `error: "maintenance"` for code
 *  to tell it apart, and the sentence a page can show. */
export function maintenanceJson(level: MaintenanceLevel, path = ""): Response {
  const message = path === "/api/chat" ? (level === "down" ? words.chatPausedDown : words.chatPausedReadonly)
    : path === "/api/parse-booking" ? words.readerPaused
    : words.paused;
  return new Response(JSON.stringify({ error: "maintenance", level, message }), {
    status: 503,
    headers: { ...baseHeaders(level), "content-type": "application/json; charset=utf-8" },
  });
}

// The page has no script and nothing from elsewhere: styles inline, the
// drawings inline SVG.
const PAGE_POLICY = "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

export async function maintenancePageResponse(request: NextRequest, level: MaintenanceLevel): Promise<Response> {
  // Loaded only when the page is needed, so the proxy stays light the rest
  // of the time.
  const { maintenancePage } = await import("./page");
  const html = maintenancePage({
    note: maintenanceNote(),
    until: maintenanceUntil(),
    theme: parseTheme(request.cookies.get(THEME_COOKIE)?.value),
    path: request.nextUrl.pathname + request.nextUrl.search,
  });
  return new Response(request.method === "HEAD" ? null : html, {
    status: 503,
    headers: {
      ...baseHeaders(level),
      "content-type": "text/html; charset=utf-8",
      "content-security-policy": PAGE_POLICY,
      "x-content-type-options": "nosniff",
      "referrer-policy": "strict-origin-when-cross-origin",
    },
  });
}
