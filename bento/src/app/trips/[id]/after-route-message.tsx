"use client";

import { useFormStatus } from "react-dom";
import { BentoManSays } from "@/components/mascot/says";
import { copy } from "@/copy";
import { track } from "@/lib/analytics/client";
import type { AfterRouteStep } from "@/lib/trips/after-route";
import { answerBookingsAsk } from "./after-route-actions";
import { openTripEdit } from "./edit-event";

const t = copy.chat.afterRoute;
const primary = "min-h-10 rounded-full bg-accent px-4 text-[0.88rem] font-medium text-on-accent hover:bg-accent-deep";
const quiet = "min-h-10 rounded-full border border-rule bg-surface px-4 text-[0.88rem] text-ink hover:border-ink/30";
const chip = "relative min-h-9 rounded-full border border-rule bg-surface px-3 py-1.5 text-left text-[0.85rem] text-ink hover:border-ink/30";

/** What the chat says by itself after a trip's first route is accepted
 *  (`lib/trips/after-route.ts`): his words in his bubble, the buttons under
 *  it, lined up with it. Scripted, never a model's words, and not stored as
 *  a message. It takes no focus, and the place it sits in is polite-live,
 *  so moving on to the next step is read out without interrupting.
 *  - dates: Add dates closes a phone's chat sheet and opens the dates;
 *  - bookings: either answer goes to the server (a form, so it works
 *    without JavaScript) and is kept, so it's asked once;
 *  - places: starters that only fill the box (`onChip`), never sent.
 *  Counted by name only. */
export function AfterRouteMessage({ tripId, step, chips, onChip }: { tripId: string; step: AfterRouteStep; chips: string[]; onChip: (text: string) => void }) {
  const text = step === "dates" ? t.dates.text : step === "bookings" ? t.bookings.text : t.places.text;
  return (
    <div aria-live="polite">
      <BentoManSays figure="head-rest" size={24} tone="panel" bubbleClassName="px-4 py-2.5">
        <p className="whitespace-pre-wrap break-words text-[0.95rem] leading-relaxed">{text}</p>
      </BentoManSays>
      <div role="group" aria-label={t.label} className="mt-2 pl-9">
        {step === "dates" && (
          <button
            type="button"
            onClick={() => {
              track("after_route_used", { step: "dates", choice: "add_dates" });
              openTripEdit();
            }}
            className={primary}
          >
            {t.dates.action}
          </button>
        )}
        {step === "bookings" && (
          <form action={answerBookingsAsk} className="flex flex-wrap gap-2">
            <input type="hidden" name="tripId" value={tripId} />
            <AnswerButton name="answer" value="add" className={primary}>{t.bookings.add}</AnswerButton>
            <AnswerButton name="answer" value="skip" className={quiet}>{t.bookings.skip}</AnswerButton>
          </form>
        )}
        {step === "places" && (
          <div className="flex flex-wrap gap-2">
            {chips.map((c, i) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  track("after_route_used", { step: "places", choice: `chip_${i + 1}` });
                  onChip(c);
                }}
                className={chip}
              >
                {c}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** One of the two answers: while the form saves both wait, and the one
 *  pressed says so. Counted as it is pressed. */
function AnswerButton({ name, value, className, children }: { name: string; value: "add" | "skip"; className: string; children: string }) {
  const { pending, data } = useFormStatus();
  return (
    <button
      type="submit"
      name={name}
      value={value}
      disabled={pending}
      aria-busy={pending && data?.get(name) === value}
      onClick={() => track("after_route_used", { step: "bookings", choice: value })}
      className={`${className} disabled:cursor-wait disabled:opacity-60`}
    >
      {pending && data?.get(name) === value ? copy.common.saving : children}
    </button>
  );
}
