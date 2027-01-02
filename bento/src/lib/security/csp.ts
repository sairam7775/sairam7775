/** The Content Security Policy, enforced (next.config.ts): anything it
 *  doesn't list is blocked, and reported to /api/csp-report. It allows
 *  exactly what Bento loads: its own pages, scripts, fonts and Lottie files,
 *  PostHog through this site's /ingest rewrite, and Supabase. A new
 *  third-party origin goes here once the app really uses it — check the
 *  page with the policy on, or production will block it.
 *
 *  A stricter script policy waits behind BENTO_CSP_STRICT (proxy.ts): with
 *  a nonce, scripts run only if they carry this request's nonce or were
 *  loaded by one that does, so an injected inline script is refused. */
type CspOptions = {
  supabaseUrl?: string;
  isDevelopment: boolean;
  /** This request's nonce: gives the stricter script policy. */
  nonce?: string;
};

/** off: today's policy only (the default). report-only: today's policy is
 *  still enforced, and the stricter one is sent beside it to report what it
 *  would block. enforce: the stricter one is enforced. */
export type CspMode = "off" | "report-only" | "enforce";

export function parseCspMode(value: string | undefined): CspMode {
  const mode = value?.trim().toLowerCase();
  return mode === "report-only" || mode === "enforce" ? mode : "off";
}

// Base64, as makeNonce makes it. Anything else could end the directive.
const NONCE = /^[A-Za-z0-9+/]+={0,2}$/;

/** 16 random bytes, base64: a fresh one for every page request. */
export function makeNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes));
}

export function buildCsp({ supabaseUrl, isDevelopment, nonce }: CspOptions): string {
  if (nonce !== undefined && !NONCE.test(nonce)) throw new Error("CSP nonce must be base64");
  const supabaseOrigin = supabaseUrl ? new URL(supabaseUrl).origin : null;
  const supabase = supabaseOrigin ? [supabaseOrigin] : [];
  // With a nonce, 'strict-dynamic' lets the scripts Next.js marks with it
  // load the rest (its chunks, posthog-js's own files from /ingest/static);
  // browsers then ignore 'self'. Without one, Next's inline runtime scripts
  // need 'unsafe-inline'.
  const scriptSources = nonce ? ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'"] : ["'self'", "'unsafe-inline'"];

  // React uses eval for its enhanced error stacks in development only.
  if (isDevelopment) scriptSources.push("'unsafe-eval'");

  // Styles keep 'unsafe-inline' in both policies: React's style={…}
  // attributes can't carry a nonce, and the pages use them.
  const directives = [
    "default-src 'self'",
    `script-src ${scriptSources.join(" ")}`,
    "style-src 'self' 'unsafe-inline'",
    `connect-src ${["'self'", ...supabase].join(" ")}`,
    "img-src 'self' data:",
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
    // Google sign-in posts to a server action that redirects to Supabase
    // auth, which redirects to Google; before hydration that is a real form
    // submission, and browsers check form-action on every redirect after it.
    `form-action ${["'self'", ...supabase, "https://accounts.google.com"].join(" ")}`,
    // No upgrade-insecure-requests: every source here is this site or
    // https already, HSTS keeps the site itself on https, and it would
    // break the production build served on http://localhost.
    // The stricter policy's reports are marked, so its log lines say which
    // policy saw them.
    nonce ? "report-uri /api/csp-report?policy=strict" : "report-uri /api/csp-report",
  ];

  return directives.join("; ");
}

/** The header the proxy adds for the stricter policy, or null when the
 *  switch is off. Today's policy stays in next.config.ts in every mode:
 *  in enforce mode the proxy's header replaces it on pages, and a host that
 *  kept both would enforce both, which allows only what the stricter one
 *  does (the two differ in script-src alone). */
export function strictCspHeader(mode: CspMode, options: CspOptions & { nonce: string }): { name: string; value: string } | null {
  if (mode === "off") return null;
  const name = mode === "enforce" ? "Content-Security-Policy" : "Content-Security-Policy-Report-Only";
  return { name, value: buildCsp(options) };
}
