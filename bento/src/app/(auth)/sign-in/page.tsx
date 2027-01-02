import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { googleSignInEnabled } from "@/lib/auth-config";
import { safeNext, withNext } from "@/lib/safe-next";
import { copy } from "@/copy";
import { AnalyticsSignedOut } from "@/components/analytics/analytics";
import { signInWithPassword, signInWithGoogle } from "../actions";
import { AgreeNote, AsidePoint, AuthShell, Divider, ErrorNote, Field, GoogleButton, PausedAuthPage, Submit } from "../ui";
import { maintenanceLevel } from "@/lib/maintenance/switches";

export default async function SignIn({ searchParams }: PageProps<"/sign-in">) {
  // Down (lib/maintenance): the notice in place of the form, and nobody asked who they are.
  if (maintenanceLevel() === "down") return <PausedAuthPage title={copy.auth.signIn.title} subtitle={copy.auth.signIn.subtitle} message={copy.maintenance.signInPaused} />;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const params = await searchParams;
  const next = safeNext(params.next);
  if (user) redirect(next);

  const error = typeof params.error === "string" ? params.error : null;
  const t = copy.auth.signIn;

  return (
    <AuthShell
      title={t.title}
      subtitle={t.subtitle}
      aside={
        <>
          <div>
            <p lang="ja" className="disp text-[1.4rem] font-bold text-accent">{t.greeting}</p>
            <p className="mt-1 text-[0.9rem] text-rice/70">{t.greetingMeaning}</p>
          </div>
          <ul className="flex flex-col gap-5">
            <AsidePoint tone="accent" title={t.points.plan.title}>{t.points.plan.body}</AsidePoint>
            <AsidePoint tone="ume" title={t.points.gaps.title}>{t.points.gaps.body}</AsidePoint>
            <AsidePoint tone="edamame" title={t.points.bookings.title}>{t.points.bookings.body}</AsidePoint>
          </ul>
        </>
      }
    >
      <AnalyticsSignedOut />
      <ErrorNote message={error} />

      {googleSignInEnabled() && (
        <>
          <form action={signInWithGoogle}>
            <input type="hidden" name="next" value={next} />
            <GoogleButton label={copy.auth.google} />
          </form>
          <AgreeNote start={t.googleAgree} />

          <Divider label={copy.auth.orEmail} />
        </>
      )}

      <form action={signInWithPassword} className="flex flex-col gap-4">
        <input type="hidden" name="next" value={next} />
        <Field id="email" name="email" type="email" label={copy.auth.email} autoComplete="email" placeholder={copy.auth.emailPlaceholder} />
        <Field id="password" name="password" type="password" label={copy.auth.password} autoComplete="current-password" />
        <Link href="/forgot-password" className="-mt-1 self-start text-[0.88rem] text-ink-2 underline underline-offset-2 hover:text-ink">
          {t.forgot}
        </Link>
        <Submit label={t.submit} pending={t.pending} />
      </form>

      <p className="mt-6 text-[0.92rem] text-ink-2">
        {t.newHere}{" "}
        <Link href={withNext("/sign-up", next)} className="font-medium text-accent-ink underline underline-offset-2">
          {t.createAccount}
        </Link>
      </p>
    </AuthShell>
  );
}
