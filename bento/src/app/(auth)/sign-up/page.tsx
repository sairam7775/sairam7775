import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { safeNext, withNext } from "@/lib/safe-next";
import { NAME_MAX } from "@/lib/account/name";
import { googleSignInEnabled } from "@/lib/auth-config";
import { copy } from "@/copy";
import { AnalyticsSignedOut } from "@/components/analytics/analytics";
import { signUpWithPassword, signInWithGoogle } from "../actions";
import { AgreeNote, AsidePoint, AuthShell, Divider, ErrorNote, Field, GoogleButton, Notice, PausedAuthPage, Submit } from "../ui";
import { writesPaused } from "@/lib/maintenance/switches";

export default async function SignUp({ searchParams }: PageProps<"/sign-up">) {
  // Read-only or down (lib/maintenance): no new accounts, so no form to fill in for nothing.
  if (writesPaused()) return <PausedAuthPage title={copy.auth.signUp.title} subtitle={copy.auth.signUp.subtitle} message={copy.maintenance.signUpPaused} />;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const params = await searchParams;
  const next = safeNext(params.next);
  if (user) redirect(next);

  const error = typeof params.error === "string" ? params.error : null;
  const sent = params.sent === "1";
  const t = copy.auth.signUp;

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
            <AsidePoint tone="accent" title={t.points.tell.title}>{t.points.tell.body}</AsidePoint>
            <AsidePoint tone="tamago" title={t.points.route.title}>{t.points.route.body}</AsidePoint>
            <AsidePoint tone="edamame" title={t.points.days.title}>{t.points.days.body}</AsidePoint>
          </ul>
        </>
      }
    >
      <AnalyticsSignedOut />
      <ErrorNote message={error} />

      {sent && <Notice>{t.sent}</Notice>}

      {googleSignInEnabled() && (
        <>
          <form action={signInWithGoogle}>
            <input type="hidden" name="next" value={next} />
            <GoogleButton label={copy.auth.google} />
          </form>

          <Divider label={copy.auth.orEmail} />
        </>
      )}

      <form action={signUpWithPassword} className="flex flex-col gap-4">
        <Field id="name" name="name" type="text" label={t.name} autoComplete="given-name" hint={t.nameHint} optional maxLength={NAME_MAX} />
        <Field id="email" name="email" type="email" label={copy.auth.email} autoComplete="email" placeholder={copy.auth.emailPlaceholder} />
        <Field id="password" name="password" type="password" label={copy.auth.password} autoComplete="new-password" hint={copy.auth.passwordHint} />
        {/* Bento is for adults (lib/account/adult.ts). Required and empty
            to start with; the action checks it again. Google sign-ups
            are asked on /auth/age instead, once. */}
        <label className="flex min-h-11 cursor-pointer items-start gap-3 text-[0.95rem] leading-relaxed">
          <input type="checkbox" name="adult" value="yes" required className="mt-1 size-5 shrink-0 accent-accent" aria-describedby="adult-hint" />
          <span>
            <span className="font-medium">{t.adult.label}</span>
            <span id="adult-hint" className="block text-[0.88rem] text-ink-2">{t.adult.hint}</span>
          </span>
        </label>
        {/* Starts empty: a yes has to be given, never assumed. */}
        <label className="flex min-h-11 cursor-pointer items-start gap-3 text-[0.95rem] leading-relaxed">
          <input type="checkbox" name="newsletter" value="yes" className="mt-1 size-5 shrink-0 accent-accent" aria-describedby="newsletter-hint" />
          <span>
            <span className="font-medium">{t.newsletter.label}</span>
            <span id="newsletter-hint" className="block text-[0.88rem] text-ink-2">{t.newsletter.hint}</span>
          </span>
        </label>
        <Submit label={t.submit} pending={t.pending} />
      </form>

      {/* Under both ways in, so it covers Continue with Google too. */}
      <AgreeNote start={t.agree.start} />

      <p className="mt-6 text-[0.92rem] text-ink-2">
        {t.haveAccount}{" "}
        <Link href={withNext("/sign-in", next)} className="font-medium text-accent-ink underline underline-offset-2">
          {copy.common.signIn}
        </Link>
      </p>
    </AuthShell>
  );
}
