import type { Metadata } from "next";
import { copy } from "@/copy";
import { GuideList } from "./guide-list";
import { GuideShell } from "./guide-shell";

const t = copy.guides.tips;

export const metadata: Metadata = { title: `${t.title} · Bento`, description: t.intro };

/** Every tips page, in one list. Public. */
export default function GuidesPage() {
  return (
    <GuideShell>
      <h1 className="text-[2rem] font-bold leading-tight">{t.title}</h1>
      <p className="mt-4 mb-5 text-[0.98rem] leading-relaxed text-ink-2">{t.intro}</p>
      <GuideList />
    </GuideShell>
  );
}
