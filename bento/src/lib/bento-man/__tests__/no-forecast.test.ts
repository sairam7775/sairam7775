/** Bento has no weather forecast, so nothing it says may claim one: it
 *  answers rain the traveller mentions, and never says it will rain. Read
 *  as text: every shown word (copy), Bento Man's prompt and his tools'
 *  descriptions and notes. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const src = (p: string) => readFileSync(join(process.cwd(), "src", p), "utf8");
/** Claims about the weather to come, said as Bento's own. */
const CLAIMS = [
  /\b(?:it|that|there)(?:'ll| will| is going to| are going to)\s+(?:be\s+)?(?:rain|rainy|raining|pour|showers?|stormy|a storm)\b/i,
  /\bforecast\s+(?:says|shows|calls for|predicts|is for)\b/i,
  /\b(?:rain|showers?|a typhoon|a storm)\s+(?:is|are)\s+(?:expected|forecast|coming|on the way|likely)\b/i,
  /\b(?:expect|expecting)\s+(?:rain|showers|a storm|a typhoon)\b/i,
  /\b(?:chance|likely) of (?:rain|showers)\b/i,
];

describe("no forecast claims", () => {
  it.each(["copy/en.ts", "lib/bento-man/prompt.ts", "lib/bento-man/tools.ts", "lib/engine/under-cover.ts", "lib/engine/shelter.ts"])("%s claims no weather to come", (file) => {
    const text = src(file);
    for (const c of CLAIMS) expect(text.match(c)?.[0] ?? null, `${file} ${c}`).toBeNull();
  });

  it("the patterns catch a claim", () => {
    for (const claim of ["It will rain on the 23rd.", "it's going to be rainy", "The forecast says showers.", "Rain is expected that day.", "Expect rain in the afternoon.", "a 60% chance of rain"]) {
      const said = claim.replace("it's", "it is");
      expect(CLAIMS.some((c) => c.test(said)), claim).toBe(true);
    }
  });

  it("the day planned under cover tells Bento Man there is no forecast", () => {
    expect(src("lib/bento-man/tools.ts")).toMatch(/Bento has no forecast: never say it will or won't rain/);
  });
});
