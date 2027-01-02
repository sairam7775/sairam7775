import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { authCookieOptions } from "@/lib/supabase/cookie-options";
import { supabaseFetch } from "@/lib/supabase/timeout";
import { ADULT_COOKIE, ADULT_GATE_PATH, adultCookieOptions, adultStatus, askedAt } from "@/lib/account/adult";
import { makeNonce, parseCspMode, strictCspHeader } from "@/lib/security/csp";
import { maintenanceLevel } from "@/lib/maintenance/switches";
import { maintenanceJson, maintenancePageResponse, maintenanceStop } from "@/lib/maintenance/respond";

const PROTECTED = ["/trips", "/settings", "/admin"];

/** Refreshes the auth session on every request, keeps unauthenticated
 *  visitors out of the signed-in areas, and asks a signed-in account with
 *  no "I'm 18 or older" on record before any signed-in page
 *  (lib/account/adult.ts). With BENTO_CSP_STRICT on, it also gives each
 *  request a nonce and the stricter script policy (lib/security/csp.ts).
 *  With BENTO_MAINTENANCE on (lib/maintenance), it answers first, before
 *  any call to Supabase: `down` serves only the pages that need neither
 *  the database nor the model and answers the rest with the maintenance
 *  page or JSON (503); `readonly` refuses API calls that write. */
export async function proxy(request: NextRequest) {
  // Next.js reads the nonce from the request's policy header and puts it on
  // its own scripts, so it goes on the request before anything is rendered,
  // replacing any policy header the visitor sent. Read at request time: a
  // changed switch needs a redeploy, not a rebuild of the policy.
  const strict = strictCspHeader(parseCspMode(process.env.BENTO_CSP_STRICT), {
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
    isDevelopment: process.env.NODE_ENV === "development",
    nonce: makeNonce(),
  });
  if (strict) request.headers.set("content-security-policy", strict.value);

  // The emergency switch, read from the environment on every request: no
  // database and no network, since either may be what is down.
  const level = maintenanceLevel();
  const stop = maintenanceStop(request, level);
  if (stop === "json") return maintenanceJson(level, request.nextUrl.pathname);
  if (stop === "page") return maintenancePageResponse(request, level);

  let response = NextResponse.next({ request });

  // Down: what is still served needs no session, and Supabase (the auth
  // service with it) may be what is down, so nobody is asked who they are.
  // A server action let through here meets its own guard, which touches
  // nothing (lib/maintenance/guard.ts).
  if (level === "down") {
    if (strict) response.headers.set(strict.name, strict.value);
    return response;
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: authCookieOptions(),
      // A stalled session check must not hang every page.
      global: { fetch: supabaseFetch },
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
        },
      },
    },
  );

  // getUser() revalidates the token with Supabase. getSession() only reads
  // the cookie, which a client could have tampered with.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;

  if (!user && PROTECTED.some((p) => path.startsWith(p))) {
    const url = request.nextUrl.clone();
    url.pathname = "/sign-in";
    // The whole address, and nothing of it left on the sign-in page's own.
    url.search = new URLSearchParams({ next: path + request.nextUrl.search }).toString();
    return NextResponse.redirect(url);
  }

  // Bento is for adults. Every signed-in page (deep links, and the server
  // actions posted to them) waits for the one-time question, except Delete
  // account. Once the database says yes, this browser remembers it for
  // this account, so later pages skip the read; the AI routes still read
  // the database themselves every time.
  if (user && askedAt(path) && request.cookies.get(ADULT_COOKIE)?.value !== user.id) {
    const status = await adultStatus(supabase, user.id);
    if (status === "unconfirmed") {
      const url = request.nextUrl.clone();
      url.pathname = ADULT_GATE_PATH;
      url.search = new URLSearchParams({ next: path + request.nextUrl.search }).toString();
      const redirect = NextResponse.redirect(url);
      // getUser() may have refreshed the session: losing those cookies
      // would sign the traveller out on the next request.
      for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
      return redirect;
    }
    if (status === "confirmed") response.cookies.set(ADULT_COOKIE, user.id, adultCookieOptions());
  }

  if (strict) response.headers.set(strict.name, strict.value);
  return response;
}

// Static files skip the proxy: each match is a getUser() call to Supabase.
// That covers images, the mascot animations (.json), the manifest, robots
// and sitemaps. No app route ends in one of these extensions; a new one
// that did would run without the session refresh (proxy.test.ts).
// The signed-in areas are matched whole, whatever an address ends in: their
// pages take any id (/trips/x.json is the trip page, and a server action
// can be posted to it), and nothing static lives under them. Keep this list
// equal to SIGNED_IN in lib/account/adult.ts (a test checks it). Literals
// only: Next.js reads this config without running the file.
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|ingest/|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|json|webmanifest|txt|xml)$).*)",
    "/trips/:path*",
    "/settings/:path*",
    "/admin/:path*",
  ],
};
