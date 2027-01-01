import Link from "next/link";
import { cookies } from "next/headers";
import { ChoiceButton } from "@/components/form-controls";
import { LegalNav } from "@/components/legal/legal-page";
import { wantsNewsletter } from "@/lib/account/newsletter";
import { readTripReminders } from "@/lib/account/trip-reminders";
import { ANALYTICS_COOKIE, parseConsent } from "@/lib/analytics/consent";
import { copy } from "@/copy";
import { AnswerForm } from "@/components/analytics/answer-form";
import { SETTINGS } from "../paths";
import { LinkRow, RowList, SettingsPage, signedIn } from "../ui";
import { NewsletterForm } from "./newsletter-form";
import { TripRemindersForm } from "./trip-reminders-form";

/** Settings → Privacy & data: usage analytics (where it can run), the
 *  newsletter (a welcome email can link to #newsletter), trip reminders
 *  (#trip-reminders; hidden when their choice can't be read), what
 *  Bento keeps and its terms, and the way to deleting the account, which
 *  has a page of its own so the form isn't left open here. */
export default async function PrivacyAndData() {
  const { supabase, user } = await signedIn(SETTINGS.privacy);
  const analytics = parseConsent((await cookies()).get(ANALYTICS_COOKIE)?.value) === "yes";
  const t = copy.settings;
  const reminders = await readTripReminders(supabase, user.id);

  return (
    <SettingsPage title={t.privacy.title} userId={user.id}>
      <div className="tile up mt-6 divide-y divide-rule">
        {/* Only where analytics can run: no key, nothing to ask about. */}
        {process.env.NEXT_PUBLIC_POSTHOG_KEY && (
          <section className="p-6">
            <h2 id="analytics-heading" className="text-[1.1rem] font-bold">{t.analytics.heading}</h2>
            <p className="mt-2 text-[0.95rem] leading-relaxed text-ink-2">
              {t.analytics.body}{" "}
              <Link href="/privacy" className="text-accent-ink underline underline-offset-2">{t.analytics.more}</Link>
            </p>
            <AnswerForm className="mt-4">
              <div role="group" aria-labelledby="analytics-heading" className="inline-flex rounded-full border border-rule p-1">
                {([["yes", t.analytics.on], ["no", t.analytics.off]] as const).map(([value, label]) => {
                  const pressed = (value === "yes") === analytics;
                  return (
                    <ChoiceButton
                      key={value}
                      name="analytics"
                      value={value}
                      pressed={pressed}
                      className={`min-h-10 rounded-full px-4 text-[0.92rem] ${pressed ? "bg-lacquer text-rice" : "text-ink-2 hover:bg-sunk hover:text-ink"}`}
                    >
                      {label}
                    </ChoiceButton>
                  );
                })}
              </div>
            </AnswerForm>
          </section>
        )}

        <section className="p-6">
          <h2 id="newsletter" className="scroll-mt-6 text-[1.1rem] font-bold">{t.newsletter.heading}</h2>
          <p className="mt-2 text-[0.95rem] leading-relaxed text-ink-2">{t.newsletter.body}</p>
          <NewsletterForm on={wantsNewsletter(user)} />
        </section>

        {reminders && (
          <section className="p-6">
            <h2 id="trip-reminders" className="scroll-mt-6 text-[1.1rem] font-bold">{copy.tripReminders.heading}</h2>
            <p className="mt-2 text-[0.95rem] leading-relaxed text-ink-2">{copy.tripReminders.consent}</p>
            <TripRemindersForm on={reminders.on} />
          </section>
        )}

        <section className="p-6">
          <h2 className="text-[1.1rem] font-bold">{t.legal.heading}</h2>
          <p className="mt-2 text-[0.95rem] leading-relaxed text-ink-2">{t.legal.body}</p>
          <LegalNav className="-mx-2.5 mt-2" />
        </section>
      </div>

      <RowList>
        <LinkRow href={SETTINGS.deleteAccount} title={t.deleteAccount.heading} summary={t.deleteAccount.summary} danger />
      </RowList>
    </SettingsPage>
  );
}
