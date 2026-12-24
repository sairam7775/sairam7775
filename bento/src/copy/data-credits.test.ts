import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { copy } from ".";

// Open data whose licence asks for a credit where travellers can see it:
// what names it in the seeds, and the credit and licence link /about shows.
const NEEDS_CREDIT = [
  { used: /openstreetmap/i, credit: /© OpenStreetMap contributors/, href: "https://www.openstreetmap.org/copyright" },
  { used: /wikivoyage/i, credit: /Wikivoyage/, href: "https://creativecommons.org/licenses/by-sa/4.0/" },
  { used: /ottop/i, credit: /OTTOP/, href: "https://creativecommons.org/licenses/by/4.0/" },
];

const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
  const path = join(dir, f);
  return statSync(path).isDirectory() ? files(path) : f.endsWith(".ts") && !f.endsWith(".test.ts") ? [path] : [];
});
const seeds = ["../lib/places/seed", "../lib/transit/seed"].flatMap((d) => files(join(__dirname, d))).map((f) => readFileSync(f, "utf8")).join("\n");

describe("where Bento's travel information comes from", () => {
  it("credits every open data source the seeds use, with its licence, and none they don't", () => {
    for (const { used, credit, href } of NEEDS_CREDIT) {
      expect(credit.test(copy.about.data.body), href).toBe(used.test(seeds));
      expect(copy.about.data.links.some((l) => l.href === href), href).toBe(used.test(seeds));
    }
  });

  it("the privacy page says those sources learn nothing about the traveller", () => {
    expect(copy.privacy.sections.sources.body).toMatch(/doesn't tell those sources anything about you/);
  });
});
