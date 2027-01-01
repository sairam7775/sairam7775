import type { Metadata } from "next";
import Link from "next/link";
import { BentoLogo } from "@/components/logo";
import { readStopToken } from "@/lib/email/reminder-link";
import { copy } from "@/copy";
import { maintenanceLevel } from "@/lib/maintenance/switches";

const t = copy.tripReminders.stop;

export const metadata: Metadata = {
  title: t.pageTitle,
  robots: { index: false, follow: false },
  // The address carries the stop token: never send it on as a referrer.
  referrer: "no-referrer",
};

/** Where the stop link in a trip reminder lands, signed out. Opening it
 *  changes nothing (mail scanners open links): the button posts to
 *  /api/reminders/stop, which turns off trip reminders only and comes back
 *  here with how it went. */
export default async function StopTripReminders({ searchParams }: PageProps<"/reminders/stop">) {
  const sp = await searchParams;
  const token = typeof sp.t === "string" ? sp.t : null;
  const state = typeof sp.state === "string" ? sp.state : null;
  // Down (lib/maintenance): the button can't work, so say to come back.
  // Read-only lets it work: stopping reminders withdraws consent.
  const message = state === "done" ? t.done : state === "failed" ? t.failed
    : state === "paused" || maintenanceLevel() === "down" ? copy.maintenance.stopPaused
    : state === "bad" || !readStopToken(token) ? t.bad : null;

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col px-5 py-8 sm:px-8">
      <header className="settle">
        <Link href="/" className="inline-flex" aria-label={copy.common.homeLabel}>
          <BentoLogo />
        </Link>
      </header>
      <section className="tile settle mt-8 p-6 sm:p-8">
        <h1 className="text-[1.6rem] font-bold leading-tight">{t.title}</h1>
        {message ? (
          <>
            <p role="status" className="mt-3 text-[0.98rem] leading-relaxed text-ink-2">{message}</p>
            <Link href="/" className="mt-5 inline-flex min-h-11 items-center rounded-full border border-rule px-5 text-[0.92rem] font-medium hover:bg-sunk">
              {t.home}
            </Link>
          </>
        ) : (
          <>
            <p className="mt-3 text-[0.98rem] leading-relaxed text-ink-2">{t.body}</p>
            <form method="post" action="/api/reminders/stop" className="mt-5">
              <input type="hidden" name="t" value={token ?? ""} />
              <button type="submit" className="min-h-11 rounded-full bg-accent px-5 text-[0.95rem] font-medium text-on-accent hover:bg-accent-deep">
                {t.button}
              </button>
            </form>
          </>
        )}
      </section>
    </main>
  );
}
