"use client";

import { useEffect } from "react";
import { copy } from "@/copy";
import { trackError } from "@/lib/analytics/client";

/** Last resort, when the root layout itself fails: it replaces the whole
 *  document, so it can't rely on the app's stylesheet. Next draws it only
 *  with scripts: without them a root-layout failure is an empty page (the
 *  prerendered `_global-error.html` is Next's own, not this one). */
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
          {/* Reads again in place: nothing navigates, so the address
              (path, query and hash) stays as it was. */}
          <button
            type="button"
            onClick={() => retry()}
            style={{ minHeight: 44, padding: "0 20px", border: 0, borderRadius: 999, background: "#e8673a", color: "#fff", fontSize: 16, cursor: "pointer" }}
          >
            {copy.common.tryAgain}
          </button>
        </main>
      </body>
    </html>
  );
}
