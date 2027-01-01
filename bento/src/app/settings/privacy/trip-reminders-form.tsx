"use client";

import { useActionState } from "react";
import { ErrorNote } from "@/app/(auth)/ui";
import { ChoiceButton } from "@/components/form-controls";
import { copy } from "@/copy";
import { setTripReminders, type TripRemindersState } from "../actions";

/** Settings → Privacy & data → Trip reminders: on or off, saved with the
 *  account. Says so if it couldn't be saved. */
export function TripRemindersForm({ on }: { on: boolean }) {
  const [state, action, pending] = useActionState<TripRemindersState, FormData>(setTripReminders, null);
  const t = copy.tripReminders;

  return (
    <>
      {state === "failed" && !pending && <div className="mt-3"><ErrorNote message={t.failed} /></div>}
      <form action={action} className="mt-4">
        <div role="group" aria-labelledby="trip-reminders" className="inline-flex rounded-full border border-rule p-1">
          {([["yes", t.on], ["no", t.off]] as const).map(([value, label]) => {
            const pressed = (value === "yes") === on;
            return (
              <ChoiceButton
                key={value}
                name="reminders"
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
