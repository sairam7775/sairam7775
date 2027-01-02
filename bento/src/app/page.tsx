import Link from "next/link";
import { cookies } from "next/headers";
import { Suspense, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { mayHaveSession } from "@/lib/supabase/session-cookie";
import { BentoLogo, BentoMark } from "@/components/logo";
import { copy } from "@/copy";
import { AnalyticsSignedOut } from "@/components/analytics/analytics";
import { Notice } from "@/app/(auth)/ui";
import { LegalNav } from "@/components/legal/legal-page";
import { displayName } from "@/lib/account/name";
import { BentoManSays } from "@/components/mascot/says";
import { preloadHeroFonts } from "@/lib/fonts/hero-preload";
import { SETTINGS } from "@/app/settings/paths";
import { maintenanceLevel } from "@/lib/maintenance/switches";

const t = copy.home;

const primary = "inline-flex min-h-11 items-center rounded-full bg-accent px-6 text-[0.95rem] font-medium text-on-accent hover:bg-accent-deep";
const secondary = "inline-flex min-h-11 items-center rounded-full border border-rule bg-surface px-6 text-[0.95rem] font-medium text-ink hover:bg-sunk";
const navLink = "inline-flex min-h-10 items-center rounded-full px-3 text-[0.9rem] font-medium text-ink hover:bg-sunk";

async function currentUser(): Promise<User | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}

/** Draws what depends on who is signed in. `null` is a visitor known to be
 *  signed out, drawn at once; a promise waits for getUser() behind
 *  `fallback`, which holds the final size so nothing moves. */
function ForUser({ user, fallback, children }: {
  user: Promise<User | null> | null;
  fallback: ReactNode;
  children: (user: User | null) => ReactNode;
}) {
  if (!user) return children(null);
  return <Suspense fallback={fallback}><Resolved user={user}>{children}</Resolved></Suspense>;
}

async function Resolved({ user, children }: { user: Promise<User | null>; children: (user: User | null) => ReactNode }) {
  return children(await user);
}

/** Keeps a link's place while the sign-in check runs: the same box, not
 *  shown and not read out. Sized as the signed-in version, the likely one
 *  when there is a session cookie. */
function Placeholder({ className, children }: { className: string; children: ReactNode }) {
  return <span aria-hidden className={`${className} invisible`}>{children}</span>;
}

function greeting(user: User) {
  const name = displayName(user);
  return name ? t.greeting.named(name) : t.greeting.plain;
}

export default async function Home({ searchParams }: PageProps<"/">) {
  preloadHeroFonts();
  const sp = await searchParams;
  const deleted = sp.deleted === "1";
  // Signed out after "I'm under 18" (/auth/age): nothing was deleted.
  const underAge = sp.under18 === "1";
  // Account deleted, but PostHog couldn't be reached to delete its analytics:
  // queued for the daily retry, or left for a person.
  const doneNote = !deleted ? null
    : sp.analytics === "retrying" ? copy.settings.deleteAccount.doneAnalyticsRetrying
    : sp.analytics === "by-hand" ? copy.settings.deleteAccount.doneAnalyticsPending
    : copy.settings.deleteAccount.done;
  // The first screen never waits on the sign-in check. A visitor with no
  // session cookie is signed out (getUser() would say so without asking
  // Supabase), so their page is drawn whole at once. Anyone else gets the
  // same page with only the bits that differ (sign-in link, buttons, the
  // signed-out notice) streamed in when getUser() answers. The cookie only
  // ever picks the signed-out version; being signed in is still getUser()'s
  // word alone.
  // While down (lib/maintenance) nobody is asked: Supabase may be what is
  // down, so the page is drawn signed out.
  const user = maintenanceLevel() !== "down" && mayHaveSession((await cookies()).getAll()) ? currentUser() : null;

  return (
    <main className="mx-auto w-full max-w-6xl px-5 py-6 sm:px-8">
      <ForUser user={user} fallback={null}>
        {(u) => !u && (
          <>
            <AnalyticsSignedOut />
            {deleted && (
              <div className="mt-4">
                <Notice>{doneNote}</Notice>
              </div>
            )}
            {underAge && (
              <div className="mt-4">
                <Notice>
                  {copy.auth.adult.signedOut} {copy.auth.adult.deleteHow}{" "}
                  <Link href={SETTINGS.deleteAccount} className="font-medium underline underline-offset-2">{copy.auth.adult.deleteLink}</Link>
                </Notice>
              </div>
            )}
          </>
        )}
      </ForUser>
      <header className="settle flex items-center justify-between gap-3">
        <Link href="/" aria-label={copy.common.homeLabel} className="inline-flex"><BentoLogo /></Link>
        <nav className="flex items-center gap-1">
          <a href="#how" className="hidden min-h-10 items-center rounded-full px-3 text-[0.9rem] text-ink-2 hover:bg-sunk hover:text-ink sm:inline-flex">{t.howItWorksLink}</a>
          <Link href="/guides" className={navLink}>{copy.common.guides}</Link>
          <ForUser user={user} fallback={<Placeholder className={navLink}>{copy.common.yourTrips}</Placeholder>}>
            {(u) => u ? (
              <Link href="/trips" className={navLink}>{copy.common.yourTrips}</Link>
            ) : (
              <Link href="/sign-in" className={navLink}>{copy.common.signIn}</Link>
            )}
          </ForUser>
        </nav>
      </header>

      {/* Hero */}
      <section className="mt-12 grid items-center gap-10 lg:mt-20 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <div className="settle" style={{ animationDelay: ".05s" }}>
          <p className="flex items-center gap-3 text-[0.9rem] font-medium text-ink-2">
            <span aria-hidden className="h-[2px] w-7 bg-accent" />
            {t.hero.kicker}
            <span lang="ja" className="text-accent-ink">{t.hero.kickerJa}</span>
          </p>
          <h1 className="mt-5 text-[2.6rem] font-black leading-[1.05] sm:text-[3.6rem]">
            {t.hero.title}
          </h1>
          <p className="mt-5 max-w-[34rem] text-[1.08rem] leading-relaxed text-ink-2">
            {t.hero.body}
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <ForUser user={user} fallback={<Placeholder className={primary}>{t.yourTripsCta}</Placeholder>}>
              {(u) => u ? (
                <>
                  <Link href="/trips" className={primary}>{t.yourTripsCta}</Link>
                  <span className="text-[0.98rem] text-ink-2">{greeting(u)}</span>
                </>
              ) : (
                <>
                  <Link href="/sign-up" className={primary}>{t.startPlanning}</Link>
                  <Link href="/sign-in" className={secondary}>{copy.common.signIn}</Link>
                </>
              )}
            </ForUser>
          </div>
          <ForUser user={user} fallback={null}>
            {(u) => u ? null : <p className="mt-4 text-[0.95rem] text-ink-2">{t.hero.free}</p>}
          </ForUser>
          <p className="mt-4 text-[0.85rem] text-ink-3">{t.hero.note}</p>
        </div>
        <DayPreview />
      </section>

      {/* How it works */}
      <section id="how" className="mt-24 scroll-mt-8">
        <SectionHead eyebrow={t.how.eyebrow} title={t.how.title} />
        <ol className="mt-8 grid gap-4 md:grid-cols-3">
          {Object.values(t.how.steps).map((s, i) => (
            <Step key={s.title} n={i + 1} title={s.title}>{s.body}</Step>
          ))}
        </ol>
      </section>

      {/* Differently */}
      <section className="mt-24">
        <SectionHead eyebrow={t.different.eyebrow} title={t.different.title} />
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          <Card tone="bg-accent" title={t.different.durations.title}>{t.different.durations.body}</Card>
          <Card tone="bg-tamago-bright" title={t.different.honest.title}>{t.different.honest.body}</Card>
          <Card tone="bg-ume" title={t.different.gaps.title}>{t.different.gaps.body}</Card>
        </div>
      </section>

      {/* Coverage */}
      <section className="mt-24">
        <div className="tile grid gap-6 p-6 sm:p-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] md:items-center">
          <div>
            <p className="text-[0.85rem] font-bold text-accent-ink">{t.coverage.eyebrow}</p>
            <h2 className="mt-2 text-[1.7rem] font-bold leading-tight">{t.coverage.title}</h2>
            <p className="mt-3 text-[0.98rem] leading-relaxed text-ink-2">{t.coverage.body}</p>
          </div>
          <ul className="flex flex-wrap gap-2">
            {Object.values(t.coverage.cities).map(({ name: en, ja }) => (
              <li key={en} className="flex items-baseline gap-2 rounded-full border border-rule bg-paper px-4 py-2">
                <span className="font-medium">{en}</span>
                <span lang="ja" className="text-[0.85rem] text-ink-3">{ja}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Closing */}
      <section className="box mt-24 p-3">
        <div className="flex flex-col items-start gap-5 rounded-tile px-6 py-10 text-rice sm:px-10 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-[1.9rem] font-bold leading-tight">{t.closing.title}</h2>
            <p className="mt-2 max-w-[36rem] text-[0.98rem] text-rice/75">{t.closing.body}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <ForUser user={user} fallback={<Placeholder className={primary}>{t.yourTripsCta}</Placeholder>}>
              {(u) => u ? (
                <Link href="/trips" className={primary}>{t.yourTripsCta}</Link>
              ) : (
                <Link href="/sign-up" className={primary}>{t.startPlanning}</Link>
              )}
            </ForUser>
          </div>
        </div>
      </section>

      <footer className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-rule py-6 text-[0.85rem] text-ink-2">
        <span className="inline-flex items-center gap-2"><BentoMark size={18} /> {t.footer}</span>
        <LegalNav className="-mx-2.5" />
        <span lang="ja">{t.footerJa}</span>
      </footer>
    </main>
  );
}

function SectionHead({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div>
      <p className="text-[0.85rem] font-bold text-accent-ink">{eyebrow}</p>
      <h2 className="mt-1 text-[2rem] font-bold leading-tight">{title}</h2>
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <li className="tile lift p-6">
      <span className="disp inline-flex h-9 w-9 items-center justify-center rounded-full bg-lacquer text-[1rem] font-bold text-rice">{n}</span>
      <h3 className="mt-4 text-[1.15rem] font-bold">{title}</h3>
      <p className="mt-2 text-[0.95rem] leading-relaxed text-ink-2">{children}</p>
    </li>
  );
}

function Card({ tone, title, children }: { tone: string; title: string; children: ReactNode }) {
  return (
    <div className="tile lift p-6">
      <span aria-hidden className={`block h-1.5 w-10 rounded-full ${tone}`} />
      <h3 className="mt-4 text-[1.15rem] font-bold">{title}</h3>
      <p className="mt-2 text-[0.95rem] leading-relaxed text-ink-2">{children}</p>
    </div>
  );
}

/** A sample day, drawn the way the app draws one: a lacquer box with a
 *  compartment per stop, sized to its time, and Bento Man underneath. It's
 *  an illustration, so it's hidden from screen readers in favour of the
 *  sentence it illustrates. */
function DayPreview() {
  const p = t.preview;
  // Height and colour per stop.
  const looks: Record<keyof typeof p.stops, [number, string]> = {
    inari: [92, "bg-accent-soft"], tofukuji: [64, "bg-edamame-soft"], lunch: [40, "bg-tamago-soft"], sanjusangendo: [72, "bg-lavender-soft"],
  };
  return (
    <figure className="up relative" style={{ animationDelay: ".15s" }}>
      <figcaption className="sr-only">{p.caption}</figcaption>
      <div aria-hidden className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between px-1">
          <span className="disp text-[1.2rem] font-bold">{p.date}</span>
          <span className="mono text-[0.78rem] text-ink-3">{p.summary}</span>
        </div>
        <div className="box p-2.5">
          <div className="flex flex-col gap-2">
            {(Object.keys(p.stops) as (keyof typeof p.stops)[]).map((key, i) => {
              const { time, name, why } = p.stops[key];
              const [h, tint] = looks[key];
              return (
              <div key={name} className={`up rounded-tile px-4 py-3 ${tint}`} style={{ minHeight: h, animationDelay: `${0.25 + i * 0.08}s` }}>
                <div className="flex items-baseline gap-3">
                  <span className="mono text-[0.78rem] text-ink-2">{time}</span>
                  <span className="disp text-[0.98rem] font-bold text-ink">{name}</span>
                </div>
                {why && <p className="mt-1 text-[0.85rem] leading-snug text-ink-2">{why}</p>}
              </div>
              );
            })}
          </div>
        </div>
        <BentoManSays figure="full-hello" size={64} className="up" style={{ animationDelay: ".6s" }}>
          <p className="text-[0.9rem] leading-relaxed text-ink">
            {p.bentoMan}
          </p>
        </BentoManSays>
      </div>
    </figure>
  );
}
