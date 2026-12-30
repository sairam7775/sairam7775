"use client";

import type { ReactNode } from "react";
import { setAnalytics } from "@/app/settings/actions";
import { stop } from "@/lib/analytics/client";

/** Saves the answer; a no then stops every tab. Told from here, not only by
 *  the page's new answer: a page that already said no would show no change,
 *  while another tab may have said yes since. */
export async function answer(form: FormData) {
  await setAnalytics(form);
  if (form.get("analytics") === "no") stop(true);
}

/** The form around the two answers, wherever they are asked. */
export function AnswerForm({ className, children }: { className?: string; children: ReactNode }) {
  return <form action={answer} className={className}>{children}</form>;
}
