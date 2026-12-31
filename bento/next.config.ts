import type { NextConfig } from "next";
import { buildCsp } from "./src/lib/security/csp";

const csp = buildCsp({
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
  isDevelopment: process.env.NODE_ENV === "development",
});

/** Security headers live here rather than in vercel.json so they apply in
 *  development and on any host, not just one. They matter more than usual
 *  because these pages render booking references (§15).
 *
 *  Vercel-specific settings — which region the functions run in — are the
 *  only thing in vercel.json. */
const securityHeaders = [
  // A page showing a PNR must not be frameable by anyone.
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Never leak a trip id or a reveal parameter to another origin.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const nextConfig: NextConfig = {
  // No "X-Powered-By: Next.js": it only tells a scanner which advisories to try.
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  // PostHog (EU) through our own domain, so blockers that drop third-party
  // trackers don't hide real errors. Only used after the traveller says yes.
  // The browser journey builds with BENTO_ANALYTICS_PROXY=off and a made-up
  // key: that build has no way to reach PostHog at all.
  async rewrites() {
    if (process.env.BENTO_ANALYTICS_PROXY === "off") return [];
    return [
      { source: "/ingest/static/:path*", destination: "https://eu-assets.i.posthog.com/static/:path*" },
      { source: "/ingest/:path*", destination: "https://eu.i.posthog.com/:path*" },
    ];
  },
  // PostHog's API paths end in a slash; a redirect would drop the request.
  skipTrailingSlashRedirect: true,
  // Importing a font file with `?url` gives its URL, so the home page can
  // preload the files fonts.css points at (lib/fonts/hero-preload.ts). Only
  // with the query: a rule for every .woff2 also catches fonts.css's own
  // url()s, which then reach the browser as node_modules paths.
  turbopack: {
    rules: { "*.woff2": { condition: { query: /[?&]url(?=&|$)/ }, type: "asset" } },
  },
  experimental: {
    // No upgrade reminders: from 16.5 `next dev` otherwise writes its own
    // instructions into AGENTS.md on every start, and `next build` checks
    // for advisories over the network. Upgrades are our own pull requests.
    agentUpgrade: false,
  },
};

export default nextConfig;
