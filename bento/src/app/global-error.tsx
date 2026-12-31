"use client";

import { useEffect, useSyncExternalStore } from "react";
import { copy } from "@/copy";
import { trackError } from "@/lib/analytics/client";

const noSubscribe = () => () => {};

/** Last resort, when the root layout itself fails: it replaces the whole
 *  document, so it can't rely on the app's stylesheet. */
export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    trackError(error, { digest: error.digest ?? null, boundary: "root" });
  }, [error]);
  // False in the prerendered page, true once its scripts run and hydrate.
  const scripted = useSyncExternalStore(noSubscribe, () => true, () => false);
  const look = { display: "inline-flex", alignItems: "center", minHeight: 44, padding: "0 20px", border: 0, borderRadius: 999, background: "#e8673a", color: "#fff", fontSize: 16, textDecoration: "none", cursor: "pointer" } as const;
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#fbf8f3", color: "#231c1e" }}>
        <main style={{ maxWidth: 480, margin: "0 auto", padding: "64px 20px" }}>
          <h1 style={{ fontSize: 28, margin: 0 }}>{copy.status.globalError.title}</h1>
          <p style={{ lineHeight: 1.6, color: "#5b5053" }}>
            {copy.status.globalError.body}
          </p>
          {error.digest && <p style={{ fontFamily: "monospace", fontSize: 12, color: "#8a7f82" }}>{copy.common.reference(error.digest)}</p>}
          {/* Prerendered, so under the stricter script policy
              (lib/security/csp.ts) its scripts carry no nonce and never run:
              then it is a plain link to the same address, and `href=""`
              loads the page again with its path and query (a GET form would
              replace the query). Once scripts run it is a real button that
              reads again in place, so nothing in the address changes. */}
          {scripted ? (
            <button type="button" onClick={() => retry()} style={look}>
              {copy.common.tryAgain}
            </button>
          ) : (
            <a href="" style={look}>
              {copy.common.tryAgain}
            </a>
          )}
        </main>
      </body>
    </html>
  );
}
