"use client";

import { useActionState } from "react";
import { ErrorNote } from "@/app/(auth)/ui";
import { ChoiceButton } from "@/components/form-controls";
import { copy } from "@/copy";
import { setNewsletter, type NewsletterState } from "../actions";

/** Settings → Privacy & data → Newsletter: on or off, saved with the
 *  account. Says so if it couldn't be saved. */
export function NewsletterForm({ on }: { on: boolean }) {
  const [state, action, pending] = useActionState<NewsletterState, FormData>(setNewsletter, null);
  const t = copy.settings.newsletter;

  return (
    <>
      {state === "failed" && !pending && <div className="mt-3"><ErrorNote message={t.failed} /></div>}
      <form action={action} className="mt-4">
        <div role="group" aria-labelledby="newsletter" className="inline-flex rounded-full border border-rule p-1">
          {([["yes", t.on], ["no", t.off]] as const).map(([value, label]) => {
            const pressed = (value === "yes") === on;
            return (
              <ChoiceButton
                key={value}
                name="newsletter"
                value={value}
                pressed={pressed}
                className={`min-h-10 rounded-full px-4 text-[0.92rem] ${pressed ? "bg-lacquer text-rice" : "text-ink-2 hover:bg-sunk hover:text-ink"}`}
              >
                {label}
              </ChoiceButton>
            );
          })}
        </div>
      </form>
    </>
  );
}
