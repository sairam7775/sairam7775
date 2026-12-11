import type { ReactNode } from "react";
import Link from "next/link";
import { copy } from "@/copy";
import { BentoLogo } from "@/components/logo";

/** The frame of a tips page: the logo, the way home, and the page's tile. */
export function GuideShell({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-8 sm:py-12">
      <header className="flex items-center justify-between">
        <Link href="/" className="inline-flex" aria-label={copy.common.homeLabel}><BentoLogo /></Link>
        <Link href="/" className="min-h-10 rounded-full px-3 py-2 text-[0.88rem] text-ink-2 hover:bg-sunk hover:text-ink">{copy.common.homeBack}</Link>
      </header>
      <article className="tile settle mt-8 p-6 sm:p-8">{children}</article>
    </main>
  );
}
