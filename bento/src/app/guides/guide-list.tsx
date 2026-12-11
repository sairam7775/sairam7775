import Link from "next/link";
import { copy } from "@/copy";
import { ARRIVAL_STEPS, type ArrivalStep } from "@/lib/trips/arrival";
import { guideHref } from "@/lib/trips/arrival-guides";

const link = "inline-flex min-h-10 items-center font-medium text-accent-ink hover:underline";

/** Every tips page, the luggage one included, but the one being read. */
export function GuideList({ except }: { except?: ArrivalStep }) {
  return (
    <ul className="mt-2 grid gap-x-6 text-[0.95rem] sm:grid-cols-2">
      {ARRIVAL_STEPS.filter((step) => step !== except).map((step) => (
        <li key={step}><Link href={guideHref(step)} className={link}>{copy.guides.tips.pages[step].title}</Link></li>
      ))}
      <li><Link href="/guides/luggage" className={link}>{copy.guides.luggage.title}</Link></li>
    </ul>
  );
}
