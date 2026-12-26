import { readFileSync, existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { copy } from "@/copy";
import { confirmTemplate, resetTemplate, welcomeEmail } from "./emails";

const file = (name: string) => readFileSync(`supabase/templates/${name}.html`, "utf8");
const SITE = "https://bentoman.app";

describe("the emails Supabase sends", () => {
  it("link by token hash, so they work in whichever browser opens them", () => {
    expect(confirmTemplate()).toContain('href="{{ .RedirectTo }}&amp;token_hash={{ .TokenHash }}&amp;type=email"');
    expect(resetTemplate()).toContain('href="{{ .RedirectTo }}&amp;token_hash={{ .TokenHash }}&amp;type=recovery"');
    for (const html of [confirmTemplate(), resetTemplate()]) expect(html).not.toContain("ConfirmationURL");
  });

  it("are the files the owner pastes in (npx tsx scripts/export-email-templates.ts)", () => {
    expect(file("confirm-sign-up")).toBe(confirmTemplate());
    expect(file("reset-password")).toBe(resetTemplate());
  });
});

describe("every email", () => {
  const all = { confirm: confirmTemplate(), reset: resetTemplate(), welcome: welcomeEmail(SITE).html };

  it.each(Object.entries(all))("%s says who it's from and where to write", (_, html) => {
    expect(html).toContain(`mailto:${copy.legal.contact}`);
    expect(html).toContain(`${SITE}/privacy`);
  });

  it.each(Object.entries(all))("%s loads only Bento's own pictures, each with words for when they're blocked", (_, html) => {
    const pictures = [...html.matchAll(/<img [^>]*>/g)].map((m) => m[0]);
    expect(pictures.length).toBeGreaterThan(0);
    for (const img of pictures) {
      const src = /src="([^"]+)"/.exec(img)![1];
      expect(src.startsWith(`${SITE}/`)).toBe(true);
      expect(existsSync(`public${src.slice(SITE.length)}`)).toBe(true);
      expect(img).toMatch(/ alt="/);
    }
  });

  it.each(Object.entries(all))("%s stays well under the size Gmail cuts off", (_, html) => {
    expect(Buffer.byteLength(html)).toBeLessThan(60_000);
  });
});

describe("the welcome", () => {
  const email = welcomeEmail(SITE);

  it("leads to starting a trip, in pictures and in plain text", () => {
    expect(email.subject).toBe(copy.emails.welcome.subject);
    expect(email.html).toContain(`href="${SITE}/trips"`);
    expect(email.text).toContain(`${SITE}/trips`);
    for (const step of copy.emails.welcome.steps) {
      expect(email.text).toContain(step.title);
      expect(email.text).toContain(step.body);
    }
  });

  it("leaves no markup in the plain text", () => {
    expect(email.text).not.toMatch(/<[a-z/]|&amp;|&#39;/i);
  });

  it("points to the newsletter switch, unless they've already said yes", () => {
    const link = `${SITE}/settings/privacy#newsletter`;
    expect(email.html).toContain(`href="${link}"`);
    expect(email.text).toContain(link);
    const already = welcomeEmail(SITE, { newsletter: true });
    expect(already.html + already.text).not.toContain("#newsletter");
  });
});
