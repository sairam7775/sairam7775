"use client";

import Link from "next/link";
import { useEffect } from "react";
import { StatusPage, primaryButton, secondaryButton } from "@/components/status-page";
import { trackError } from "@/lib/analytics/client";
import { copy } from "@/copy";
import { LazyBentoManFigure } from "@/components/mascot/lazy-figure";

/** Any page that throws lands here instead of a bare error screen. The
 *  digest lets a reported problem be matched to the server log. `retry` reads
 *  the page again; `reset` would only draw the same failure. */
export default function Error({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
    trackError(error, { digest: error.digest ?? null, boundary: "page" });
  }, [error]);

  return (
    <StatusPage kicker={copy.status.error.kicker} title={copy.status.error.title} figure={<LazyBentoManFigure figure="full-lost" size={120} />}>
      <p>{copy.status.error.body}</p>
      {error.digest && <p className="mono mt-3 text-[0.75rem] text-ink-3">{copy.common.reference(error.digest)}</p>}
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" onClick={() => retry()} className={primaryButton}>{copy.common.tryAgain}</button>
        <Link href="/trips" className={secondaryButton}>{copy.common.yourTrips}</Link>
      </div>
    </StatusPage>
  );
}
