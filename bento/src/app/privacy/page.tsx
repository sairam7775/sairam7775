import type { Metadata } from "next";
import { copy } from "@/copy";
import { LegalPage, LegalSection } from "@/components/legal/legal-page";
import { namedProvider } from "@/lib/bento-man/provider";
import { googleSignInEnabled } from "@/lib/auth-config";
import { analyticsDeletionConfigured } from "@/lib/account/delete";
import { remindersOn } from "@/lib/account/trip-reminders";

const t = copy.privacy;

export const metadata: Metadata = { title: `${t.title} · Bento` };

/** What Bento keeps, who else handles it, and what a traveller can do about
 *  it. Public, so it can be read before signing up. The words are in
 *  copy.privacy; keep them true to the code (analytics.ts, crypto.ts). It
 *  renders per request, so the named Bento Man provider follows the env. */
export const dynamic = "force-dynamic";

// Sections that end with a link to another page.
const LINKS: Partial<Record<keyof typeof t.sections, { href: string; label: string }>> = {
  operator: { href: "/about", label: t.links.operator },
  sources: { href: "/about#data", label: t.links.sources },
  cookies: { href: "/cookies", label: t.links.cookies },
};

export default function Privacy() {
  // Name the provider this deployment really sends Bento Man's chat to, or
  // none when the setting is one Bento doesn't know (the page still opens).
  const chat = namedProvider();
  const google = googleSignInEnabled();
  const analyticsDeletion = analyticsDeletionConfigured();
  // Trip reminders are described only where they can be turned on.
  const reminders = remindersOn();
  return (
    <LegalPage title={t.title} updated={t.updated(reminders)} intro={t.intro} current="/privacy">
      {Object.entries(t.sections).map(([id, s]) => (
        <LegalSection
          key={id}
          id={id}
          heading={s.heading}
          body={typeof s.body === "function" ? s.body(chat, google, analyticsDeletion, reminders) : s.body}
          link={LINKS[id as keyof typeof t.sections]}
        />
      ))}
    </LegalPage>
  );
}
