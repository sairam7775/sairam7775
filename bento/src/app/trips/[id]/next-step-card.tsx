"use client";

import { copy } from "@/copy";
import { track } from "@/lib/analytics/client";
import { PLAN_DAYS_ASK, type NextStep } from "@/lib/trips/next-step";
import { AskLink } from "./ask-link";
import { openBentoMan } from "./ask-event";

const t = copy.trip.nextStep;
const primary = "mt-3 inline-flex min-h-11 items-center rounded-full bg-accent px-5 text-[0.9rem] font-medium text-on-accent hover:bg-accent-deep";
// While the chat carries the step, its own button is the one call to action:
// the card's way there is quiet.
const quiet = "mt-3 inline-flex min-h-11 items-center rounded-full border border-rule bg-surface px-5 text-[0.9rem] font-medium text-ink hover:border-ink/30";

/** The one prompt on a plan with a route and no planned day (`nextStep`):
 *  - plan-days: "Plan my days" fills the chat box, ready to send or edit,
 *    and opens the chat on a phone (never sent for the traveller);
 *  - add-dates: the message only. It sits between the trip's "Add dates"
 *    pill and its dates panel (open while a trip has none), so a button of
 *    its own would do what those already do;
 *  - waiting: days already proposed; points to them in the chat;
 *  - not-covered: no city on the route can be planned yet, said in the
 *    planner's own words, with no button that couldn't work;
 *  - chat-bookings / chat-places: the chat is carrying the step after a
 *    first route (`lib/trips/after-route.ts`): "Continue with Bento Man"
 *    opens the chat there (the phone's sheet) and fills nothing, so there is
 *    one prompt at a time.
 *  Counted by name only. `cities`: the route's city names. */
export function NextStepCard({ tripId, step, cities }: { tripId: string; step: NextStep; cities: string[] }) {
  const words = step === "plan-days" ? t.planDays : step === "add-dates" ? t.addDates : step === "waiting" ? t.waiting : step === "chat-bookings" ? t.chatBookings : step === "chat-places" ? t.chatPlaces : { title: t.notCovered.title, body: t.notCovered.body(copy.plan.route.notCovered(t.notCovered.cities(cities)), cities.length) };
  return (
    <section aria-labelledby="next-step" className="tile up mt-4 px-5 py-4" style={{ animationDelay: ".06s" }}>
      <p className="mono text-[0.62rem] uppercase tracking-[0.1em] text-ink-3">{t.label}</p>
      <h2 id="next-step" className="mt-1 text-[1.15rem] font-bold leading-snug">{words.title}</h2>
      <p className="mt-1 max-w-[60ch] text-[0.92rem] leading-relaxed text-ink-2">{words.body}</p>
      {step === "plan-days" && (
        <AskLink
          href={`/trips/${tripId}?ask=${PLAN_DAYS_ASK}#bento-man`}
          question={copy.chat.examples.days}
          onAsk={() => track("next_step_used", { step: "plan_days", where: "card" })}
          className={primary}
        >
          {copy.chat.examples.days}
        </AskLink>
      )}
      {(step === "chat-bookings" || step === "chat-places") && (
        <a
          href="#bento-man"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
            e.preventDefault();
            track("next_step_used", { step: step === "chat-bookings" ? "chat_bookings" : "chat_places", where: "card" });
            openBentoMan();
          }}
          className={quiet}
        >
          {t.continueInChat}
        </a>
      )}
      {step === "waiting" && (
        <a
          href="#bento-man"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
            e.preventDefault();
            track("next_step_used", { step: "waiting", where: "card" });
            openBentoMan();
          }}
          className={primary}
        >
          {t.waiting.action}
        </a>
      )}
    </section>
  );
}
