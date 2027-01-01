"use client";

import { copy } from "@/copy";
import { track } from "@/lib/analytics/client";
import { PLAN_DAYS_ASK, type NextStep } from "@/lib/trips/next-step";
import { AskLink } from "./ask-link";
import { openTripEdit } from "./edit-event";

const t = copy.trip.nextStep;
const primary = "mt-3 inline-flex min-h-11 items-center rounded-full bg-accent px-5 text-[0.9rem] font-medium text-on-accent hover:bg-accent-deep";

/** The one prompt at the top of a plan with a route and no planned day
 *  (`nextStep`): with dates, "Plan my days" fills the chat box, ready to
 *  send or edit, and opens the chat on a phone (never sent for the
 *  traveller, as a gap card's Ask Bento Man); with none, "Add dates" opens
 *  the trip's edit panel, since days can't be planned without a start date.
 *  Counted by name only. */
export function NextStepCard({ tripId, step }: { tripId: string; step: NextStep }) {
  const words = step === "plan-days" ? t.planDays : t.addDates;
  return (
    <section aria-labelledby="next-step" className="tile up mt-4 px-5 py-4" style={{ animationDelay: ".06s" }}>
      <p className="mono text-[0.62rem] uppercase tracking-[0.1em] text-ink-3">{t.label}</p>
      <h2 id="next-step" className="mt-1 text-[1.15rem] font-bold leading-snug">{words.title}</h2>
      <p className="mt-1 max-w-[60ch] text-[0.92rem] leading-relaxed text-ink-2">{words.body}</p>
      {step === "plan-days" ? (
        <AskLink
          href={`/trips/${tripId}?ask=${PLAN_DAYS_ASK}#bento-man`}
          question={copy.chat.examples.days}
          onAsk={() => track("next_step_used", { step: "plan_days" })}
          className={primary}
        >
          {copy.chat.examples.days}
        </AskLink>
      ) : (
        // Without JavaScript the panel is already open on a trip with no
        // dates, so the address still gets there.
        <a
          href="#trip-edit"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
            e.preventDefault();
            track("next_step_used", { step: "add_dates" });
            openTripEdit();
          }}
          className={primary}
        >
          {copy.trip.edit.addDates}
        </a>
      )}
    </section>
  );
}
