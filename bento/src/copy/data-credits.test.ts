import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { copy } from ".";

// Data whose licence asks for a credit where travellers can see it: what
// names it in the seeds, and the credit and licence link /about shows. A new
// one is added here by hand; the CC BY check below catches a seed that
// states such a licence and isn't listed.
const NEEDS_CREDIT = [
  { used: /openstreetmap/i, credit: /© OpenStreetMap contributors/, href: "https://www.openstreetmap.org/copyright" },
  { used: /wikivoyage/i, credit: /Wikivoyage/, href: "https://creativecommons.org/licenses/by-sa/4.0/" },
  { used: /wikipedia/i, credit: /Wikipedia/, href: "https://creativecommons.org/licenses/by-sa/4.0/" },
  { used: /city\.hakodate\.hokkaido[\s\S]{0,200}CC BY 2\.1 JP/, credit: /City of Hakodate/, href: "https://creativecommons.org/licenses/by/2.1/jp/" },
  { used: /ottop/i, credit: /GTFS[^.]*OTTOP[^.]*Miyako Kyoei Bus[^.]*Yachiyo Bus[^.]*4\.0 International/, href: "https://creativecommons.org/licenses/by/4.0/" },
];

const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
  const path = join(dir, f);
  return statSync(path).isDirectory() ? files(path) : f.endsWith(".ts") && !f.endsWith(".test.ts") ? [path] : [];
});
const seeds = ["../lib/places/seed", "../lib/transit/seed"].flatMap((d) => files(join(__dirname, d))).map((f) => readFileSync(f, "utf8")).join("\n");

describe("where Bento's travel information comes from", () => {
  it("credits each listed source the seeds use, with its licence, and none they don't", () => {
    for (const { used, credit, href } of NEEDS_CREDIT) {
      expect(credit.test(copy.about.data.body), href).toBe(used.test(seeds));
      expect(copy.about.data.links.some((l) => l.href === href), href).toBe(used.test(seeds));
    }
  });

  it("links a licence for every CC BY licence a seed states", () => {
    const stated = new Set([...seeds.matchAll(/CC BY(-SA)? (\d\.\d)( JP)?/g)].map((m) => `/by${(m[1] ?? "").toLowerCase()}/${m[2]}/${m[3] ? "jp/" : ""}`));
    expect(stated.size).toBeGreaterThan(0);
    for (const path of stated) expect(copy.about.data.links.some((l) => l.href.endsWith(`/licenses${path}`)), path).toBe(true);
  });

  it("the privacy page says those sources learn nothing about the traveller", () => {
    const body = copy.privacy.sections.sources.body;
    expect(body).toMatch(/doesn't tell those sources anything about you/);
    // Not true of the chat, which goes to an AI provider with the trip.
    expect(body).toMatch(/What you write to Bento Man/);
  });
});

describe("what /about says of Bento's pictures", () => {
  // Only what Bento can show: the art it had made. Not that no picture or
  // icon anywhere is someone else's, which nobody has checked line by line.
  it("names the art made for Bento and claims nothing wider", () => {
    const body = copy.about.credits.body;
    expect(body).toMatch(/The logo, Bento Man and the seasonal illustrations were made for Bento\b/);
    expect(body).not.toMatch(/other people's|anyone else's|no one else's/i);
  });
});
