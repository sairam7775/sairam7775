import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { copy } from "@/copy";
import { REMINDER_CONSENT_KEY } from "@/lib/account/trip-reminders";

/** 0062 records the words a key stands for, never words a client sends:
 *  they must be the words the app shows. */
const sql = readFileSync(join(process.cwd(), "supabase", "migrations", "0062_trip_reminders.sql"), "utf8");
const wording = (key: string) => {
  const m = new RegExp(String.raw`when '${key}' then '((?:[^']|'')*)'`).exec(sql);
  return m ? m[1].replace(/''/g, "'") : null;
};

describe("trip reminder wording (0062)", () => {
  it("records the consent the Settings switch and the trip offer show", () => {
    expect(REMINDER_CONSENT_KEY).toBe("consent-v1");
    expect(wording(REMINDER_CONSENT_KEY)).toBe(copy.tripReminders.consent);
  });

  it("records the stop link's words", () => {
    expect(wording("stop-link-v1")).toBe(copy.tripReminders.stop.recorded);
  });
});
