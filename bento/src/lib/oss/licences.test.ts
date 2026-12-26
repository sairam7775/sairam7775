import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { copy } from "@/copy";
import { NOTICES_FILE, buildNotices, licenceProblems, type Lock } from "./notices";

const ROOT = path.resolve(__dirname, "../../..");
const lock = JSON.parse(readFileSync(path.join(ROOT, "package-lock.json"), "utf8")) as Lock;
const one = (license: string | undefined, dev = false, name = "x"): Lock => ({ packages: { "": {}, [`node_modules/${name}`]: { version: "1.0.0", license, dev } } });

describe("open source licences", () => {
  it("every package Bento installs has a licence it can keep to", () => {
    expect(Object.keys(lock.packages).length).toBeGreaterThan(300);
    expect(licenceProblems(lock)).toEqual([]);
  });

  it("refuses a licence that isn't on the list, and a missing one", () => {
    expect(licenceProblems(one("MIT"))).toEqual([]);
    expect(licenceProblems(one("AGPL-3.0-only"))).toEqual(["x@1.0.0: AGPL-3.0-only"]);
    expect(licenceProblems(one("GPL-3.0-only", true))).toEqual(["x@1.0.0: GPL-3.0-only"]);
    expect(licenceProblems(one(undefined))).toEqual(["x@1.0.0: no licence named"]);
    expect(licenceProblems(one("MIT AND GPL-2.0-only"))).toHaveLength(1);
    expect(licenceProblems(one("(GPL-2.0-only OR MIT)"))).toEqual([]);
  });

  it("allows MPL only in tools, and LGPL only in the image library", () => {
    expect(licenceProblems(one("MPL-2.0", true))).toEqual([]);
    expect(licenceProblems(one("MPL-2.0"))).toHaveLength(1);
    expect(licenceProblems(one("LGPL-3.0-or-later"))).toHaveLength(1);
    expect(licenceProblems(one("LGPL-3.0-or-later", false, "@img/sharp-libvips-linux-x64"))).toEqual([]);
  });

  it("the notices visitors can read are up to date (npm run notices)", () => {
    const file = readFileSync(path.join(ROOT, NOTICES_FILE), "utf8");
    expect(file).toBe(buildNotices(ROOT, lock));
    for (const name of ["react", "next", "posthog-js", "lottie-web", "tailwindcss", "@fontsource/dm-mono", "@fontsource/zen-maru-gothic"]) expect(file).toMatch(new RegExp(`^${name} \\d`, "m"));
    expect(file).toContain("Permission is hereby granted, free of charge");
    expect(file).toContain("SIL OPEN FONT LICENSE");
  });

  it("the About page links them", () => {
    expect(`public${copy.about.code.link.href}`).toBe(NOTICES_FILE);
  });
});
