import { copy } from "@/copy";

/** Bento's emails, in one design. Email apps drop stylesheets, scripts and
 *  most modern CSS, so this is tables and inline styles; the <style> block
 *  only adds dark mode and phone sizes where they're supported. No tracking
 *  pictures or links (docs/bento/50-operations/email-smtp.md).
 *
 *  Outlook on Windows ignores max-width and a link's padding, so the card
 *  has a width attribute and the button's cell has mso-padding-alt, which
 *  only Outlook reads. No comments in the HTML: Supabase strips them. */

/** Where the pictures and page links in Supabase's templates point: a
 *  template is pasted in once, so it can't follow the deployment. */
const LIVE_SITE = "https://bentoman.app";

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const FONT = "'Hiragino Maru Gothic ProN','Hiragino Sans','Yu Gothic',-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export type Email = {
  subject: string;
  /** The grey line an inbox shows after the subject. */
  preview: string;
  title: string;
  body: readonly string[];
  steps?: readonly { title: string; body: string }[];
  button: { label: string; href: string };
  /** Small print under the button. */
  notes: readonly string[];
  /** A last line of small print with a link of its own. */
  aside?: { text: string; link: string; href: string };
  /** Headed lists under the body (trip reminders): each item a line, with
   *  an optional time before it and a smaller note under it. */
  sections?: readonly EmailSection[];
  why: string;
  /** A link in the footer that stops this kind of email (trip reminders). */
  stop?: { label: string; href: string };
  figure?: boolean;
};

export type EmailSection = { heading: string; items: readonly { lead?: string; text: string; note?: string }[] };

function html(site: string, e: Email): string {
  const t = copy.emails;
  const p = (text: string) => `<p class="ink2" style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#5a5256;">${escape(text)}</p>`;
  const small = (text: string) => `<p class="ink2" style="margin:0 0 10px;font-size:14px;line-height:1.6;color:#5a5256;">${escape(text)}</p>`;
  const step = (s: { title: string; body: string }, i: number) => `
              <tr>
                <td width="32" valign="top" style="padding:0 14px 18px 0;"><div class="num" style="width:32px;height:32px;border-radius:10px;background:#ffe9e2;color:#b34128;font-size:16px;font-weight:700;line-height:32px;text-align:center;">${i + 1}</div></td>
                <td valign="top" style="padding:0 0 18px;">
                  <p class="ink" style="margin:0;font-size:16px;font-weight:700;line-height:1.5;color:#221c1e;">${escape(s.title)}</p>
                  <p class="ink2" style="margin:2px 0 0;font-size:15px;line-height:1.55;color:#5a5256;">${escape(s.body)}</p>
                </td>
              </tr>`;
  // A timed list (a day's plan) keeps a column for the times; any other
  // list is a plain list with a dot.
  const item = (timed: boolean) => (it: EmailSection["items"][number]) => `
                    <tr>
                      <td width="${timed ? 52 : 16}" valign="top" class="ink2" style="padding:0 ${timed ? 10 : 6}px 10px 0;font-size:14px;line-height:1.5;color:#5a5256;">${timed ? (it.lead ? escape(it.lead) : "&nbsp;") : "&bull;"}</td>
                      <td valign="top" style="padding:0 0 10px;">
                        <p class="ink" style="margin:0;font-size:15px;line-height:1.5;color:#221c1e;">${escape(it.text)}</p>${it.note ? `
                        <p class="ink2" style="margin:2px 0 0;font-size:13px;line-height:1.5;color:#5a5256;">${escape(it.note)}</p>` : ""}
                      </td>
                    </tr>`;
  const section = (sec: EmailSection) => `
                  <h2 class="ink" style="margin:18px 0 10px;font-size:17px;line-height:1.35;font-weight:700;color:#221c1e;">${escape(sec.heading)}</h2>
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 6px;">${sec.items.map(item(sec.items.some((it) => it.lead))).join("")}
                  </table>`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${escape(e.subject)}</title>
<style>
@media (max-width:480px){.pad{padding-left:24px!important;padding-right:24px!important}.title{font-size:24px!important}}
@media (prefers-color-scheme:dark){.page{background:#171213!important}.card{background:#221c1e!important;border-color:#3a3235!important}.ink{color:#fbf8f3!important}.ink2{color:#cfc6c1!important}.num{background:#3a231d!important;color:#ff8a6e!important}.link{color:#ff8a6e!important}.rule{border-color:#3a3235!important}}
</style>
</head>
<body class="page" style="margin:0;padding:0;background:#fbf8f3;">
<div style="display:none;max-height:0;overflow:hidden;">${escape(e.preview)}</div>
<table role="presentation" class="page" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#fbf8f3;font-family:${FONT};">
  <tr>
    <td align="center" style="padding:32px 16px;">
      <table role="presentation" width="520" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:520px;">
        <tr>
          <td style="padding:0 4px 20px;">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
              <td><img src="${site}/icons/icon-192.png" width="36" height="36" alt="" style="display:block;border:0;border-radius:9px;"></td>
              <td class="ink" style="padding-left:10px;font-size:20px;font-weight:700;color:#221c1e;">${escape(t.brand)}</td>
            </tr></table>
          </td>
        </tr>
        <tr>
          <td class="card" style="background:#ffffff;border:1px solid #eae3dc;border-radius:24px;overflow:hidden;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${e.figure ? `
              <tr>
                <td align="center" style="background:#ffe9e2;border-radius:23px 23px 0 0;padding:22px 0 0;"><img src="${site}/email/bento-man-hello.png" width="112" height="154" alt="${escape(t.figureAlt)}" style="display:block;border:0;color:#221c1e;font-size:14px;"></td>
              </tr>` : ""}
              <tr>
                <td class="pad" style="padding:36px 40px 30px;">
                  <h1 class="ink title" style="margin:0 0 14px;font-size:27px;line-height:1.25;font-weight:700;color:#221c1e;">${escape(e.title)}</h1>
                  ${e.body.map(p).join("\n                  ")}${e.steps ? `
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 6px;">${e.steps.map(step).join("")}
                  </table>` : ""}${e.sections ? e.sections.map(section).join("") : ""}
                  <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:10px 0 26px;"><tr>
                    <td align="center" bgcolor="#ff7757" style="border-radius:999px;background:#ff7757;mso-padding-alt:15px 30px;"><a href="${escape(e.button.href)}" style="display:inline-block;padding:15px 30px;font-size:16px;font-weight:700;line-height:1.2;color:#221c1e;text-decoration:none;border-radius:999px;">${escape(e.button.label)}</a></td>
                  </tr></table>
                  ${e.notes.map(small).join("\n                  ")}${e.aside ? `
                  <p class="ink2" style="margin:0 0 10px;font-size:14px;line-height:1.6;color:#5a5256;">${escape(e.aside.text)} <a class="link" href="${escape(e.aside.href)}" style="color:#b34128;">${escape(e.aside.link)}</a></p>` : ""}
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <tr>
          <td style="padding:22px 6px 0;">
            <p class="ink2" style="margin:0 0 8px;font-size:13px;line-height:1.6;color:#6f666b;">${escape(e.why)}</p>
            <p class="ink2" style="margin:0;font-size:13px;line-height:1.6;color:#6f666b;"><a class="link" href="mailto:${copy.legal.contact}" style="color:#b34128;">${copy.legal.contact}</a> &nbsp;·&nbsp; <a class="link" href="${site}/privacy" style="color:#b34128;">${escape(t.privacy)}</a>${e.stop ? ` &nbsp;·&nbsp; <a class="link" href="${escape(e.stop.href)}" style="color:#b34128;">${escape(e.stop.label)}</a>` : ""}</p>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>
`;
}

function text(site: string, e: Email): string {
  return [
    e.title,
    ...e.body,
    ...(e.steps ? [e.steps.map((s, i) => `${i + 1}. ${s.title}\n   ${s.body}`).join("\n\n")] : []),
    ...(e.sections ?? []).map((sec) => [sec.heading, ...sec.items.map((it) => `- ${it.lead ? `${it.lead}  ` : ""}${it.text}${it.note ? `\n  ${it.lead ? " ".repeat(it.lead.length + 2) : ""}${it.note}` : ""}`)].join("\n")),
    `${e.button.label}:\n${e.button.href}`,
    ...e.notes,
    ...(e.aside ? [`${e.aside.text}\n${e.aside.link}: ${e.aside.href}`] : []),
    `--\n${e.why}\n${copy.legal.contact}\n${site}/privacy${e.stop ? `\n${e.stop.label}: ${e.stop.href}` : ""}`,
  ].join("\n\n") + "\n";
}

/** Supabase fills these in when it sends. Bento's own forms always give a
 *  RedirectTo with a query ((auth)/actions.ts), so the token is added with
 *  an &. An email sent from Supabase's dashboard has none, and its link
 *  doesn't work. */
const tokenLink = (type: "email" | "recovery") => `{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=${type}`;

/** Supabase → Authentication → Emails → Confirm sign up. */
export function confirmTemplate(): string {
  const { button, ...t } = copy.emails.confirm;
  return html(LIVE_SITE, { ...t, button: { label: button, href: tokenLink("email") } });
}

/** Supabase → Authentication → Emails → Reset password. */
export function resetTemplate(): string {
  const { button, ...t } = copy.emails.reset;
  return html(LIVE_SITE, { ...t, button: { label: button, href: tokenLink("recovery") } });
}

/** The welcome, which Bento sends itself (./welcome.ts). `newsletter`: the
 *  account said yes to it, so the welcome says so and how to stop it. */
export function welcomeEmail(site: string, { newsletter: asked = false } = {}): { subject: string; html: string; text: string } {
  const { button, newsletter, ...t } = copy.emails.welcome;
  const email: Email = {
    ...t,
    button: { label: button, href: `${site}/trips` },
    figure: true,
    ...(asked ? { aside: { ...newsletter, href: `${site}/settings/privacy#newsletter` } } : {}),
  };
  return { subject: email.subject, html: html(site, email), text: text(site, email) };
}

/** The design itself, for emails written elsewhere (./trip-reminder.ts). */
export { html as emailHtml, text as emailText };
