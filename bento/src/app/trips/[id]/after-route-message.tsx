"use client";

import { useEffect, useRef, type RefObject } from "react";
import { useFormStatus } from "react-dom";
import { BentoManSays } from "@/components/mascot/says";
import { copy } from "@/copy";
import { track } from "@/lib/analytics/client";
import type { AfterRouteStep } from "@/lib/trips/after-route";
import { answerBookingsAsk } from "./after-route-actions";
import { openTripEdit } from "./edit-event";
import { focusLost } from "./focus-lost";

const t = copy.chat.afterRoute;
// The chat's own chips' hit area (`tap`: at least 44 px to touch, whatever
// the drawn height).
const base = "tap relative min-h-10 rounded-full px-4 text-[0.88rem]";
const primary = `${base} bg-accent font-medium text-on-accent hover:bg-accent-deep`;
const quiet = `${base} border border-rule bg-surface text-ink hover:border-ink/30`;

/** The step's words: the places step has starters; on a route Bento can't
 *  plan anywhere it closes with the card's own words. */
export function afterRouteText(step: AfterRouteStep, uncovered: string[]): string {
  if (step === "dates") return t.dates.text;
  if (step === "bookings") return t.bookings.text;
  if (step === "places") return t.places.text;
  return t.uncovered(copy.trip.nextStep.notCovered.cities(uncovered));
}

/** What the chat says by itself after a trip's first route is accepted
 *  (`lib/trips/after-route.ts`): his words in his bubble, the buttons under
 *  it, lined up with it. Scripted, never a model's words, and not stored as
 *  a message. Each step has one primary button (the plan's card defers to
 *  it). It takes no focus on arrival; when the step changes after an answer
 *  here and the pressed button has gone (focus fell to the page), focus
 *  moves to the new step's message, so keyboard and screen reader users
 *  carry on from it. The chat's live region says the new step.
 *  - dates: Add dates closes a phone's chat sheet and opens the dates;
 *  - bookings: either answer goes to the server (a form, so it works
 *    without JavaScript) and is kept, so it's asked once;
 *  - places: starters that only fill the box (`onChip`), never sent;
 *  - uncovered: one closing line, no buttons.
 *  Counted by name only. */
type Props = { tripId: string; step: AfterRouteStep; chips: string[]; uncovered?: string[]; onChip: (text: string) => void };

export function AfterRouteMessage(props: Props) {
  const box = useRef<HTMLDivElement>(null);
  const was = useRef(props.step);
  useEffect(() => {
    if (was.current === props.step) return;
    was.current = props.step;
    if (focusLost(document)) box.current?.focus({ preventScroll: true });
  }, [props.step]);
  return <AfterRouteBody {...props} boxRef={box} />;
}

export { focusLost, sayStepAloud } from "./focus-lost";

/** The message itself, with no state of its own. */
export function AfterRouteBody({ tripId, step, chips, uncovered = [], onChip, boxRef }: Props & { boxRef?: RefObject<HTMLDivElement | null> }) {
  return (
    // Named by its own words: where the focus lands after an answer, a
    // screen reader hears the question itself (the live region then stays
    // quiet, so it is heard once). One chat a page, so one id.
    <div ref={boxRef} tabIndex={-1} role="group" aria-labelledby="after-route-text" data-after-route={step} className="outline-none">
      <BentoManSays figure="head-rest" size={24} tone="panel" bubbleClassName="px-4 py-2.5">
        <p id="after-route-text" className="whitespace-pre-wrap break-words text-[0.95rem] leading-relaxed">{afterRouteText(step, uncovered)}</p>
      </BentoManSays>
      {step !== "uncovered" && (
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
                  className={`${i === 0 ? primary : quiet} text-left`}
                >
                  {c}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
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
