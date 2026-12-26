import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { copy } from "./index";

const SRC = path.resolve(__dirname, "..");
const sources = readdirSync(SRC, { recursive: true, encoding: "utf8" })
  .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f))
  .map((f) => readFileSync(path.join(SRC, f), "utf8"));

describe("the policy pages stay true to the code", () => {
  it("the cookies page lists every cookie Bento sets", () => {
    const set = sources.flatMap((s) => [...s.matchAll(/_COOKIE(?:: string)? = "(bento_[a-z_]+)"/g)].map((m) => m[1]));
    expect(set.length).toBeGreaterThanOrEqual(9);
    const listed = Object.values(copy.cookies.needed.rows).map((r) => r.name);
    expect(listed).toEqual(expect.arrayContaining(set));
  });

  it("the privacy page says what the password-guessing limits keep", () => {
    const { security } = copy.privacy.sections;
    for (const word of ["internet address", "scrambled", "a day", "how much each account saves"]) expect(security.body).toContain(word);
  });

  // The licences of OpenStreetMap, Wikipedia and Wikivoyage let anyone reuse
  // what comes from them, so the ban on bulk copying can't cover it.
  it("the terms leave open data to its own licences", () => {
    expect(copy.terms.sections.use.body).toMatch(/OpenStreetMap[\s\S]*own licences[\s\S]*Who runs Bento/);
  });
});
