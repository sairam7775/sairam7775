import { describe, expect, it } from "vitest";
import { copy } from "@/copy";

// The addresses travellers are told to write to, and who handles their email
// (docs/bento/50-operations/email-smtp.md). Change these with the provider.
describe("Bento's email", () => {
  it("gives an address on Bento's own domain, the same one everywhere", () => {
    expect(copy.legal.contact).toBe("hello@bentoman.app");
    expect(copy.about.details.rows.contact.value).toBe(copy.legal.contact);
    expect(JSON.stringify(copy)).not.toMatch(/@gmail\.com/);
  });

  it("says who sends its emails, who forwards and keeps what people write, where and how long", () => {
    for (const chat of ["gemini", "anthropic"] as const) {
      expect(copy.privacy.sections.who.body(chat, true)).toMatch(/Resend \(sending Bento's emails\), Cloudflare \(forwarding what you write to us\)/);
      // The inbox is a personal one, so Google's terms for it aren't Bento's.
      expect(copy.privacy.sections.who.body(chat, true)).toMatch(/operator's Gmail inbox, which Google runs under its own terms/);
      expect(copy.privacy.sections.who.body(chat, true)).toMatch(/Apart from [^.]*that inbox[^.]*, each handles data only to provide its service to Bento/);
      expect(copy.privacy.sections.where.body(chat)).toMatch(/Resend.*United States/);
      expect(copy.privacy.sections.where.body(chat)).toMatch(/The exception is the Gmail inbox you write to, where Google's own terms apply and which Google may keep outside Japan\./);
    }
    expect(copy.privacy.sections.keep.body).toMatch(/30 days/);
  });

  it("names every email Bento sends", () => {
    for (const reminders of [false, true]) {
      const emails = copy.privacy.sections.emails.body("gemini", true, true, reminders);
      expect(emails).toMatch(/confirm your address/);
      expect(emails).toMatch(/a welcome once/);
      expect(emails).toMatch(/reset your password/);
    }
  });

  it("asks for the newsletter in plain words, and the privacy page says what a yes does", () => {
    const { label, hint } = copy.auth.signUp.newsletter;
    for (const asked of [`${label} ${hint}`, copy.settings.newsletter.body]) {
      expect(asked).toMatch(/newsletter/i);
      expect(asked).toMatch(/once a month/);
      expect(asked).toMatch(/[Ss]top/);
    }
    const emails = copy.privacy.sections.emails.body("gemini", true, true, false);
    expect(emails).toMatch(/newsletter only if you say yes/);
    expect(emails).toMatch(/when and where you gave it/);
    expect(emails).toMatch(/one click/);
    expect(copy.privacy.sections.purposes.body("gemini", true, true, false)).toMatch(/newsletter: only with your consent/i);
    expect(emails).toMatch(/record of your yes stays/);
    expect(copy.privacy.sections.rights.body("gemini", true, true, false)).toMatch(/newsletter/);
  });

  it("says what trip reminders send, what is kept and how to stop them, only where they can be turned on", () => {
    const on = copy.privacy.sections.emails.body("gemini", true, true, true);
    expect(on).toMatch(/trip reminders only if you turn them on/);
    expect(on).toMatch(/about a week before a trip starts and the day before/);
    expect(on).toMatch(/when and where you turned them on, and the words you agreed to/);
    expect(on).toMatch(/link that turns trip reminders off without signing in/);
    expect(on).not.toMatch(/They come with having an account, so they have no unsubscribe link/);
    expect(copy.privacy.sections.purposes.body("gemini", true, true, true)).toMatch(/Trip reminders: only with your consent/);
    expect(copy.privacy.sections.rights.body("gemini", true, true, true)).toMatch(/trip reminders/);
    // While sending is off nobody can turn them on, so the policy doesn't describe them.
    expect(copy.privacy.sections.emails.body("gemini", true, true, false)).not.toMatch(/[Tt]rip reminders/);
    expect(copy.privacy.sections.purposes.body("gemini", true, true, false)).not.toMatch(/[Tt]rip reminders/);
    expect(copy.privacy.sections.rights.body("gemini", true, true, false)).not.toMatch(/trip reminders/);
    expect(copy.privacy.updated(false)).toBe("Last updated 31 December 2026");
    expect(copy.privacy.updated(true)).not.toBe(copy.privacy.updated(false));
    // The switch's own words say the same.
    expect(copy.tripReminders.consent).toMatch(/a week before/);
    expect(copy.tripReminders.consent).toMatch(/the day before/);
  });

  it("doesn't promise that signing up again changes the password: Supabase keeps the first one", () => {
    const advice = copy.emails.confirm.notes.join(" ");
    expect(advice).toMatch(/try signing in/);
    expect(advice).toMatch(/same password/);
  });
});
