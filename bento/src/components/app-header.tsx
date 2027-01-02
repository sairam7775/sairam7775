import Link from "next/link";
import type { ReactNode } from "react";
import { BentoLogo } from "@/components/logo";
import { signOut } from "@/app/(auth)/actions";
import { copy } from "@/copy";
import { SubmitButton } from "@/components/form-controls";

/** The signed-in header, one row: the logo goes home to the trips list,
 *  the way back sits beside it where people look for it, and Guides,
 *  Settings and sign out are on every page. Page-specific badges go in `children`, on the right.
 *  On a phone it stays one row: with a back link the logo drops its word,
 *  and pages keep wide badges out of `children` below `sm`. */
export function AppHeader({ back, children }: { back?: { href: string; label: string }; children?: ReactNode }) {
  return (
    <header className="settle flex items-center gap-2 sm:gap-3">
      <Link href="/trips" className="tap relative mr-0.5 inline-flex shrink-0 sm:mr-0" aria-label={copy.common.tripsHomeLabel}>
        <BentoLogo wordClassName={back ? "hidden sm:inline" : ""} />
      </Link>
      {back && (
        <Link
          href={back.href}
          className="inline-flex min-h-11 min-w-0 items-center gap-1.5 rounded-full bg-surface px-3 text-[0.9rem] font-medium text-ink shadow-tile hover:bg-sunk sm:ml-1 sm:px-4"
        >
          <span aria-hidden>←</span> <span className="truncate">{back.label}</span>
        </Link>
      )}
      <div className="ml-auto flex shrink-0 flex-wrap items-center justify-end gap-0 sm:gap-2">
        {children}
        {/* Guides are general help, so they're on every page. Beside a back
            link it's a book on phones, as Settings is a gear, so the back
            link keeps its room; without one there's room for the word. */}
        <Link href="/guides" className="inline-flex min-h-11 min-w-11 items-center justify-center whitespace-nowrap rounded-full text-[0.85rem] text-ink-2 hover:bg-sunk hover:text-ink sm:px-3">
          {back && (
            // Feather's book-open, its top a unit lower (MIT; credited in third-party-notices.txt).
            <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5 sm:hidden" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z" />
              <path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z" />
            </svg>
          )}
          <span className={back ? "sr-only sm:not-sr-only" : "px-3 sm:px-0"}>{copy.common.guides}</span>
        </Link>
        {/* A gear on phones, so the back link keeps room for its label.
            Feather's settings, its arcs joined (MIT; credited in third-party-notices.txt). */}
        <Link href="/settings" className="inline-flex min-h-11 min-w-11 items-center justify-center whitespace-nowrap rounded-full text-[0.85rem] text-ink-2 hover:bg-sunk hover:text-ink sm:px-3">
          <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5 sm:hidden" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1.08-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1.08 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
          <span className="sr-only sm:not-sr-only">{copy.common.settings}</span>
        </Link>
        <form action={signOut}>
          <SubmitButton pending={copy.common.signingOut} className="min-h-11 whitespace-nowrap rounded-full px-2 text-[0.85rem] text-ink-2 hover:bg-sunk hover:text-ink sm:px-3">{copy.common.signOut}</SubmitButton>
        </form>
      </div>
    </header>
  );
}
