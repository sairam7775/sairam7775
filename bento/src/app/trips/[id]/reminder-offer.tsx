import Link from "next/link";
import { REMINDER_OFFER_KEY } from "@/lib/account/trip-reminders";
import { copy } from "@/copy";
import { dismissGap } from "./vault/actions";
import { turnOnTripReminders } from "./reminder-actions";

const t = copy.tripReminders;

/** "Get a reminder before this trip?" on a dated trip, while trip reminders
 *  are off (`reminderOffer`). Nothing is on until the traveller presses the
 *  button; "No thanks" hides it for this trip. `done`: they were just turned
 *  on (and are), with which reminders will come for this trip, said once. */
export function ReminderOffer({ tripId, day, done }: { tripId: string; day: string | null; done: "both" | "eve" | null }) {
  if (done) {
    return <p role="status" className="tile up mt-3 bg-surface px-5 py-4 text-[0.92rem] leading-relaxed text-ink-2">{t.offer.done(done)}</p>;
  }
  return (
    <section aria-labelledby="reminder-offer" className="tile up mt-3 bg-surface px-5 py-4">
      <h2 id="reminder-offer" className="text-[0.95rem] font-bold leading-snug">{t.offer.title}</h2>
      <p className="mt-1 text-[0.88rem] leading-relaxed text-ink-2">{t.consent}</p>
      <p className="mt-1 text-[0.84rem] leading-relaxed text-ink-3">
        {t.offer.settingsNote}{" "}
        <Link href="/settings/privacy#trip-reminders" className="text-accent-ink underline underline-offset-2">{copy.settings.privacy.title}</Link>
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <form action={turnOnTripReminders}>
          <input type="hidden" name="tripId" value={tripId} />
          {day && <input type="hidden" name="day" value={day} />}
          <button className="min-h-10 rounded-full bg-accent px-4 text-[0.88rem] font-medium text-on-accent hover:bg-accent-deep">{t.offer.turnOn}</button>
        </form>
        <form action={dismissGap}>
          <input type="hidden" name="tripId" value={tripId} />
          <input type="hidden" name="gapKey" value={REMINDER_OFFER_KEY} />
          <input type="hidden" name="from" value="trip" />
          {day && <input type="hidden" name="day" value={day} />}
          <button className="min-h-10 rounded-full px-3 text-[0.88rem] text-ink-2 hover:bg-sunk">{t.offer.noThanks}</button>
        </form>
      </div>
    </section>
  );
}
