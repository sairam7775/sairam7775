"use client";

import { useEffect } from "react";
import { copy } from "@/copy";
import { trackError } from "@/lib/analytics/client";

/** Last resort, when the root layout itself fails: it replaces the whole
 *  document, so it can't rely on the app's stylesheet. */
export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    trackError(error, { digest: error.digest ?? null, boundary: "root" });
  }, [error]);
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#fbf8f3", color: "#231c1e" }}>
        <main style={{ maxWidth: 480, margin: "0 auto", padding: "64px 20px" }}>
          <h1 style={{ fontSize: 28, margin: 0 }}>{copy.status.globalError.title}</h1>
          <p style={{ lineHeight: 1.6, color: "#5b5053" }}>
            {copy.status.globalError.body}
          </p>
          {error.digest && <p style={{ fontFamily: "monospace", fontSize: 12, color: "#8a7f82" }}>{copy.common.reference(error.digest)}</p>}
          {/* A plain link to the same address: this page is prerendered, so
              under the stricter script policy (lib/security/csp.ts) its
              scripts carry no nonce and never run, and `href=""` loads the
              page again with its path and query (a GET form would replace the
              query). With scripts, the click reads again in place, so nothing
              in the address changes. */}
          <a
            href=""
            onClick={(e) => {
              e?.preventDefault();
              retry();
            }}
            style={{ display: "inline-flex", alignItems: "center", minHeight: 44, padding: "0 20px", borderRadius: 999, background: "#e8673a", color: "#fff", fontSize: 16, textDecoration: "none" }}
          >
            {copy.common.tryAgain}
          </a>
        </main>
      </body>
    </html>
  );
}
