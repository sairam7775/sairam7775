import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { copy } from "@/copy";
import { LegalSection } from "@/components/legal/legal-page";
import { Scene } from "@/components/guide/scene";
import { ARRIVAL_STEPS } from "@/lib/trips/arrival";
import { GUIDE_SLUGS } from "@/lib/trips/arrival-guides";
import { GuideShell } from "../guide-shell";
import { GuideList } from "../guide-list";
import { stepOfSlug, TIPS_SOURCES } from "../tips";
import { TIPS_SCENES } from "../tips-scenes";

const t = copy.guides.tips;

// One page for each step of the arrival checklist, and no others.
export const dynamicParams = false;
export const generateStaticParams = () => ARRIVAL_STEPS.map((step) => ({ slug: GUIDE_SLUGS[step] }));

export async function generateMetadata({ params }: PageProps<"/guides/[slug]">): Promise<Metadata> {
  const step = stepOfSlug((await params).slug);
  return step ? { title: `${t.pages[step].title} · Bento`, description: t.pages[step].intro } : {};
}

type Step = { text: string; japanese?: string; meaning?: string };

/** A tips page: how to do one thing on the arrival checklist. Public. Every
 *  fact is from the pages at its foot: docs/bento/10-product/tips-pages.md. */
export default async function TipsPage({ params }: PageProps<"/guides/[slug]">) {
  const step = stepOfSlug((await params).slug);
  if (!step) notFound();
  const page = t.pages[step];
  return (
    <GuideShell>
      <h1 className="text-[2rem] font-bold leading-tight">{page.title}</h1>
      <p className="mt-4 text-[0.98rem] leading-relaxed text-ink-2">{page.intro}</p>
      <div className="mt-5"><Scene {...TIPS_SCENES[step]} alt={page.alt} /></div>

      {page.sections.map((section) => (
        <LegalSection key={section.id} id={section.id} heading={section.heading}>
          <ol className="mt-3 list-decimal space-y-2.5 pl-6 text-[0.95rem] leading-relaxed text-ink marker:font-medium marker:text-ink-3">
            {(section.steps as readonly Step[]).map((s) => (
              <li key={s.text} className="pl-1">
                {s.text}
                {s.japanese && (
                  <span className="mt-2 block rounded-xl bg-sunk px-4 py-3">
                    <span lang="ja" className="block text-[1.15rem] font-bold">{s.japanese}</span>
                    <span className="block text-[0.88rem] text-ink-2">{s.meaning}</span>
                  </span>
                )}
              </li>
            ))}
          </ol>
        </LegalSection>
      ))}

      <LegalSection id="good-to-know" heading={t.goodToKnow}>
        <ul className="mt-3 list-disc space-y-2.5 pl-6 text-[0.95rem] leading-relaxed text-ink marker:text-ink-3">
          {page.tips.map((tip) => <li key={tip} className="pl-1">{tip}</li>)}
        </ul>
      </LegalSection>

      <section aria-labelledby="sources-heading" className="mt-8 border-t border-rule pt-5">
        <h2 id="sources-heading" className="text-[1.15rem] font-bold">{t.official}</h2>
        <ul className="mt-2 text-[0.95rem]">
          {TIPS_SOURCES[step].map((source) => (
            <li key={source.href}>
              <a href={source.href} className="inline-block py-1.5 font-medium text-accent-ink underline underline-offset-2">{source.label}</a>
            </li>
          ))}
        </ul>
        <p className="mono mt-3 text-[0.75rem] text-ink-3">{t.checked}</p>
      </section>

      <nav aria-labelledby="more-heading" className="mt-8 border-t border-rule pt-5">
        <h2 id="more-heading" className="text-[1.15rem] font-bold"><Link href="/guides" className="hover:underline">{t.more}</Link></h2>
        <GuideList except={step} />
      </nav>
    </GuideShell>
  );
}
