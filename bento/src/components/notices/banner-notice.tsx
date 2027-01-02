"use client";

import { useState } from "react";
import { copy } from "@/copy";
import { BANNER_COOKIE } from "@/lib/maintenance/banner-cookie";
import type { BannerLevel } from "@/lib/maintenance/switches";
import { BAR } from "./site-notices";

/** The owner's banner. Closing it keeps it closed for the rest of the visit
 *  (a cookie with no expiry, gone when the browser closes), read on the
 *  server so a closed banner never flashes back in. A new banner has a new
 *  id, so it shows again. */
export function BannerNotice({ id, text, level }: { id: string; text: string; level: BannerLevel }) {
  const [closed, setClosed] = useState(false);
  if (closed) return null;
  const dismiss = () => {
    const secure = window.location.protocol === "https:" ? "; secure" : "";
    document.cookie = `${BANNER_COOKIE}=${id}; path=/; samesite=lax${secure}`;
    setClosed(true);
  };
  return (
    <div role="status" data-notice="banner" className={`${BAR} ${level === "warn" ? "bg-tamago-soft" : "bg-sunk"}`}>
      <div className="mx-auto flex max-w-5xl items-center gap-3">
        <p className="min-w-0 flex-1">
          <span className="sr-only">{copy.maintenance.bannerLabel}: </span>
          {text}
        </p>
        <button type="button" onClick={dismiss} aria-label={copy.maintenance.dismiss} className="tap relative -my-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-2 hover:bg-surface hover:text-ink">
          <span aria-hidden>×</span>
        </button>
      </div>
    </div>
  );
}
