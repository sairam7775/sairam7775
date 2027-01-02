import { redirect } from "next/navigation";
import { copy } from "@/copy";
import { AnalyticsUser } from "@/components/analytics/analytics";
import { SubmitButton } from "@/components/form-controls";
import { ADULT_GATE_PATH, adultStatus } from "@/lib/account/adult";
import { safeNext, withNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";
import { confirmAdult, leaveUnderAge } from "@/app/(auth)/actions";
import { AsidePoint, AuthShell, ErrorNote } from "@/app/(auth)/ui";

/** The one-time "I'm 18 or older" (lib/account/adult.ts), asked of a
 *  signed-in account with no answer on record before any signed-in page
 *  (proxy.ts sends it here, with the page it asked for as `next`). Google
 *  sign-ups and accounts from before the question meet it once. The yes
 *  comes first, then the no; both are read with the reason. */
export default async function AdultGate({ searchParams }: PageProps<"/auth/age">) {
  const params = await searchParams;
  const next = safeNext(params.next);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(withNext("/sign-in", `${ADULT_GATE_PATH}?${new URLSearchParams({ next })}`));
  // Answered already (another tab, another device), or the database can't
  // record it yet: nothing to ask.
  const status = await adultStatus(supabase, user.id);
  if (status === "confirmed" || status === "not-ready") redirect(next);

  const error = typeof params.error === "string" ? params.error : null;
  const t = copy.auth.adult;
  return (
    <AuthShell
      title={t.title}
      subtitle={t.subtitle}
      aside={
        <ul className="flex flex-col gap-5">
          <AsidePoint tone="accent" title={t.points.once.title}>{t.points.once.body}</AsidePoint>
          <AsidePoint tone="edamame" title={t.points.trips.title}>{t.points.trips.body}</AsidePoint>
        </ul>
      }
    >
      <AnalyticsUser id={user.id} />
      <ErrorNote message={error} />
      <p id="adult-why" className="text-[0.95rem] leading-relaxed text-ink-2">{t.body}</p>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <form action={confirmAdult} className="flex">
          <input type="hidden" name="next" value={next} />
          <SubmitButton pending={t.confirming} describedBy="adult-why" className="mt-2 min-h-11 rounded-full bg-accent px-5 text-[0.95rem] font-medium text-on-accent hover:bg-accent-deep">
            {t.confirm}
          </SubmitButton>
        </form>
        <form action={leaveUnderAge} className="flex">
          <SubmitButton pending={t.leaving} describedBy="adult-why" className="mt-2 min-h-11 rounded-full px-4 text-[0.92rem] text-ink-2 underline underline-offset-2 hover:bg-sunk hover:text-ink">
            {t.under}
          </SubmitButton>
        </form>
      </div>
    </AuthShell>
  );
}
