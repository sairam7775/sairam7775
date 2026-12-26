import { describe, expect, it } from "vitest";
import { newsletterAnswer, wantsNewsletter } from "./newsletter";

const JAN = new Date("2027-01-10T03:00:00Z");
const FEB = new Date("2027-02-01T09:30:00Z");

describe("the newsletter answer", () => {
  it("is no until someone says yes", () => {
    expect(wantsNewsletter(null)).toBe(false);
    expect(wantsNewsletter({ user_metadata: {} })).toBe(false);
    // Metadata can be written by the account itself: only a real yes counts.
    for (const odd of ["yes", true, { on: "true" }, [], null]) expect(wantsNewsletter({ user_metadata: { newsletter: odd } })).toBe(false);
  });

  it("records a yes with when and where it was given", () => {
    const yes = newsletterAnswer(true, "sign-up", JAN);
    expect(yes).toEqual({ on: true, at: JAN.toISOString(), from: "sign-up", yes: { at: JAN.toISOString(), from: "sign-up" } });
    expect(wantsNewsletter({ user_metadata: { newsletter: yes } })).toBe(true);
  });

  it("keeps the record of the yes after it is taken back", () => {
    const yes = newsletterAnswer(true, "sign-up", JAN);
    const no = newsletterAnswer(false, "settings", FEB, { user_metadata: { newsletter: yes } });
    expect(no).toEqual({ on: false, at: FEB.toISOString(), from: "settings", yes: { at: JAN.toISOString(), from: "sign-up" } });
    expect(wantsNewsletter({ user_metadata: { newsletter: no } })).toBe(false);
  });
});
