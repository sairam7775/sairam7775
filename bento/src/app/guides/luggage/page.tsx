import type { Metadata } from "next";
import Link from "next/link";
import { copy } from "@/copy";
import { Scene } from "@/components/guide/scene";
import { LegalSection } from "@/components/legal/legal-page";
import { BentoLogo } from "@/components/logo";
import { LUGGAGE_SCENES } from "./scenes";

const t = copy.guides.luggage;

export const metadata: Metadata = { title: `${t.title} · Bento`, description: t.intro };

// The trip cards link to these ids.
const SECTIONS = ["size", "seat", "send"] as const;

const SOURCES = [
  { href: "https://global.jr-central.co.jp/en/info/oversized-baggage/", label: t.sources.jrCentral },
  { href: "https://smart-ex.jp/en/entraining/oversized-baggage/", label: t.sources.smartEx },
  { href: "https://faq-en.kuronekoyamato.co.jp/app/answers/detail/a_id/6074/", label: t.sources.yamatoFaq },
  { href: "https://www.global-yamato.com/en/hands-free-travel/", label: t.sources.yamato },
] as const;

/** How to take a big case on the Shinkansen, or send it ahead. Public. Every
 *  rule and price is from the sources at its foot, read on the date shown:
 *  docs/bento/10-product/luggage.md. */
export default function LuggageGuide() {
  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-8 sm:py-12">
      <header className="flex items-center justify-between">
        <Link href="/" className="inline-flex" aria-label={copy.common.homeLabel}><BentoLogo /></Link>
        <Link href="/" className="min-h-10 rounded-full px-3 py-2 text-[0.88rem] text-ink-2 hover:bg-sunk hover:text-ink">{copy.common.homeBack}</Link>
      </header>

      <article className="tile settle mt-8 p-6 sm:p-8">
        <h1 className="text-[2rem] font-bold leading-tight">{t.title}</h1>
        <p className="mt-4 text-[0.98rem] leading-relaxed text-ink-2">{t.intro}</p>

        {SECTIONS.map((id) => {
          const s = t.sections[id];
          return (
            <LegalSection key={id} id={id} heading={s.heading} body={s.body}>
              <div className="mt-4"><Scene {...LUGGAGE_SCENES[id]} alt={s.alt} /></div>
              <ol className="mt-4 list-decimal space-y-2.5 pl-6 text-[0.95rem] leading-relaxed text-ink marker:font-medium marker:text-ink-3">
                {s.steps.map((step) => (
                  <li key={step.text} className="pl-1">
                    {step.text}
                    {"japanese" in step && (
                      <span className="mt-2 block rounded-xl bg-sunk px-4 py-3">
                        <span lang="ja" className="block text-[1.15rem] font-bold">{step.japanese}</span>
                        <span className="block text-[0.88rem] text-ink-2">{step.meaning}</span>
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            </LegalSection>
          );
        })}

        <section aria-labelledby="sources-heading" className="mt-8 border-t border-rule pt-5">
          <h2 id="sources-heading" className="text-[1.15rem] font-bold">{t.sources.heading}</h2>
          <ul className="mt-2 text-[0.95rem]">
            {SOURCES.map((source) => (
              <li key={source.href}>
                <a href={source.href} className="inline-block py-1.5 font-medium text-accent-ink underline underline-offset-2">{source.label}</a>
              </li>
            ))}
          </ul>
          <p className="mono mt-3 text-[0.75rem] text-ink-3">{t.sources.checked}</p>
        </section>
      </article>
    </main>
  );
}
