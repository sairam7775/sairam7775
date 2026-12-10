/** "Today" for a trip is the date in Japan. The server's own clock is UTC,
 *  which until 9am in Japan still says yesterday. */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { tokyoToday } from "./japan-date";

const SRC = join(process.cwd(), "src");

/** Where the UTC date is right, and why. */
const UTC_ON_PURPOSE = [
  "app/(auth)/sign-up/page.tsx",        // the latest birth date the field offers
  "app/admin/actions.ts",               // when a place was checked
  "app/admin/background-actions.ts",    // when a background was checked
  "app/trips/[id]/actions.ts",          // a trip review: the database's own rule is UTC
  "app/trips/[id]/page.tsx",            // the same
  "app/trips/page.tsx",                 // the same
];

describe("tokyoToday", () => {
  it("turns over at midnight in Japan, not UTC", () => {
    expect(tokyoToday(new Date("2026-12-10T14:59:59Z"))).toBe("2026-12-10");
    expect(tokyoToday(new Date("2026-12-10T15:00:00Z"))).toBe("2026-12-11");
    // 8am on 11 December in Japan: UTC still says the 10th.
    expect(tokyoToday(new Date("2026-12-10T23:00:00Z"))).toBe("2026-12-11");
    expect(tokyoToday(new Date("2026-12-11T00:00:00Z"))).toBe("2026-12-11");
  });
});

describe("the UTC date", () => {
  it("is taken as today only where that's meant", () => {
    const found = readdirSync(SRC, { recursive: true, encoding: "utf8" })
      .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f))
      .filter((f) => /new Date\(\)\.toISOString\(\)\.(slice\(0, ?10\)|split)/.test(readFileSync(join(SRC, f), "utf8")));
    expect(found.sort()).toEqual([...UTC_ON_PURPOSE].sort());
  });
});
